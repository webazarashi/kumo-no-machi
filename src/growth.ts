import { build, type Block } from './model'
import { rooms, type Room, type Town } from './town'

export const phases = [0, 0.035, 0.225, 0.377, 0.561, 0.693] as const

export class Growth {
  readonly blocks = new Map<number, Block & { variant: string }>()
  private pending: Room[] = []
  private styleKey = ''
  private count = 0
  private ripple = false
  private start = 0
  private town!: Town
  version = 0
  until = 0
  get remaining() {
    return this.pending.length
  }
  plan(t: Town, now: number, replay = false) {
    const key = [t.version ?? 1, t.seed, t.place, t.green].join()
    const next = rooms(t)
    this.town = t
    this.ripple = replay
    this.start = now
    if (replay) this.blocks.clear()
    this.styleKey = key
    for (const id of this.blocks.keys()) if (!next.has(id)) this.blocks.delete(id)
    this.pending = []
    for (const [id, r] of next) {
      const old = this.blocks.get(id)
      if (old?.variant !== key || old.room.signature !== r.signature) this.pending.push(r)
    }
    this.pending.sort((a, b) => a.y - b.y || Math.abs(a.z) - Math.abs(b.z) || a.x - b.x)
    this.count = this.pending.length
    if (replay || !next.size) this.until = now
    this.version++
  }
  advance(instant = false, budget = 3) {
    if (!this.pending.length) return
    const stop = performance.now() + budget
    do {
      const r = this.pending.shift()!
      const prev = this.blocks.get(r.key)
      const lag = this.ripple ? 0.98 * (1 - (this.pending.length + 1) / this.count) : 0
      const born = instant ? -3 : (prev?.born ?? this.start + lag)
      this.blocks.set(r.key, { room: r, parts: build(this.town, r), born, variant: this.styleKey })
      this.until = Math.max(this.until, born + 1.1)
    } while (this.pending.length && performance.now() < stop)
    this.version++
  }
}
