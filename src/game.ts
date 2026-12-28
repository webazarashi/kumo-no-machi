import { type Frame, fit, layout, orient, hit, resizeView } from './view'
import { measureViewport, watchViewport } from './viewport'
import { W, clamp, dab, joinStart, shifted, encode, decode, type Town } from './town'
import { bind, Fingers, type XY, type Action } from './input'
import { Growth, phases } from './growth'
import { initial, persist, read, write } from './storage'
import { pop, unlock } from './sound'
import { webgl } from './webgl'
import { birds } from './birds'

export const DEBUG = true
export type Mode = 'draw' | 'erase' | 'turn' | 'move'
const motion = matchMedia('(prefers-reduced-motion: reduce)')
const sky = document.querySelector<HTMLCanvasElement>('#sky')!
const air = document.querySelector<HTMLCanvasElement>('#air')!

export class Game {
  town = initial()
  private area = measureViewport()
  view = fit(this.town, ...this.area.size)
  mode: Mode = 'draw'
  brush = 1.12
  sound = read('sound') !== 'off'
  low = read('low') === 'on'
  play = false
  cycle = false
  hint = !read('touched')
  panel = ''
  past: string[] = []
  future: string[] = []
  stats = { fps: 0, ms: 0, parts: 0, quality: 2, interval: 0, firstWall: 0 }
  growth = new Growth()
  refresh = () => {}
  notice = (_text: string) => {}
  private renderer = webgl(sky)
  private lost = false
  private fingers: Fingers
  private slideSeed = 0
  private origin = ''
  private startView = this.view
  private prev: XY = { x: 0, y: 0 }
  private suppress = false
  private changed = false
  private lastWarn = -1400
  private drawingAt = 0
  private first = true
  private wallTime = 0
  private measuredStroke = false
  private growthVersion = -1
  private lastLod = -1
  private wake = 0
  private clock = 0
  private last = 0
  private hour = this.town.time
  private timing = { since: 0, sum: 0, n: 0, busy: 0 }
  private raf = 0
  private sample: number[] | null = null
  private maxQuality = 2
  private slow = 0
  private fast = 0
  private pendingFont = true
  private pristineView = true
  get ready() {
    return !this.lost && !this.growth.remaining && this.clock >= this.growth.until
  }
  constructor() {
    this.growth.plan(this.town, 0, true)
    this.fingers = new Fingers(
      (act, p) => this.stroke(act, p),
      (a, b) => {
        if (this.suppress) return
        this.play = false
        this.pristineView = false
        this.zoomAt(b.span / a.span, a.x, a.y)
        this.view.x += b.x - a.x
        this.view.y += b.y - a.y
        const angle = b.angle - a.angle
        this.rotate(Math.atan2(Math.sin(angle), Math.cos(angle)), 0)
        this.activate()
      },
    )
    bind(sky, this.fingers, () => {
      if (this.sound) unlock()
    })
    sky.onwheel = (e) => {
      e.preventDefault()
      this.zoomAt(Math.exp(-e.deltaY * 0.0018), e.offsetX, e.offsetY)
    }
    sky.oncontextmenu = (e) => e.preventDefault()
    sky.addEventListener('webglcontextlost', (e) => {
      e.preventDefault()
      this.lost = true
      this.fingers.reset()
      this.notice('描画の復帰を待っています')
    })
    sky.addEventListener('webglcontextrestored', () => {
      this.renderer.dispose()
      this.renderer = webgl(sky)
      this.lost = false
      this.growthVersion = -1
      this.activate()
      this.notice('描画が戻りました')
    })
    watchViewport(() => {
      if (document.hidden) return
      const before = this.area
      const after = measureViewport()
      this.area = after
      const active = this.fingers.active
      if (this.pristineView && !active.size) this.view = fit(this.town, ...after.size)
      else resizeView(this.view, before, after, active.values().next().value)
      if (active.size) {
        if (this.startView !== this.view) resizeView(this.startView, before, after)
        for (const p of new Set([...active.values(), this.prev])) {
          p.x += before.x - after.x
          p.y += before.y - after.y
        }
      }
      this.activate()
    })
    window.addEventListener('hashchange', () => {
      const town = decode(location.hash.slice(1))
      if (town) this.load(town)
    })
    motion.onchange = () => {
      this.rebuild(true)
      this.play = false
      this.cycle = false
      this.activate()
      this.refresh()
    }
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) cancelAnimationFrame(this.raf)
      else {
        this.last = 0
        this.timing = { since: 0, sum: 0, n: 0, busy: 0 }
        this.activate()
        this.raf = requestAnimationFrame(this.loop)
      }
    })
    this.raf = requestAnimationFrame(this.loop)
  }
  activate() {
    this.wake = performance.now() + 550
  }
  resetView(front = true) {
    this.pristineView = !front
    this.view = fit(this.town, ...this.area.size)
    if (front) {
      this.view.x /= Math.cos(this.view.yaw)
      this.view.yaw = 0
      this.view.pitch = 0.18
    }
    this.play = false
    this.activate()
  }
  private rotate(yaw: number, pitch: number) {
    this.pristineView = false
    const v = this.view
    orient(
      v,
      this.town,
      layout(v, ...this.area.size).scale,
      v.yaw + yaw,
      clamp(v.pitch + pitch, -0.48, 1),
    )
  }
  setZoom(zoom: number) {
    this.pristineView = false
    this.view.zoom = zoom
  }
  private zoomAt(ratio: number, x: number, y: number) {
    const v = this.view,
      f = layout(v, ...this.area.size)
    const zoom = clamp(v.zoom * ratio, 0.18, 3.4)
    v.x += (x - f.cx) * (1 - zoom / v.zoom)
    v.y += (y - f.cy) * (1 - zoom / v.zoom)
    this.setZoom(zoom)
    this.activate()
  }
  history(reverse = false) {
    const entry = (reverse ? this.future : this.past).pop()
    if (!entry) return
    ;(reverse ? this.past : this.future).push(encode(this.town))
    this.cycle = false
    this.town = decode(entry)!
    this.rebuild(false)
    this.saveDraft()
  }
  private saveDraft() {
    if (!persist(this.town)) this.notice('端末に保存できませんでした')
    this.refresh()
  }
  record(before: string) {
    if (encode(this.town) === before) return
    this.past.push(before)
    if (this.past.length > 60) this.past.shift()
    this.future = []
    this.saveDraft()
  }
  change(fields: Partial<Town>, replay = false, fitView = false) {
    const before = encode(this.town)
    Object.assign(this.town, fields)
    if (fitView) this.resetView(false)
    if (fields.time != null) {
      this.cycle = false
      this.hour = fields.time
    }
    if (fields.mask || fields.seed != null || fields.green != null || fields.place != null)
      this.rebuild(replay)
    this.record(before)
    this.activate()
  }
  load(town: Town) {
    this.panel = ''
    this.mode = 'draw'
    this.change(town, true, true)
    this.refresh()
  }
  rebuild(replay = false) {
    this.growth.plan(this.town, this.clock, replay)
    this.activate()
  }
  private paint(p: XY) {
    this.pristineView = false
    const v = this.view,
      { cx, cy, scale } = layout(v, ...this.area.size)
    const u = (p.x - cx) / scale,
      h = (cy - p.y) / scale
    const c = Math.cos(v.yaw),
      s = Math.sin(v.yaw)
    const x = u / (Math.sign(c || 1) * Math.max(0.24, Math.abs(c)) * W)
    const y = (h - Math.sin(v.pitch) * s * x * W) / Math.cos(v.pitch)
    const erase = this.mode === 'erase'
    const mask = this.town.mask,
      before = mask.size
    const focus = erase ? hit(this.growth.blocks.values(), v, u, h) : null
    if (!erase && this.first) joinStart(mask, x, y)
    this.first = false
    const blocked = dab(mask, focus?.x ?? x, focus?.y ?? y, this.brush, erase)
    if (blocked && performance.now() - this.lastWarn > 1400) {
      this.lastWarn = performance.now()
      this.notice('これ以上広げられません。少し消すと描けます')
    }
    if (before !== mask.size) {
      this.changed = true
      if (!erase && !this.measuredStroke) {
        this.measuredStroke = true
        this.drawingAt = performance.now()
        this.wallTime = Infinity
      }
      if (this.sound) pop(erase)
    }
  }
  private stroke(act: Action, p: XY) {
    this.activate()
    if (act === 'begin') {
      this.suppress = !!this.panel
      this.panel = ''
      this.play = false
      this.origin = encode(this.town)
      this.slideSeed = this.town.seed
      this.first = true
      this.measuredStroke = false
      this.startView = { ...this.view }
      if (
        !this.suppress &&
        (this.mode === 'draw' || this.mode === 'erase') &&
        Math.abs(Math.cos(this.view.yaw)) < 0.38
      ) {
        this.rotate(
          Math.round(this.view.yaw / Math.PI) * Math.PI - this.view.yaw,
          0.23 - this.view.pitch,
        )
      }
      this.prev = p
      this.hint = false
      write('touched', '1')
      this.refresh()
    }
    if (this.suppress) return
    if (act === 'rollback') {
      this.view = this.startView
      if (this.origin !== encode(this.town)) {
        this.town = decode(this.origin)!
        this.changed = true
      }
      this.drawingAt = 0
      return
    }
    if (act === 'commit') {
      this.record(this.origin)
      this.refresh()
      return
    }
    const dx = p.x - this.prev.x,
      dy = p.y - this.prev.y
    const f = layout(this.view, ...this.area.size)
    if (this.mode === 'turn') {
      this.rotate(-dx * 0.011, dy * 0.006)
    } else if (this.mode === 'move') {
      const next = shifted(this.slideSeed, Math.round(dx / (W * f.scale)), Math.round(dy / f.scale))
      if (next !== this.town.seed) {
        this.town.seed = next
        this.changed = true
      }
      return
    } else {
      const n = Math.min(192, Math.max(1, Math.ceil(Math.hypot(dx, dy) / (f.scale * 0.28))))
      for (let i = 1; i <= n; i++)
        this.paint({ x: this.prev.x + (i * dx) / n, y: this.prev.y + (i * dy) / n })
    }
    this.prev = p
  }
  private frame(): Frame {
    const { age, style, light } = this.town
    return {
      ...this.view,
      ...layout(this.view, ...this.area.size),
      age,
      style,
      light,
      quality: this.low ? 0 : this.stats.quality,
      t: this.clock,
      time: this.hour,
    }
  }
  private draw(f: Frame) {
    const lod = f.scale < 18 || this.low ? 2 : f.scale < 27 ? 1 : 0
    if (this.lastLod !== lod || this.growthVersion !== this.growth.version) {
      this.growthVersion = this.growth.version
      this.lastLod = lod
      this.stats.parts = this.renderer.update(this.growth.blocks.values(), lod)
      this.updateDebug()
    }
    this.renderer.render(f)
    birds(air, f.width, f.height, f.t, f.time > 2.4 && f.time < 3.7)
  }
  photo() {
    const f = this.frame()
    this.draw({ ...f, quality: 3 })
    const photo = document.createElement('canvas')
    photo.width = sky.width
    photo.height = sky.height
    const c = photo.getContext('2d')!
    c.drawImage(sky, 0, 0)
    c.drawImage(air, 0, 0, photo.width, photo.height)
    this.activate()
    return photo
  }
  private loop = (now: number) => {
    this.raf = requestAnimationFrame(this.loop)
    if (this.lost || document.hidden || !this.area.size[0] || !this.area.size[1]) return
    const reduced = motion.matches
    const active =
      this.play || this.fingers.active.size || now < this.wake || !this.ready || !!this.sample
    const wait = this.low ? (active ? 32 : 119) : active ? 0 : reduced && !this.cycle ? 500 : 75
    if (wait && performance.now() - this.last < wait && !this.changed) return
    const start = performance.now()
    const dt = this.last ? Math.min(0.14, (start - this.last) / 1000) : 0
    this.last = start
    if (!reduced) this.clock += dt
    if (this.changed) {
      this.rebuild()
      this.changed = false
      if (this.drawingAt && this.wallTime === Infinity)
        this.wallTime = this.clock + (reduced ? 0 : phases[1])
    }
    this.growth.advance(reduced)
    if (this.play) this.rotate(-dt * 0.161, 0)
    if (this.cycle && !this.panel) {
      this.hour = (this.hour + dt / 16) % 4
      const time = Math.round(this.hour) % 4
      if (this.town.time !== time) {
        this.town.time = time
        this.refresh()
      }
    } else if (!this.cycle) this.hour = this.town.time
    this.draw(this.frame())
    if (this.drawingAt && this.clock >= this.wallTime) {
      this.stats.firstWall = performance.now() - this.drawingAt
      this.drawingAt = 0
    }
    if (this.pendingFont) {
      this.pendingFont = false
      requestAnimationFrame(() => {
        const link = document.createElement('link')
        link.rel = 'stylesheet'
        link.href =
          'https://fonts.googleapis.com/css2?family=LINE+Seed+JP:wght@400;700&display=swap&text=' +
          encodeURIComponent(__GLYPHS__)
        document.head.append(link)
      })
    }
    if (
      this.fingers.active.size === 1 &&
      !this.suppress &&
      !this.panel &&
      (this.mode === 'draw' || this.mode === 'erase')
    ) {
      const c = air.getContext('2d')!
      c.beginPath()
      c.arc(this.prev.x, this.prev.y, this.brush * this.frame().scale, 0, Math.PI * 2)
      c.lineWidth = 1.7
      c.strokeStyle = getComputedStyle(air).getPropertyValue('--color-bg')
      c.stroke()
    }
    const cpu = performance.now() - start,
      a = this.timing
    if (!a.since) a.since = now - dt * 1000
    a.n++
    a.sum += cpu
    if (active) a.busy++
    this.sample?.push(cpu)
    const ms = now - a.since
    if (ms < 850) return
    const fps = (1000 * a.n) / ms
    Object.assign(this.stats, { fps, interval: 1000 / fps, ms: a.sum / a.n })
    if (a.busy === a.n && !this.low) {
      this.slow = fps < 42 ? this.slow + 1 : 0
      this.fast = fps > 56 ? this.fast + 1 : 0
      if (this.slow >= 2 && this.stats.quality) {
        this.stats.quality--
        this.slow = 0
      }
      if (this.fast >= 5 && this.stats.quality < this.maxQuality) {
        this.stats.quality++
        this.fast = 0
      }
    }
    this.updateDebug()
    this.timing = { since: now, sum: 0, n: 0, busy: 0 }
  }
  private updateDebug() {
    if (!DEBUG) return
    const debug = document.querySelector('#debug')
    if (debug) debug.textContent = this.readout()
  }
  readout() {
    const { fps, ms, parts, quality } = this.stats
    return (
      Math.round(fps) +
      ' fps  ' +
      ms.toFixed(2) +
      ' ms\n' +
      parts +
      ' 部品  Q' +
      (this.low ? 0 : quality)
    )
  }
  async bench(duration = 3000) {
    this.sample = []
    const start = performance.now()
    await new Promise((resolve) => setTimeout(resolve, duration))
    const ms = performance.now() - start,
      n = this.sample.length
    const avg = this.sample.reduce((sum, v) => sum + v, 0) / n
    this.sample = null
    return {
      fps: (1000 * n) / ms,
      interval: ms / n,
      cpu: avg,
      frames: n,
      parts: this.stats.parts,
      rooms: this.growth.blocks.size,
      quality: this.frame().quality,
    }
  }
}
