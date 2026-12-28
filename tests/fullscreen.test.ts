import { describe, expect, test, vi } from 'vitest'
import { fullscreen } from '../src/fullscreen'
import { layout, home, resizeView } from '../src/view'

function browser() {
  const root = {
    requestFullscreen: vi.fn(async () => {
      doc.fullscreenElement = root
    }),
  }
  const doc = {
    documentElement: root,
    fullscreenEnabled: true,
    fullscreenElement: null as typeof root | null,
    exitFullscreen: vi.fn(async () => {
      doc.fullscreenElement = null
    }),
  }
  return { doc, root, screen: () => fullscreen(doc as unknown as Document, false) }
}

describe('全画面', () => {
  test('最初の操作だけでナビゲーションの非表示を要求する', async () => {
    const { root, screen } = browser()
    const mode = screen()!
    await Promise.all([mode.first(), mode.first()])
    expect(root.requestFullscreen).toHaveBeenCalledExactlyOnceWith({ navigationUI: 'hide' })
    expect(mode.active).toBe(true)
  })
  test('未対応、利用禁止、既に全画面で起動したときは切り替えを出さない', () => {
    const { doc, root, screen } = browser()
    expect(fullscreen(doc as unknown as Document, true)).toBeUndefined()
    doc.fullscreenEnabled = false
    expect(screen()).toBeUndefined()
    doc.fullscreenEnabled = true
    Object.assign(root, { requestFullscreen: undefined })
    expect(screen()).toBeUndefined()
  })
  test.each(['拒否', '例外'])('%s でも自動で再試行せず、設定から再試行できる', async (failure) => {
    const { root, screen } = browser()
    const mode = screen()!
    if (failure === '拒否') root.requestFullscreen.mockRejectedValueOnce(new Error())
    else
      root.requestFullscreen.mockImplementationOnce(() => {
        throw new Error()
      })
    await mode.first()
    await mode.first()
    expect(mode.active).toBe(false)
    expect(root.requestFullscreen).toHaveBeenCalledOnce()
    await mode.toggle()
    expect(mode.active).toBe(true)
  })
  test('ブラウザから解除した後は設定でのみ再開、終了できる', async () => {
    const { doc, root, screen } = browser()
    const mode = screen()!
    await mode.first()
    doc.fullscreenElement = null
    await mode.first()
    expect(mode.active).toBe(false)
    expect(root.requestFullscreen).toHaveBeenCalledOnce()
    await mode.toggle()
    expect(mode.active).toBe(true)
    await mode.toggle()
    expect(doc.exitFullscreen).toHaveBeenCalledOnce()
    expect(mode.active).toBe(false)
  })
})

describe('表示領域の変更', () => {
  const portrait = { x: 0, y: 0, size: [390, 844] } as const
  const rotated = { x: 5, y: 11, size: [844, 390] } as const
  test('回転や復帰を繰り返しても、拡大・移動した街の中心がずれない', () => {
    const v = { ...home(), x: 32, y: -51, zoom: 1.7 }
    const a = layout(v, ...portrait.size)
    for (let i = 0; i < 5; i++) {
      resizeView(v, portrait, rotated)
      const b = layout(v, ...rotated.size)
      expect(v.x / b.scale).toBeCloseTo(32 / a.scale)
      expect(v.y / b.scale).toBeCloseTo(-51 / a.scale)
      resizeView(v, rotated, portrait)
    }
    expect(v.x).toBeCloseTo(32)
    expect(v.y).toBeCloseTo(-51)
    expect(v.zoom).toBe(1.7)
  })
  test('筆を下ろしたまま領域が変わっても指の下の座標は同じ', () => {
    const v = { ...home(), x: 43, y: -12 }
    const finger = { x: 123, y: 231 }
    const a = layout(v, ...portrait.size)
    resizeView(v, portrait, rotated, finger)
    const b = layout(v, ...rotated.size)
    expect((finger.x - rotated.x - b.cx) / b.scale).toBeCloseTo((finger.x - a.cx) / a.scale)
    expect((finger.y - rotated.y - b.cy) / b.scale).toBeCloseTo((finger.y - a.cy) / a.scale)
  })
})
