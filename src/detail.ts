import { Mat, Mesh, Move, type Part, type Block } from './model'
import { PART_LIMIT } from './town'

export function visible(p: Part, lod: number) {
  if (!lod) return true
  if (p.move === Move.Walk || p.move === Move.Smoke || p.mat === Mat.Fan) return false
  if (lod === 1) return true
  if (p.mat === Mat.Leaves && p.size[0] < 0.24) return false
  if (p.mat === Mat.Fabric && p.size[2] < 0.06) return false
  if (p.phase === 3 && p.mat === Mat.Wood && p.size[2] < 0.03 && p.size[1] < 0.03) return false
  return true
}

export function structure(p: Part) {
  return p.phase <= 2 || p.mat === Mat.Glass || (p.mat === Mat.Glow && p.shape === Mesh.Box)
}

export function detail(blocks: Iterable<Block>, lod: number) {
  const list = Array.from(blocks)
  let total = 0
  for (const b of list) total += b.parts.length
  if (total <= PART_LIMIT) return { list, lod, compact: false }
  total = 0
  for (const b of list) for (const p of b.parts) if (visible(p, 2)) total++
  if (total <= PART_LIMIT) return { list, lod: 2, compact: false }

  // Reserve room for foundations and walls before allocating the detail budget.
  const budget = Math.floor(PART_LIMIT / list.length)
  return {
    list: list.map((b) => {
      const parts = b.parts.filter((p) => visible(p, 2) && structure(p))
      if (parts.length <= budget) return { ...b, parts }
      const core = parts.filter(
        (p) => p.phase <= 1 || p.mat === Mat.Tile || p.mat === Mat.Plaster || p.mat === Mat.Soil,
      )
      return { ...b, parts: core.slice(0, budget) }
    }),
    lod: 2,
    compact: true,
  }
}
