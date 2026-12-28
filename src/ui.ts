import icons from 'virtual:icons'
import { DEBUG, Game, type Mode } from './game'
import { decode, encode, starter } from './town'
import { read, write, save, saved, removeSlot, send, shareUrl, liffId } from './storage'
import { pop, unlock } from './sound'
import { fullscreen } from './fullscreen'

const places = ['夕凪横丁', '白壁の港', '砂の都'],
  times = ['朝', '昼', '夕暮れ', '夜']
const suns = ['morning', 'noon', 'sunset', 'night']

function button(action: string, label: string, icon = '', cls = '', attrs = '') {
  return `<button data-action="${action}" class="${cls}" ${attrs}>${icons[icon] || ''}${label}</button>`
}
function tool(action: string, title: string, icon = action, attrs = '') {
  return button(action, '', icon, 'icon', `aria-label="${title}" title="${title}" ${attrs}`)
}
function options(act: string, options: string[], selected: number, images: string[] = []) {
  return (
    '<div class="options">' +
    options
      .map((v, i) => button(act + '-' + i, v, images[i], '', `aria-pressed="${i === selected}"`))
      .join('') +
    '</div>'
  )
}
function slider(key: string, label: string, value: number, min = 0, max = 10, step = 1) {
  return `<label>${label}<input type="range" min="${min}" max="${max}" value="${value}" step="${step}" data-key="${key}"></label>`
}

