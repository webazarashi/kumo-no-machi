import type { Block } from './model'
import { W, D, clamp, col, row, type Town } from './town'

export interface View {
  yaw: number
  pitch: number
  zoom: number
  x: number
  y: number
}
export function home(): View {
  return { yaw: -0.39, pitch: 0.3, zoom: 1, x: 0, y: 0 }
}

export interface Frame extends View {
  width: number
  height: number
  scale: number
  cx: number
  cy: number
  quality: number
  t: number
  time: number
  style: number
  light: number
  age: number
}

export interface Renderer {
  update(blocks: Iterable<Block>, lod: number): number
  render(frame: Frame): void
  dispose(): void
}

export function screenSize(w: number, h: number) {
  return Math.max(6, Math.min(w / 10.25, (h - 203) / 11.8))
}
export function layout(v: View, w: number, h: number) {
  return {
    width: w,
    height: h,
    cx: w / 2 + v.x,
    cy: (h - 91) * 0.5 + v.y,
    scale: screenSize(w, h) * v.zoom,
  }
}
type Area = { x: number; y: number; size: readonly [number, number] }

export function resizeView(v: View, before: Area, after: Area, finger?: { x: number; y: number }) {
  const from = layout(v, ...before.size)
  const to = layout(v, ...after.size)
  const ratio = to.scale / from.scale
  if (finger) {
    // Keep the same world point under a held finger even if the browser bars move.
    v.x += finger.x + before.x - after.x - to.cx - (finger.x - from.cx) * ratio
    v.y += finger.y + before.y - after.y - to.cy - (finger.y - from.cy) * ratio
  } else {
    v.x *= ratio
    v.y *= ratio
  }
}
export function fit(t: Town, w: number, h: number) {
  const v = home()
  if (!t.mask.size) return v
  const xs = [...t.mask].map((id) => col(id) * W),
    ys = [...t.mask].map(row)
  const left = Math.min(...xs),
    right = Math.max(...xs),
    top = Math.max(...ys),
    bottom = Math.min(...ys)
  const s = Math.max(
    3,
    Math.min(screenSize(w, h) * 1.2, w / (right - left + 3.3), (h - 254) / (top - bottom + 5.5)),
  )
  v.zoom = s / screenSize(w, h)
  v.x = (-s * (left + right) * Math.cos(v.yaw)) / 2
  v.y = s * ((top + bottom) / 2 - 0.1) * Math.cos(v.pitch)
  return v
}

export function orient(v: View, t: Town, scale: number, yaw: number, pitch: number) {
  let x = 0,
    y = 0
  for (const id of t.mask) {
    x += col(id) * W
    y += row(id)
  }
  const factor = scale / Math.max(1, t.mask.size)
  x *= factor
  y *= factor
  const height = () => y * Math.cos(v.pitch) + x * Math.sin(v.pitch) * Math.sin(v.yaw)
  const h = height()
  v.x += x * (Math.cos(v.yaw) - Math.cos(yaw))
  v.yaw = yaw
  v.pitch = pitch
  v.y += height() - h
}

export function hit(blocks: Iterable<Block>, v: View, u: number, h: number) {
  const c = Math.cos(v.yaw),
    s = Math.sin(v.yaw),
    a = Math.cos(v.pitch),
    b = Math.sin(v.pitch)
  let closest = Infinity,
    point = null
  for (const { room: r } of blocks) {
    // A whole building grows as one block, but the eraser still edits individual cells.
    const p = r.plot
    const z = p ? r.z * (D * 0.5 + p.lane - (p.court ? 0.26 : 0.71)) : r.z * D
    for (let i = 0; i < (p?.span ?? 1); i++) {
      const x = (r.x + i) * W,
        depth = z * c - x * s
      const level = p ? clamp(Math.round((h + b * depth) / a) - r.y, 0, p.height - 1) : 0
      const dx = x * c + z * s - u
      const dy = a * (r.y + level) - b * depth - h
      const dyLimit = p
        ? 0.54
        : r.crown === 1 || (r.top && r.left && r.right)
          ? 2.15
          : r.top
            ? 0.81
            : 0.54
      const offY = Math.max(0, dy - (r.bottom ? 1.21 : 0.52), -dy - dyLimit)
      const dist = Math.hypot(dx, offY)
      const score = dist - 0.15 * depth + Math.abs(dy) * 0.15
      if (dist < 0.81 && score < closest) {
        point = p ? { x: r.x + i, y: r.y + level } : r
        closest = score
      }
    }
  }
  return point
}
