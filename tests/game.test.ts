import { describe, test, expect } from 'vitest'
import { W, D, starter, cell, rooms, encode, decode, dab, LIMIT, type Town } from '../src/town'
import { build, Mat, Mesh, type Part } from '../src/model'
import { Growth } from '../src/growth'
import { Fingers } from '../src/input'

const parts = (t: Town) =>
  [...rooms(t).values()].sort((a, b) => a.key - b.key).flatMap((r) => build(t, r))
function ring() {
  const t = starter()
  t.mask.clear()
  for (let i = 0; i < 96; i++)
    dab(t.mask, Math.cos((i * Math.PI) / 48) * 3, Math.sin((i * Math.PI) / 48) * 4, 0.71, false)
  return t
}

describe('体積と生成', () => {
  test('同じ種と線なら描いた順序によらない', () => {
    const t = starter()
    expect(parts(t)).toEqual(parts({ ...t, mask: new Set([...t.mask].reverse()) }))
    expect(parts(t)).not.toEqual(parts({ ...t, seed: t.seed + 1 }))
  })
  test('輪の中心が空き、奥行きの全ての部屋が中心層へつながる', () => {
    const t = ring()
    expect(t.mask.has(cell(0, 0))).toBe(false)
    const m = rooms(t)
    for (const r of m.values()) {
      expect(t.mask.has(cell(r.x, r.y))).toBe(true)
      if (r.z) expect(m.has(r.key - Math.sign(r.z) * 2048)).toBe(true)
    }
  })
  test('描き足しで離れた区画は変わらない', () => {
    const t = starter(),
      a = rooms(t)
    dab(t.mask, 3.6, -2, 1.2, false)
    const b = rooms(t)
    let same = 0
    for (const [id, r] of a) if (r.signature === b.get(id)?.signature) same++
    expect(same / a.size).toBeGreaterThan(0.8)
  })
  test('消して作り直した結果が新規生成に一致し、空に戻せる', () => {
    const t = starter(),
      g = new Growth()
    g.plan(t, 0)
    g.advance()
    dab(t.mask, 0, 0, 1.85, true)
    g.plan(t, 1)
    while (g.remaining) g.advance()
    const built = [...g.blocks.values()].sort((a, b) => a.room.key - b.room.key).flatMap((b) => b.parts)
    expect(built).toEqual(parts(t))
    t.mask.clear()
    g.plan(t, 2)
    expect(g.blocks.size).toBe(0)
  })
  test('細い横道に橋を架ける', () => {
    const t = starter()
    t.mask = new Set([-2, -1, 0, 1, 2].map((x) => cell(x, 0)))
    expect([...rooms(t).values()].filter((r) => r.bridge)).toHaveLength(3)
  })
  test('区画から大きく逸れない', () => {
    for (const t of [ring(), starter()])
      for (const r of rooms(t).values()) {
        for (const {
          pos: [x, y, z],
          size,
        } of build(t, r)) {
          if (!(
            Math.abs(x - r.x * W) < 1.22 &&
            Math.abs(z - r.z * D) < 1.22 &&
            y - r.y >= -2.4 &&
            y - r.y <= 3.1 &&
            size.every((n) => n > 0)
          ))
            throw Error([x, y, z].join())
        }
      }
  })
})

function bounds(p: Part) {
  const [x, y, z] = p.size
  if (p.shape === Mesh.Dome) p = { ...p, pos: [p.pos[0], p.pos[1] + y / 2, p.pos[2]] }
  const c = Math.abs(Math.cos(p.roll)),
    s = Math.abs(Math.sin(p.roll))
  const dim = [x * c + y * s, y * c + x * s, z]
  if (Math.abs(Math.sin(p.yaw)) > 0.9) dim.reverse()
  return { p, dim }
}
function detached(ps: Part[]) {
  const boxes = ps.filter((p) => p.mat !== Mat.Smoke).map(bounds)
  const seen = new Set([boxes[0]])
  for (const a of seen)
    for (const b of boxes) {
      if (
        !seen.has(b) &&
        a.p.pos.every((v, i) => Math.abs(v - b.p.pos[i]) <= (a.dim[i] + b.dim[i]) / 2 + 0.02)
      )
        seen.add(b)
    }
  return boxes.filter((b) => !seen.has(b)).map((b) => [Mesh[b.p.shape], Mat[b.p.mat], b.p.pos])
}

test('煙を除く全ての部品が土台から接触をたどれる', () => {
  for (const t of [starter(), ring()])
    for (let place = 0; place < 3; place++) {
      for (const r of rooms(t).values()) {
        const loose = detached(build({ ...t, place }, r))
        expect(loose, JSON.stringify({ place, x: r.x, y: r.y, z: r.z })).toEqual([])
      }
    }
})

describe('共有と上限', () => {
  test('初版で作った共有 URL から同じ区画と 5877 部品が復元される', () => {
    const url = new URL(
      'https://kumo-no-machi.proto-jp.workers.dev/#EQRXAAAerYlTAV4CXQJdAl0EWwZaBlsEXQIf',
    )
    const code = url.hash.slice(1)
    const town = decode(code)!
    expect(town).toEqual({
      seed: 7853,
      place: 0,
      time: 1,
      style: 0,
      green: 7,
      age: 4,
      light: 5,
      mask: new Set([
        594, 595, 625, 626, 627, 656, 657, 658, 687, 688, 689, 718, 719, 720, 721, 722, 749, 750, 751,
        752, 753, 754, 755, 781, 782, 783, 784, 785, 786, 787, 814, 815, 816, 817, 818, 847, 848, 849,
        880,
      ]),
    })
    expect(parts(town)).toHaveLength(5877)
    expect(encode(town)).toBe(code)
  })
  test('空、輪、最大の種、異なる画風を往復する', () => {
    for (const t of [
      starter(),
      ring(),
      {
        ...starter(),
        mask: new Set<number>(),
        seed: 0xffffffff,
        style: 1,
        time: 3,
        place: 2,
        age: 10,
        green: 10,
      },
    ]) {
      const code = encode(t)
      expect(code).toMatch(/^[a-zA-Z0-9_-]+$/)
      expect(decode(code)).toEqual(t)
    }
  })
  test('塗り過ぎ、破損、不正な範囲を拒否する', () => {
    const t = starter()
    for (let i = -10; i <= 10; i++) for (let j = -10; j <= 10; j++) dab(t.mask, i, j, 1.5, false)
    expect(t.mask.size).toBe(LIMIT)
    expect(decode(encode(t))).toEqual(t)
    t.mask.add(0)
    for (const code of [
      encode(t),
      'x'.repeat(10000),
      '%3Chtml',
      encode({ ...t, mask: new Set([1536]) }),
    ])
      expect(decode(code)).toBeNull()
  })
})

