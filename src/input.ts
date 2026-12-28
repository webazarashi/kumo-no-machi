export type XY = { x: number; y: number }
export type Action = 'begin' | 'move' | 'commit' | 'rollback'
export type Pair = { x: number; y: number; span: number; angle: number }
export class Fingers {
  readonly active = new Map<number, XY>()
  private locked = false
  constructor(
    private single: (act: Action, p: XY) => void,
    private double: (before: Pair, after: Pair) => void,
  ) {}
  private pair() {
    const [a, b] = this.active.values()
    return {
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
      span: Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)),
      angle: Math.atan2(b.y - a.y, b.x - a.x),
    }
  }
  down(id: number, p: XY) {
    if (this.active.has(id)) return
    this.active.set(id, p)
    if (this.active.size === 1) this.single('begin', p)
    else if (!this.locked) {
      this.locked = true
      this.single('rollback', p)
    }
  }
  move(id: number, p: XY) {
    if (!this.active.has(id)) return
    const before = this.active.size === 2 ? this.pair() : null
    this.active.set(id, p)
    if (before) this.double(before, this.pair())
    else if (!this.locked) this.single('move', p)
  }
  up(id: number, cancel = false) {
    const p = this.active.get(id)
    if (!p) return
    this.active.delete(id)
    if (!this.locked) this.single(cancel ? 'rollback' : 'commit', p)
    if (!this.active.size) this.locked = false
  }
  reset() {
    for (const id of this.active.keys()) this.up(id, true)
  }
}

export function bind(canvas: HTMLCanvasElement, fingers: Fingers, unlock: () => void) {
  function point(e: PointerEvent) {
    const r = canvas.getBoundingClientRect()
    return {
      x: ((e.clientX - r.left) * canvas.clientWidth) / r.width,
      y: ((e.clientY - r.top) * canvas.clientHeight) / r.height,
    }
  }
  canvas.onpointerdown = (e) => {
    if (e.button !== 0) return
    e.preventDefault()
    unlock()
    canvas.setPointerCapture(e.pointerId)
    fingers.down(e.pointerId, point(e))
  }
  canvas.onpointermove = (e) => fingers.move(e.pointerId, point(e))
  canvas.onpointerup = (e) => fingers.up(e.pointerId)
  canvas.onpointercancel = canvas.onlostpointercapture = (e) => fingers.up(e.pointerId, true)
  window.addEventListener('blur', () => fingers.reset())
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) fingers.reset()
  })
}
