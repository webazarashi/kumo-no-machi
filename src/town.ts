import { streets, type Plot } from './streets'
import { cell, col, row } from './grid'
export { cell, col, row }

export const W = 1.26,
  D = 1.22,
  LIMIT = 144,
  PART_LIMIT = 36000
export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

export interface Town {
  version?: 1 | 2
  mask: Set<number>
  seed: number
  place: number
  time: number
  style: number
  age: number
  light: number
  green: number
}

export function starter(): Town {
  const mask = new Set<number>()
  ;[
    [3, 0, 0],
    [2, -1, 1],
    [1, -2, 2],
    [0, -3, 3],
    [-1, -3, 3],
    [-2, -2, 2],
    [-3, -1, 0],
  ].forEach(([y, a, b]) => {
    for (let x = a; x <= b; x++) mask.add(cell(x, y))
  })
  return { version: 2, mask, seed: 7853, place: 0, time: 1, style: 0, age: 4, light: 5, green: 7 }
}

export function hash(seed: number, x: number, y: number, z = 0) {
  let n = seed ^ Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177)
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d)
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b)
  return (n ^ (n >>> 16)) >>> 0
}

export function random(seed: number) {
  return () => hash(++seed, 0, 0) / 4294967296
}

// The mask is the final sampled stroke, independent of pointer frequency or screen size.
export function dab(mask: Set<number>, x: number, y: number, r: number, erase: boolean) {
  let blocked = false
  for (let j = Math.round(y - r); j <= Math.round(y + r); j++) {
    for (let i = Math.round(x - r); i <= Math.round(x + r); i++) {
      if ((i !== Math.round(x) || j !== Math.round(y)) && Math.hypot((i - x) * W, j - y) > r) continue
      const id = cell(i, j)
      if (id === -1 || (!erase && mask.size >= LIMIT && !mask.has(id))) {
        blocked = true
        continue
      }
      if (erase) mask.delete(id)
      else mask.add(id)
    }
  }
  return blocked
}

export function encode(t: Town) {
  const { mask, seed, place, time, style, age, light, green } = t
  const bytes = [
    ((t.version ?? 1) << 4) | (place << 2) | time,
    (style << 7) | age,
    (light << 4) | green,
    seed >>> 24,
    (seed >>> 16) & 255,
    (seed >>> 8) & 255,
    seed & 255,
  ]
  const ids = [...mask].sort((a, b) => a - b)
  let prev = -1
  for (let i = 0; i < ids.length; i++) {
    const d = ids[i] - prev
    if (d > 63) bytes.push(128 | (d >> 6))
    let n = 0
    while (ids[i + 1] === ids[i] + 1 && n < 255) {
      n++
      i++
    }
    bytes.push((n ? 64 : 0) | (d & 63))
    if (n) bytes.push(n)
    prev = ids[i]
  }
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}

export function decode(s: string): Town | null {
  if (!/^[\w-]{10,400}$/.test(s)) return null
  try {
    const a = Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
    const place = (a[0] >> 2) & 3,
      age = a[1] & 127,
      green = a[2] & 15,
      light = a[2] >> 4
    const version = a[0] >> 4
    if ((version !== 1 && version !== 2) || place > 2 || Math.max(age, green, light) > 10) return null
    const mask = new Set<number>()
    let last = -1
    for (let i = 7; i < a.length;) {
      const high = a[i] & 128 ? (a[i++] & 127) << 6 : 0
      const v = a[i++],
        d = high + (v & 63),
        len = v & 64 ? a[i++] + 1 : 1
      if (i > a.length || v > 127 || !d || last + d + len > 1536 || mask.size + len > LIMIT) return null
      last += d
      for (let k = 0; k < len; k++) mask.add(last + k)
      last += len - 1
    }
    const t: Town = {
      version,
      mask,
      seed: new DataView(a.buffer).getUint32(3),
      place,
      time: a[0] & 3,
      style: a[1] >> 7,
      age,
      light,
      green,
    }
    return encode(t) === s ? t : null
  } catch {
    return null
  }
}

export interface Room {
  plot?: Plot
  crown?: number
  loggia?: boolean
  x: number
  y: number
  z: number
  key: number
  seed: number
  bridge: boolean
  top: boolean
  bottom: boolean
  front: boolean
  back: boolean
  left: boolean
  right: boolean
  aboveLeft: boolean
  aboveRight: boolean
  terrace: boolean
  stairs: number
  signature: number | string
  headroom: number
  clearance: number
  recess: number
  landing: number
}

