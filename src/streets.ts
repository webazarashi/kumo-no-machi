import { cell, col, row } from './grid'
import type { Town } from './town'

export interface Plot {
  span: number
  height: number
  depth: number
  lane: number
  steps: number
  landing: number
  court: boolean
  open: boolean
  market: boolean
  exposed: number
  base: boolean
}

type Field = (x: number, y: number, z: number) => number

// Only expand a street from a solid patch. Thin silhouettes keep their individual rooms.
export function streets(t: Town, noise: Field, at: Field) {
  const wide = new Set<number>()
  const crowns = new Map<number, number>()
  const plots = new Map<number, Plot>()
  const mask = new Set(t.mask)
  const has = (x: number, y: number) => mask.has(cell(x, y))
  const thick = (x: number, y: number) => wide.has(cell(x, y))
  for (const id of mask) {
    const x = col(id),
      y = row(id)
    let n = 0
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) if (has(x + i, y + j)) n++
    if (n < 34 || !has(x, y + 1) || !has(x, y - 1) || !has(x - 1, y) || !has(x + 1, y)) continue
    const radius = Math.min(n - 34, 2)
    for (let i = -radius; i <= radius; i++)
      for (let j = -radius; j <= radius; j++) {
        const c = cell(x + i, y + j)
        if (mask.has(c)) wide.add(c)
      }
  }

  // Cut small valleys only on exposed rims above/below a solid, connected core.
  const trim: number[] = []
  for (const id of wide) {
    const x = col(id),
      y = row(id)
    for (const d of [-1, 1]) {
      if (has(x, y + d) || !thick(x, y - 4 * d) || !thick(x, y - 3 * d)) continue
      const edge = !has(x - 1, y) || !has(x + 1, y)
      const corner = !has(x - 2, y) || !has(x + 2, y)
      const depth = Number(edge) + Number(corner || noise(x, d, 111) % 3 === 0)
      for (let i = 0; i < depth; i++) {
        const h = y - i * d
        if (
          !thick(x, h - d) ||
          !thick(x, h - 2 * d) ||
          (!has(x - 1, h - d) && has(x - 1, h)) ||
          (!has(x + 1, h - d) && has(x + 1, h))
        )
          break
        const c = cell(x, h)
        trim.push(c)
      }
    }
  }
  for (const id of trim) {
    wide.delete(id)
    mask.delete(id)
  }
  const ridge: number[] = []
  for (const id of mask) {
    const x = col(id),
      y = row(id)
    const peak =
      !has(x + 1, y) &&
      !has(x - 1, y + 1) &&
      !has(x + 1, y + 1) &&
      (!has(x - 1, y) || (!has(x - 2, y) && has(x, y - 1) && has(x, y - 2) && has(x, y - 3)))
    if (
      (wide.has(id) || peak) &&
      !has(x, y + 1) &&
      !has(x, y + 2) &&
      !has(x, y + 3) &&
      !has(x, y + 4) &&
      !has(x, y + 5)
    ) {
      ridge.push(id)
      crowns.set(id, noise(x, y, 45) % 3 === 0 ? 2 : 3)
    }
  }
  // A landmark wins its neighbourhood. Separate hills can have independent summits.
  const rank = (id: number) => row(id) * 2 ** 32 + noise(col(id), row(id), 197)
  for (const id of ridge) {
    if (
      !ridge.some(
        (other) =>
          Math.abs(col(id) - col(other)) <= 9 &&
          Math.abs(row(id) - row(other)) < 7 &&
          rank(other) > rank(id),
      )
    )
      crowns.set(id, 1)
  }
  if (!wide.size) return { wide, mask, crowns, plots }

  for (const dir of [-1, 1]) {
    const period = [4, 4, 5][t.place]
    const wave =
      t.place === 1
        ? [0, 0, 1, 1, 2, 2, 1, 1]
        : t.place === 2
          ? [0, 0, 0, 0, 1, 1, 1, 0]
          : [0, 0, 1, 1, 1, 0, 0, -1, -1, -1]
    const offset = noise(0, 0, dir * 501) % period
    const level = (x: number, k: number) =>
      k * period + offset + wave[(x + 64 + noise(0, k, dir * 31)) % wave.length]
    const band = (x: number, y: number) => {
      let k = Math.floor((y - offset) / period)
      if (level(x, k) > y) k--
      else if (level(x, k + 1) <= y) k++
      return k
    }
    const lots = new Map<number, Plot & { band: number }>()
    for (const id of wide) {
      const x = col(id),
        y = row(id),
        k = band(x, y)
      if (thick(x, y - 1) && level(x, k) !== y) continue
      let height = 1
      while (thick(x, y + height) && y + height < level(x, k + 1)) height++
      const open = !has(x, y + height)
      const exposed = Number(!thick(x - 1, y)) + 2 * Number(!thick(x + 1, y))
      const depth =
        (t.place === 1 ? 2.54 : 2.37) +
        0.59 * Math.sin(x * 0.96 + (noise(0, k, dir * 68) % 7)) +
        (open ? -0.3 : !thick(x, y - 1) ? 0.26 : 0.08)
      const court = height === 1 || noise(x, k, dir * 71) % 6 === 1
      const base = !has(x, y - 1) && !has(x, y - 2) && !has(x, y - 3)
      lots.set(id, {
        span: 1,
        height,
        band: k,
        depth,
        lane: 0,
        steps: 0,
        landing: 0,
        court,
        open,
        market: false,
        exposed,
        base,
      })
    }
    for (const [id, p] of lots) {
      const x = col(id),
        y = row(id)
      for (const s of [-1, 1]) {
        const next = lots.get(cell(x + s, y + 1))
        if (p.height >= 2 && next?.band === p.band) {
          p.steps = s
          next.landing |= s > 0 ? 1 : 2
          break
        }
      }
    }
    for (const [id, p] of lots) {
      const x = col(id),
        y = row(id)
      // Pair only fixed neighbours, so extending a street cannot shift the rest of it.
      const pair = (x + p.band + (t.seed & 1)) & 1
      const other = lots.get(cell(x + (pair ? -1 : 1), y))
      if (
        other &&
        other.height === p.height &&
        other.open === p.open &&
        other.base === p.base &&
        p.band === other.band &&
        !p.steps &&
        !other.steps &&
        !p.court &&
        !other.court &&
        noise(x - pair, y, dir * 11) % 5 !== 0
      ) {
        if (pair) continue
        p.span = 2
        p.landing |= other.landing
        p.depth = (p.depth + other.depth) * 0.5
        other.depth = p.depth
        p.exposed = (p.exposed & 1) | (other.exposed & 2)
      }
      p.market = p.court && p.height >= 2 && noise(x, p.band, dir * 23) % 2 === 0
      plots.set(at(x, y, dir), p)
    }
    for (const [id, p] of lots) {
      const x = col(id),
        y = row(id)
      // Share a clear strip across a step even when the next frontage recedes.
      let depth = p.depth
      for (const d of [-1, 1]) {
        const otherX = x + (d < 0 ? -1 : p.span)
        const other = lots.get(cell(otherX, y + Number(p.steps === d)))
        if (other?.band === p.band) depth = Math.min(depth, other.depth)
        const lower = lots.get(cell(otherX, y - 1))
        if (lower?.steps === -d) depth = Math.min(depth, lower.depth)
      }
      p.lane = depth - 0.255
    }
  }
  return { wide, mask, crowns, plots }
}