describe('指を離す順序', () => {
  test('2本目で一筆を取り消し、残った1本も描画させない', () => {
    const actions: string[] = []
    const f = new Fingers(
      (a) => actions.push(a),
      () => actions.push('pair'),
    )
    const p = { x: 50, y: 30 }
    f.down(1, p)
    f.move(1, p)
    f.down(2, p)
    f.move(2, p)
    f.up(1)
    f.move(2, p)
    f.up(2)
    expect(actions).toEqual(['begin', 'move', 'rollback', 'pair'])
    expect(f.active.size).toBe(0)
  })
  test('cancel と capture 消失が重なっても確定は一度だけ', () => {
    const actions: string[] = [],
      p = { x: 0, y: 0 }
    const f = new Fingers(
      (a) => actions.push(a),
      () => {},
    )
    f.down(3, p)
    f.up(3, true)
    f.up(3)
    f.down(4, p)
    f.down(5, p)
    f.down(6, p)
    f.reset()
    f.down(1, p)
    f.up(1)
    f.up(1, true)
    expect(actions).toEqual(['begin', 'rollback', 'begin', 'rollback', 'begin', 'commit'])
    expect(f.active.size).toBe(0)
  })
})

test('上限まで独立した家を置いても部品予算内で全区画を表示する', async () => {
  const { detail, visible, structure } = await import('../src/detail')
  const { PART_LIMIT } = await import('../src/town')
  for (const spread of [1, 2])
    for (let place = 0; place < 3; place++) {
      const mask = new Set(
        Array.from({ length: LIMIT }, (_, i) =>
          cell(((i % 12) - 6) * spread, (Math.floor(i / 12) - 6) * spread),
        ),
      )
      const t = { ...starter(), mask, place, green: 10 }
      const blocks = [...rooms(t).values()].map((room) => ({ room, parts: build(t, room), born: 0 }))
      const { list, lod, compact } = detail(blocks, 0)
      const counts = list.map(
        (b) => b.parts.filter((p) => visible(p, lod) && (!compact || structure(p))).length,
      )
      expect(Math.min(...counts)).toBeGreaterThan(0)
      expect(counts.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(PART_LIMIT)
    }
})

test('穴の上下で岩と屋根の領域を分ける', () => {
  for (let gap = 1; gap <= 4; gap++) {
    const t = { ...starter(), mask: new Set([cell(0, 0), cell(0, gap + 1)]) }
    const [a, b] = [...rooms(t).values()]
    const top = Math.max(...build(t, a).map((p) => p.pos[1] + p.size[1] * 0.5))
    const bottom = Math.min(...build(t, b).map((p) => p.pos[1] - p.size[1] * 0.5))
    expect(top).toBeLessThan(bottom)
  }
})

test('離散した区画でも木や設備が土台から離れない', () => {
  for (let seed = 1; seed < 20; seed++) {
    const t = { ...starter(), seed, place: seed % 3 }
    for (const r of rooms(t).values()) {
      const loose = detached(build(t, r))
      if (loose.length) throw Error(JSON.stringify({ seed, r, loose }))
    }
  }
})

test('ずらした模様が同じ輪郭内を移り、種を戻すと元どおりになる', async () => {
  const { shifted } = await import('../src/town')
  const t = starter()
  const next = { ...t, seed: shifted(t.seed, 1, 0) }
  const room = [...rooms(t).values()].find((r) => r.x === 0 && r.y === 0 && r.z === 0)!
  const moved = [...rooms(next).values()].find((r) => r.x === 1 && r.y === 0 && r.z === 0)!
  expect(moved.seed).toEqual(room.seed)
  expect(decode(encode(next))?.mask).toEqual(t.mask)
  expect(shifted(next.seed, -1, 0)).toBe(t.seed)
})

test('生成途中の設定変更と描き足しが同じフレームに来ても古い設定が残らない', () => {
  const t = starter(),
    g = new Growth()
  g.plan(t, 0)
  g.advance(false, 100)
  t.green = 0
  g.plan(t, 1)
  g.advance(false, 0)
  dab(t.mask, 2, 1, 1.6, false)
  g.plan(t, 1.1)
  while (g.remaining) g.advance()
  expect([...g.blocks.values()].sort((a, b) => a.room.key - b.room.key).flatMap((b) => b.parts)).toEqual(
    parts(t),
  )
})

test('低モーションでは一括表示、通常時は土台を最初に分割生成する', () => {
  const g = new Growth()
  g.plan(starter(), 1, true)
  g.advance(false, 0)
  expect(g.remaining).toBeGreaterThan(0)
  expect([...g.blocks.values()][0].born).toBe(1)
  g.plan(starter(), 2, true)
  while (g.remaining) g.advance(true)
  expect(g.until).toBe(2)
})