export function rooms(t: Town) {
  const volume = new Set<number>()
  const offsetX = t.seed >>> 24,
    offsetY = (t.seed >>> 16) & 255
  const noise = (x: number, y: number, z: number) =>
    hash(t.seed & 65535, ((x + offsetX) << 24) >> 24, ((y + offsetY) << 24) >> 24, z)
  const at = (x: number, y: number, z: number) => (z + 2) * 2048 + cell(x, y)
  const has = (x: number, y: number, z: number) => volume.has(at(x, y, z))
  const plan = t.version === 2 ? streets(t, noise, at) : undefined
  for (const id of plan?.mask ?? t.mask) {
    const x = col(id),
      y = row(id)
    volume.add(at(x, y, 0))
    // Reserve the whole lot for adjacency checks. Only its anchor emits geometry.
    if (plan?.wide.has(id)) {
      volume.add(at(x, y, 1))
      volume.add(at(x, y, -1))
      continue
    }
    const solid = (i: number, j: number) => Number((plan?.mask ?? t.mask).has(cell(i, j)))
    const width = solid(x - 1, y) + solid(x + 1, y)
    const below = solid(x, y - 1),
      above = solid(x, y + 1)
    for (const dir of [-1, 1]) {
      const n = noise(x, 0, dir) % 11
      if (width + below + above >= 3 && (above || (below && n > 4)) && (n !== 0 || width === 2)) {
        volume.add(at(x, y, dir))
        const ledge = noise(x, Math.floor((y + n) / 3), dir * 17) % 9
        if (width === 2 && above && below && (n >= 7 ? ledge >= 2 : ledge === 0))
          volume.add(at(x, y, dir * 2))
      }
    }
  }
  const result = new Map<number, Room>()
  for (const key of volume) {
    const x = col(key % 2048),
      y = row(key % 2048),
      z = (key >> 11) - 2
    const plot = plan?.plots.get(key)
    if (z && !plot && plan?.wide.has(key % 2048)) continue
    const top = !has(x, y + 1, z),
      bottom = !has(x, y - 1, z),
      front = !has(x, y, z + 1),
      back = !has(x, y, z - 1)
    const left = !has(x - 1, y, z),
      right = !has(x + 1, y, z)
    const aboveLeft = has(x - 1, y + 1, z),
      aboveRight = has(x + 1, y + 1, z)
    const bridge = top && bottom && !left && !right && front && back
    const terrace = top && (has(x, y + 1, z - 1) || has(x, y + 1, z + 1))
    const seed = noise(x, y, z)
    const gap = (dir: number) => {
      for (let k = 1; k <= 5; k++) if (has(x, y + k * dir, z)) return k - 1
      return 5
    }
    const headroom = gap(1),
      clearance = gap(-1)
    const recess =
      Number(has(x - 1, y, z + 1)) +
      2 * Number(has(x + 1, y, z + 1)) +
      4 * Number(has(x + 1, y, z - 1)) +
      8 * Number(has(x - 1, y, z - 1))
    const stairs =
      !plot &&
      !plan?.wide.has(key % 2048) &&
      (!z || !plan?.wide.has(cell(x + (aboveLeft ? -1 : 1), y + 1))) &&
      headroom >= 3 &&
      top &&
      !bridge &&
      !bottom &&
      front &&
      aboveLeft !== aboveRight &&
      !has(x + (aboveLeft ? -1 : 1), y, z + 1) &&
      !has(x + (aboveLeft ? -1 : 1), y + 2, z) &&
      seed % 4 !== 0
        ? aboveLeft
          ? -1
          : 1
        : 0
    const signature = [
      top,
      bottom,
      front,
      back,
      left,
      right,
      aboveLeft,
      aboveRight,
      terrace,
      bridge,
      !!stairs,
    ].reduce((a, b) => a * 2 + Number(b), 0)
    result.set(key, {
      plot,
      crown: !z && top ? plan?.crowns.get(key % 2048) : undefined,
      loggia:
        !!plan &&
        !plot &&
        !top &&
        !bottom &&
        (front || back) &&
        (left || right) &&
        (y + 24 + noise(x, 0, 47 * z)) % 4 === 0,
      key,
      x,
      y,
      z,
      seed,
      top,
      bottom,
      front,
      back,
      left,
      right,
      aboveLeft,
      aboveRight,
      bridge,
      terrace,
      stairs,
      headroom,
      clearance,
      recess,
      landing: 0,
      signature: ((signature * 6 + headroom) * 6 + clearance) * 16 + recess,
    })
  }
  for (const r of result.values())
    if (r.stairs) {
      const next = result.get(at(r.x + r.stairs, r.y + 1, r.z))!
      next.landing |= r.stairs > 0 ? 1 : 2
    }
  for (const r of result.values()) {
    r.signature = Number(r.signature) * 4 + r.landing
    if (r.plot) r.signature = JSON.stringify(r.plot)
    else if (r.crown) r.signature = r.signature + '/' + r.crown
    else if (r.loggia) r.signature = r.signature + '/garden'
  }
  return result
}

// A narrow stroke crossing a corner should join on an edge, not just at one vertex.
export function joinStart(mask: Set<number>, x: number, y: number) {
  const i = Math.round(x),
    j = Math.round(y)
  if (mask.has(cell(i, j)) || !mask.size || mask.size >= LIMIT - 1) return
  const candidates = [
    [0, -1],
    [0, 1],
    [-1, 0],
    [1, 0],
  ]
  if (candidates.some(([u, v]) => mask.has(cell(i + u, j + v)))) return
  for (const [u, v] of [
    ...candidates.map(([u, v]) => [2 * u, 2 * v]),
    [-1, 1],
    [-1, -1],
    [1, -1],
    [1, 1],
  ]) {
    if (!mask.has(cell(i + u, j + v))) continue
    const id = cell(i + Math.sign(u), j + (u ? 0 : Math.sign(v)))
    if (id >= 0) mask.add(id)
    return
  }
}

export function shifted(seed: number, dx: number, dy: number) {
  return (
    (((((seed >>> 24) - dx) & 255) << 24) | ((((seed >>> 16) + dy) & 255) << 16) | (seed & 65535)) >>> 0
  )
}