export function controls(g: Game) {
  const ui = document.querySelector('#ui')!
  const screen = fullscreen(document, matchMedia('(display-mode: fullscreen)').matches)
  if (screen) {
    // Touch activation arrives on pointerup, after the canvas has committed the stroke.
    document.querySelector<HTMLCanvasElement>('#sky')!.addEventListener('pointerup', (e) => {
      if (e.isTrusted && e.isPrimary && e.button === 0) void screen.first()
    })
    document.addEventListener('fullscreenchange', () => {
      if (g.panel === 'settings') refresh()
    })
  }
  let timer = 0,
    photo: HTMLCanvasElement | undefined,
    removeIndex = 0
  let before = ''
  g.notice = (s: string) => {
    const status = document.querySelector<HTMLElement>('#status')!
    status.textContent = s
    clearTimeout(timer)
    timer = window.setTimeout(() => (status.textContent = ''), 2350)
  }
  const back = (to: string, label = '戻る') => button(to, label, 'back', 'back')
  function panel() {
    const t = g.town
    switch (g.panel) {
      case 'place':
        return (
          options('place', places, t.place) +
          options('style', ['絵本', '模型'], t.style) +
          button('tune', '質感と緑を調整', 'tune', 'text')
        )
      case 'tune':
        return (
          slider('green', '緑の量', t.green) +
          slider('light', '明るさ', t.light) +
          slider('age', '古び具合', t.age) +
          back('place')
        )
      case 'time':
        return (
          options('time', times, t.time, suns) +
          button('cycle', g.cycle ? '時を止める' : '時間を進める', g.cycle ? 'pause' : 'play', 'text')
        )
      case 'menu':
        return (
          '<div class="menu">' +
          button('save', '保存', 'save') +
          button('load', '読み込む', 'load') +
          button('home', '正面に戻す', 'home') +
          button('move', 'ずらす', 'move') +
          button('settings', '設定', 'tune') +
          button('clear', '全消去', 'clear', 'danger') +
          '</div>'
        )
      case 'settings':
        return (
          slider('brush', '筆の太さ', g.brush, 0.4, 2.3, 0.04) +
          slider('zoom', '建物の大きさ', g.view.zoom, 0.18, 3.4, 0.02) +
          (screen
            ? button(
                'fullscreen',
                '全画面　' + (screen.active ? 'オン' : 'オフ'),
                '',
                'text',
                `aria-pressed="${screen.active}"`,
              )
            : '') +
          button(
            'low',
            '低電力モード　' + (g.low ? 'オン' : 'オフ'),
            '',
            'text',
            `aria-pressed="${g.low}"`,
          ) +
          '<p>2本指で移動と拡大、ひねると回転します。</p>' +
          back('menu')
        )
      case 'clear':
        return (
          '<h2>まちを消しますか？</h2><p>保存したまちは残ります。</p><div class="options">' +
          button('dismiss', 'やめる') +
          button('empty', '全消去', '', 'danger') +
          '</div>'
        )
      case 'load':
        return (
          (saved()
            .map(({ date, code }, i) => {
              const town = decode(code)!
              const name = places[town.place] + '・' + times[town.time]
              return (
                '<div class="slot">' +
                button(
                  'load-' + i,
                  name + '<small>' + new Date(date).toLocaleString('ja-JP') + '</small>',
                ) +
                tool('remove-' + i, 'この保存を削除', 'clear') +
                '</div>'
              )
            })
            .join('') || '<p>保存したまちはまだありません。</p>') +
          button('starter', '最初のまちを開く', 'place', 'text') +
          back('menu')
        )
      case 'remove':
        return (
          '<h2>この保存を削除しますか？</h2><div class="options">' +
          button('load', 'やめる') +
          button('delete', '削除', '', 'danger') +
          '</div>'
        )
      case 'share':
        return (
          button(
            'send',
            liffId
              ? 'LINEで共有'
              : typeof navigator.share === 'function'
                ? 'まちを共有'
                : 'リンクをコピー',
            liffId || typeof navigator.share === 'function' ? 'share' : 'copy',
            'primary',
          ) +
          (liffId || typeof navigator.share === 'function'
            ? button('copy', 'リンクをコピー', 'copy', 'secondary')
            : '') +
          button('photo', '画像を保存', 'photo', 'text')
        )
      case 'link':
        return (
          '<label>リンクを長押ししてコピー<input class="link" readonly value="' +
          shareUrl(t) +
          '"></label>' +
          back('share')
        )
      case 'photo':
        return (
          '<p>画像を長押しして保存できます。</p><img alt="自分のまち" src="' +
          photo!.toDataURL() +
          '">' +
          (navigator.canShare?.({ files: [new File([''], 'town.png', { type: 'image/png' })] })
            ? button('file', '画像を共有', 'share', 'primary')
            : '') +
          back('share')
        )
      default:
        return ''
    }
  }
  function refresh() {
    const name = g.panel
    const selected = (act: string) => !name && g.mode === act
    const buttons = [
      ['draw', '描く'],
      ['erase', '消す'],
      ['turn', '回す'],
      ['place', '街並み'],
      ['shuffle', '別の街'],
    ]
    const time = g.town.time
    const expanded = panel()
    const focus =
      document.activeElement instanceof HTMLElement && document.activeElement.matches(':focus-visible')
        ? document.activeElement.dataset.action
        : undefined
    const hint =
      g.mode === 'move'
        ? 'ドラッグで建物をずらします'
        : !g.town.mask.size
          ? '空をなぞって、まちをつくろう'
          : g.hint
            ? '空をなぞると、まちが広がります'
            : ''
    ui.innerHTML = `
      ${DEBUG ? '<output id="debug" aria-live="off">' + g.readout() + '</output>' : ''}
      <div class="quick card">
        ${tool('sound', g.sound ? '音を消す' : '音を出す', g.sound ? 'sound' : 'mute')}
        ${tool('share', '共有')}${tool('menu', 'メニュー')}
      </div>
      ${!expanded && hint ? '<div class="hint card">' + icons.touch + hint + '</div>' : ''}
      <div class="bottom">
        ${
          expanded
            ? '<section class="panel card">' + expanded + '</section>'
            : `
        <div class="tools">
          <div class="card">${tool('undo', '元に戻す', 'undo', g.past.length ? '' : 'disabled')}${tool('redo', 'やり直す', 'redo', g.future.length ? '' : 'disabled')}</div>
          <div class="card">${button('time', times[time] + icons.down, suns[time], 'time')}${tool('play', g.play ? '自動回転を止める' : '自動回転', g.play ? 'pause' : 'play')}</div>
        </div>`
        }
        <nav class="card">${buttons.map(([action, label]) => button(action, label, action, selected(action) ? 'selected' : name === action ? 'picked' : '', action === 'shuffle' && !g.town.mask.size ? 'disabled' : '')).join('')}</nav>
      </div>`
    if (focus)
      ui.querySelector<HTMLButtonElement>('[data-action="' + focus + '"]')?.focus({
        preventScroll: true,
      })
  }
  const panels = ['menu', 'settings', 'load', 'clear', 'place', 'tune', 'time', 'share']
  async function action(id: string) {
    const [act, k] = id.split('-')
    const t = g.town
    const n = Number(k)
    const old = g.panel
    g.panel = ''
    if (panels.includes(act) && k === undefined) g.panel = old === act ? '' : act
    else if (act === 'draw' || act === 'erase' || act === 'turn' || act === 'move') {
      g.mode = act as Mode
      g.play = false
      g.hint = false
      if (act === 'turn') g.notice('指で左右に回転、上下で傾けます')
      if (act === 'draw' && old === '' && !read('penTip')) {
        g.notice('筆の太さはメニューの設定で変えられます')
        write('penTip', '1')
      }
    } else if (act === 'place') {
      g.panel = 'place'
      g.change({ place: n }, true)
    } else if (act === 'style') {
      g.panel = 'place'
      g.change({ style: n })
    } else if (act === 'time') g.change({ time: n })
    else if (act === 'cycle') g.cycle = !g.cycle
    else if (act === 'undo' || act === 'redo') g.history(act === 'redo')
    else if (act === 'play') g.play = !g.play
    else if (act === 'sound') {
      g.sound = !g.sound
      write('sound', g.sound ? 'on' : 'off')
      if (g.sound) {
        unlock()
        pop()
      }
    } else if (act === 'shuffle') {
      g.change({ version: 2, seed: crypto.getRandomValues(new Uint32Array(1))[0] }, true)
      if (g.sound) {
        unlock()
        pop()
      }
    } else if (act === 'empty') {
      g.mode = 'draw'
      g.change({ version: 2, mask: new Set() }, false, true)
    } else if (act === 'home') g.resetView()
    else if (act === 'low') {
      g.low = !g.low
      g.panel = 'settings'
      write('low', g.low ? 'on' : 'off')
    } else if (act === 'save') g.notice(save(t) ? 'この端末に保存しました' : '保存できませんでした')
    else if (act === 'load') g.load(decode(saved()[n].code)!)
    else if (act === 'starter') g.load(starter())
    else if (act === 'remove') {
      removeIndex = n
      g.panel = 'remove'
    } else if (act === 'delete') {
      if (!removeSlot(removeIndex)) g.notice('削除できませんでした')
      g.panel = 'load'
    } else if (act === 'photo') {
      photo = g.photo()
      g.panel = 'photo'
    } else if (act === 'file') {
      const blob = await new Promise<Blob | null>((resolve) => photo!.toBlob(resolve))
      if (blob) await navigator.share({ files: [new File([blob], 'town.png', { type: 'image/png' })] })
      g.panel = 'photo'
    } else if (act === 'send' || act === 'copy') {
      try {
        if (act === 'copy') {
          await navigator.clipboard.writeText(shareUrl(t))
          g.notice('リンクをコピーしました')
        } else if ((await send(t, true)) === 'copied') g.notice('リンクをコピーしました')
      } catch (e) {
        if ((e as Error).name !== 'AbortError') g.panel = 'link'
      }
    }
    if (g.panel !== 'photo') photo = undefined
    g.activate()
    refresh()
  }
  ui.addEventListener('click', (e) => {
    const id = (e.target as Element).closest('button')?.dataset.action
    if (id === 'fullscreen') {
      void screen?.toggle()
      return
    }
    if (id && e.isTrusted) void screen?.first()
    if (id)
      void action(id).catch((e) => {
        if ((e as Error).name !== 'AbortError') g.notice('操作できませんでした')
        if (id === 'file') g.panel = 'photo'
        refresh()
      })
  })
  ui.addEventListener('input', (e) => {
    const input = e.target as HTMLInputElement,
      key = input.dataset.key
    const val = input.valueAsNumber
    if (!before) before = encode(g.town)
    if (key === 'brush') g.brush = val
    if (key === 'zoom') g.setZoom(val)
    if (key === 'light' || key === 'age' || key === 'green') {
      g.town[key] = val
      if (key === 'green') g.rebuild()
    }
    g.activate()
  })
  ui.addEventListener('change', () => {
    if (before) g.record(before)
    before = ''
  })
  g.refresh = refresh
  refresh()
}
