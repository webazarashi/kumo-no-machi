import { vertices } from './mesh'
import { phases } from './growth'
import { Mesh } from './model'
import { detail, structure, visible } from './detail'
import type { Frame, Renderer } from './view'
import { depthOnly, solid, sky, paper, material, screen } from './shaders'

const { sin, cos } = Math
function camera(yaw: number, pitch: number) {
  return [
    cos(yaw),
    sin(pitch) * sin(yaw),
    -cos(pitch) * sin(yaw),
    0,
    cos(pitch),
    sin(pitch),
    sin(yaw),
    -sin(pitch) * cos(yaw),
    cos(yaw) * cos(pitch),
  ]
}
export function webgl(canvas: HTMLCanvasElement): Renderer {
  const gl = canvas.getContext('webgl2', {
    antialias: false,
    depth: false,
    alpha: false,
    powerPreference: 'low-power',
  })
  if (!gl) throw Error('WebGL 2 が必要です')
  const g = gl
  const clean: (() => void)[] = []
  function program(v: string, f: string) {
    const id = g.createProgram()!
    for (const [src, type] of [
      [v, g.VERTEX_SHADER],
      [f, g.FRAGMENT_SHADER],
    ] as const) {
      const s = g.createShader(type)!
      g.shaderSource(s, src)
      g.compileShader(s)
      if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw Error(g.getShaderInfoLog(s)!)
      g.attachShader(id, s)
      g.deleteShader(s)
    }
    g.linkProgram(id)
    if (!g.getProgramParameter(id, g.LINK_STATUS)) throw Error(g.getProgramInfoLog(id)!)
    clean.push(() => g.deleteProgram(id))
    const locations = new Map<string, WebGLUniformLocation | null>()
    return () => {
      g.useProgram(id)
      return (name: string) => {
        if (!locations.has(name)) locations.set(name, g.getUniformLocation(id, name))
        return locations.get(name)!
      }
    }
  }
  function buffer() {
    const b = g.createBuffer()!
    g.bindBuffer(g.ARRAY_BUFFER, b)
    clean.push(() => g.deleteBuffer(b))
    return b
  }
  function texture(unit: number, depth = false, shadow = false) {
    const id = g.createTexture()
    const bind = () => {
      g.activeTexture(g.TEXTURE0 + unit)
      g.bindTexture(g.TEXTURE_2D, id)
    }
    bind()
    clean.push(() => g.deleteTexture(id))
    for (const p of [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER])
      g.texParameteri(g.TEXTURE_2D, p, depth && !shadow ? g.NEAREST : g.LINEAR)
    for (const p of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T])
      g.texParameteri(g.TEXTURE_2D, p, g.CLAMP_TO_EDGE)
    if (shadow) g.texParameteri(g.TEXTURE_2D, g.TEXTURE_COMPARE_MODE, g.COMPARE_REF_TO_TEXTURE)
    g.framebufferTexture2D(
      g.FRAMEBUFFER,
      depth ? g.DEPTH_ATTACHMENT : g.COLOR_ATTACHMENT0,
      g.TEXTURE_2D,
      id,
      0,
    )
    return (w: number, h: number) => {
      bind()
      g.texImage2D(
        g.TEXTURE_2D,
        0,
        depth ? g.DEPTH_COMPONENT24 : g.RGBA8,
        w,
        h,
        0,
        depth ? g.DEPTH_COMPONENT : g.RGBA,
        depth ? g.UNSIGNED_INT : g.UNSIGNED_BYTE,
        null,
      )
    }
  }
  function target() {
    const id = g.createFramebuffer()
    g.bindFramebuffer(g.FRAMEBUFFER, id)
    clean.push(() => g.deleteFramebuffer(id))
    return id
  }
  const shade = program(solid, depthOnly),
    city = program(solid, material)
  const clouds = program(screen, sky),
    finish = program(screen, paper)
  const lightMap = target(),
    resizeShadow = texture(0, true, true)
  g.drawBuffers([g.NONE])
  g.readBuffer(g.NONE)
  const skyMap = target(),
    resizeSky = texture(1)
  const scene = target(),
    resizeColor = texture(2),
    resizeDepth = texture(3, true)
  const groups = Array.from({ length: Mesh.Puff + 1 }, (_, i) => {
    const vao = g.createVertexArray()
    clean.push(() => g.deleteVertexArray(vao))
    g.bindVertexArray(vao)
    const data = vertices(i)
    buffer()
    g.bufferData(g.ARRAY_BUFFER, data, g.STATIC_DRAW)
    for (let j = 0; j < 2; j++) {
      g.enableVertexAttribArray(j)
      g.vertexAttribPointer(j, 3, g.FLOAT, false, 24, 12 * j)
    }
    const instances = buffer()
    for (let j = 0; j < 4; j++) {
      g.enableVertexAttribArray(j + 2)
      g.vertexAttribPointer(j + 2, 4, g.FLOAT, false, 64, j * 16)
      g.vertexAttribDivisor(j + 2, 1)
    }
    return { vao, instances, n: data.length / 6, count: 0, array: new Float32Array(1024) }
  })
  g.bindVertexArray(null)
  let dirty = true,
    skyHour = -1,
    shadowSize = 0,
    width = 0,
    height = 0
  const sun = camera(0.83, 0.924)
  function draw(f: Frame, shadow: boolean) {
    const u = (shadow ? shade : city)()
    g.uniform1i(u('shadow'), +shadow)
    g.uniform1f(u('tick'), f.t)
    g.uniformMatrix3fv(u('sun'), false, sun)
    if (!shadow) {
      g.uniformMatrix3fv(u('camera'), false, camera(f.yaw, f.pitch))
      g.uniform4f(
        u('frame'),
        (2 * f.scale) / f.width,
        (2 * f.scale) / f.height,
        (2 * f.cx) / f.width - 1,
        1 - (2 * f.cy) / f.height,
      )
      g.uniform3f(u('lightDir'), sun[2], sun[5], sun[8])
      g.uniform1i(u('shade'), 0)
      g.uniform1f(u('scale'), f.scale)
      g.uniform1f(u('style'), f.style)
      g.uniform1f(u('age'), f.age / 10)
      g.uniform1f(u('light'), f.light / 10)
      g.uniform1f(u('hour'), f.time)
    }
    for (const a of groups)
      if (a.count) {
        if (a === groups[Mesh.Puff]) {
          if (shadow) continue
          g.enable(g.BLEND)
          g.blendFuncSeparate(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA, g.ONE, g.ONE_MINUS_SRC_ALPHA)
          g.depthMask(false)
        }
        g.bindVertexArray(a.vao)
        g.drawArraysInstanced(g.TRIANGLES, 0, a.n, a.count)
      }
    g.bindVertexArray(null)
    g.depthMask(true)
    g.disable(g.BLEND)
  }
  return {
    update(blocks, level) {
      const { list, lod, compact } = detail(blocks, level)
      groups.forEach((a) => (a.count = 0))
      let count = 0
      for (const b of list)
        for (const p of b.parts) {
          if (!visible(p, lod) || (compact && !structure(p))) continue
          const a = groups[p.shape],
            o = a.count * 16
          if (o === a.array.length) {
            const ar = new Float32Array(2 * o)
            ar.set(a.array)
            a.array = ar
          }
          const ar = a.array
          ar.set(p.pos, o)
          ar[o + 3] = b.born + phases[p.phase]
          ar.set(p.size, o + 4)
          ar[o + 7] = p.mat
          ar[o + 8] = (p.color >> 16) / 255
          ar[o + 9] = ((p.color >> 8) & 255) / 255
          ar[o + 10] = (p.color & 255) / 255
          ar[o + 11] = p.move
          ar[o + 12] = p.yaw
          ar[o + 13] = p.roll
          ar[o + 14] = p.phase
          ar[o + 15] = b.room.y
          a.count++
          count++
        }
      for (const a of groups)
        if (a.count) {
          g.bindBuffer(g.ARRAY_BUFFER, a.instances)
          g.bufferData(g.ARRAY_BUFFER, a.array, g.DYNAMIC_DRAW, 0, a.count * 16)
        }
      dirty = true
      return count
    },
    render(f) {
      const ratio = [1, 1.45, 2, 2.65][f.quality]
      const w = Math.round(f.width * ratio),
        h = Math.round(f.height * ratio)
      if (w !== width || h !== height) {
        width = canvas.width = w
        height = canvas.height = h
        resizeColor(w, h)
        resizeDepth(w, h)
        resizeSky(f.width, f.height)
        skyHour = -1
      }
      const step = Math.round(f.time * 24) / 24
      if (step !== skyHour) {
        skyHour = step
        g.bindFramebuffer(g.FRAMEBUFFER, skyMap)
        g.viewport(0, 0, f.width, f.height)
        const u = clouds()
        g.uniform1f(u('hour'), step)
        g.uniform1f(u('aspect'), f.width / f.height)
        g.drawArrays(g.TRIANGLES, 0, 3)
      }
      g.enable(g.DEPTH_TEST)
      g.enable(g.CULL_FACE)
      const s = f.quality > 1 ? 1536 : 768
      if (s !== shadowSize || dirty) {
        if (s !== shadowSize) resizeShadow(s, s)
        shadowSize = s
        dirty = false
        g.bindFramebuffer(g.FRAMEBUFFER, lightMap)
        g.viewport(0, 0, s, s)
        g.clear(g.DEPTH_BUFFER_BIT)
        draw(f, true)
      }
      g.bindFramebuffer(g.FRAMEBUFFER, scene)
      g.viewport(0, 0, w, h)
      g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT)
      draw(f, false)
      g.disable(g.DEPTH_TEST)
      g.disable(g.CULL_FACE)
      g.bindFramebuffer(g.FRAMEBUFFER, null)
      const u = finish()
      g.uniform1i(u('air'), 1)
      g.uniform1i(u('paint'), 2)
      g.uniform1i(u('zbuf'), 3)
      g.uniform2f(u('pixel'), 1 / w, 1 / h)
      g.uniform1f(u('tick'), f.t)
      g.uniform1f(u('style'), f.style)
      g.uniform1f(u('hour'), f.time)
      g.drawArrays(g.TRIANGLES, 0, 3)
    },
    dispose() {
      clean.forEach((fn) => fn())
    },
  }
}
