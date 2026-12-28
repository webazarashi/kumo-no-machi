import { D, W, random, type Room, type Town } from './town'

export enum Mesh {
  Box,
  Gable,
  Stone,
  Leaf,
  Pole,
  Spire,
  Dome,
  Disc,
  Puff,
}
export enum Mat {
  Paint,
  Wood,
  Plaster,
  Tile,
  Rock,
  Soil,
  Rust,
  Glow,
  Glass,
  Leaves,
  Smoke,
  Sign,
  Fan,
  Clock,
  Fabric,
}
export enum Move {
  Still,
  Flutter,
  Walk,
  Smoke,
  Branch,
  Swing,
}
export type Point = [number, number, number]
export interface Part {
  shape: Mesh
  pos: Point
  size: Point
  color: number
  mat: Mat
  yaw: number
  roll: number
  phase: number
  move: Move
}
export interface Block {
  room: Room
  parts: Part[]
  born: number
}

const palettes = [
  {
    walls: [0xffedbd, 0xffdf9a, 0xf9edcf, 0xe89661, 0xfdedce, 0x91c3bd, 0xd49a6b],
    tiles: [0x285d70, 0x287481, 0x375975, 0xc65032, 0x317980, 0x465777],
    wood: 0x723f2e,
    trim: 0x583539,
    accent: 0xe93823,
    glass: 0x214357,
  },
  {
    walls: [0xfff5dc, 0xfffcf0, 0xffedc9, 0xefe3ca, 0xf5be7d, 0xffffff],
    tiles: [0xdc5b34, 0xf18348, 0xc15032, 0x2670b9],
    wood: 0x28639a,
    trim: 0x214574,
    accent: 0x198ccc,
    glass: 0x123358,
  },
  {
    walls: [0xef9956, 0xf7c076, 0xffd482, 0xcd693e, 0xffdb94],
    tiles: [0x168e91, 0x2cb5af, 0x197386, 0xdf6238],
    wood: 0x733e37,
    trim: 0x643742,
    accent: 0xcd3546,
    glass: 0x422c3c,
  },
]
const { Box, Gable, Stone, Leaf, Pole, Spire, Dome, Disc, Puff } = Mesh
const {
  Paint,
  Wood,
  Plaster,
  Tile,
  Rock,
  Soil,
  Rust,
  Glow,
  Glass,
  Leaves,
  Smoke,
  Sign,
  Fan,
  Clock,
  Fabric,
} = Mat
const PI = Math.PI,
  H = W / 2,
  B = D / 2
const gold = 0xffba42,
  white = 0xfff2cc,
  dark = 0x362c38,
  red = 0xff4226
const flora = [0x508e41, 0x86b335, 0x3b8349, 0xacc83d, 0x257156]

export function build(t: Town, r: Room) {
  const parts: Part[] = []
  const { x, y, z } = r
  let rand = random(r.seed)
  const plants = random(r.seed ^ 10621)
  const pick = (a: number[]) => a[Math.floor(rand() * a.length)]
  const { walls, tiles, wood, trim, accent, glass } = palettes[t.place]
  const japan = t.place === 0,
    port = t.place === 1,
    sand = t.place === 2
  const wall = pick(walls),
    roof = pick(tiles),
    foliage = pick(flora)
  const finish = sand ? Soil : Plaster
  let phase = 0,
    angle = 0
  function put(
    shape: Mesh,
    u: number,
    v: number,
    w: number,
    sx: number,
    sy: number,
    sz: number,
    color: number,
    mat = Paint,
    roll = 0,
    move = Move.Still,
  ) {
    const c = Math.round(Math.cos(angle)),
      s = Math.round(Math.sin(angle))
    parts.push({
      shape,
      pos: [x * W + c * u + s * w, y + v, z * D + c * w - s * u],
      size: [sx, sy, sz],
      color,
      mat,
      yaw: angle,
      roll,
      phase,
      move,
    })
  }
  function box(
    u: number,
    v: number,
    w: number,
    sx: number,
    sy: number,
    sz: number,
    color: number,
    mat = Paint,
    roll = 0,
    move = Move.Still,
  ) {
    put(Box, u, v, w, sx, sy, sz, color, mat, roll, move)
  }
  function beam(
    a: number,
    b: number,
    c: number,
    d: number,
    w: number,
    l: number,
    color: number,
    mat = Wood,
  ) {
    box(
      (a + c) * 0.5,
      (b + d) * 0.5,
      w,
      Math.hypot(c - a, d - b) + 0.016,
      l,
      l,
      color,
      mat,
      Math.atan2(d - b, c - a),
    )
  }
  function post(u: number, b: number, h: number, w: number, l = 0.04, c = wood) {
    box(u, b + h * 0.5, w, l, h, l, c, Wood)
  }
  function plant(u: number, b: number, w: number, h: number, tree = false) {
    const geometry = rand
    rand = plants
    if (!tree) {
      put(Pole, u, b + 0.058, w, 0.161, 0.123, 0.161, pick([0xd35c34, trim, white]), Soil)
      post(u, b + 0.11, h * 0.54, w, 0.037, foliage)
    }
    if (tree) {
      post(u, b, h * 0.75, w, 0.074, wood)
      beam(u, b + h * 0.36, u - 0.18 * h, b + 0.68 * h, w, 0.045, wood)
    }
    for (let i = 0; i < (tree ? 8 : 3); i++) {
      const a = i * 2.4
      const size = (0.35 + rand() * 0.25) * h
      const tint = i === 0 ? foliage : pick(flora)
      put(
        Leaf,
        u + Math.cos(a) * 0.26 * h,
        b + (tree ? 0.69 : 0.72) * h + i * 0.035 * h,
        w + Math.sin(a) * 0.195 * h,
        size,
        size * (tree ? (port ? 1.9 : 0.72) : 1.15),
        size * 0.86,
        tint,
        Leaves,
        0,
        Move.Branch,
      )
    }
    rand = geometry
  }
  function rail(a: number, b: number, v: number, w: number, color: number, height = 0.23) {
    const count = Math.ceil((b - a) * 4.5)
    box((a + b) / 2, v + height, w, b - a + 0.05, 0.049, 0.052, color, Wood)
    for (let i = 0; i <= count; i++) post(a + ((b - a) * i) / count, v, height, w, 0.032, color)
  }
  function person(u: number, b: number, w: number) {
    const saved = phase
    phase = 5
    const walk = (h: number, sz: number, col: number, m = Box) =>
      put(m, u, b + h, w, sz * 0.78, sz, sz * 0.74, col, Paint, 0, Move.Walk)
    walk(0.045, 0.09, dark)
    walk(0.14, 0.14, pick([white, accent, 0x228aa0, gold]))
    walk(0.245, 0.095, 0xffb481, Leaf)
    walk(0.287, 0.09, dark, Leaf)
    phase = saved
  }
  function lantern(u: number, v: number, w: number) {
    post(u, v - 0.135, 0.15, w, 0.017, trim)
    box(u, v - 0.11, w, 0.084, 0.04, 0.08, dark)
    box(u, v - 0.33, w, 0.08, 0.046, 0.08, dark)
    const p = phase
    phase = 4
    put(Leaf, u, v - 0.22, w, 0.17, 0.227, 0.17, japan ? red : gold, Glow, 0, Move.Swing)
    phase = p
  }
  function base() {
    box(0, -0.45, 0, W, 0.105, D, trim, Wood)
    if (!r.bottom) return
    if (!z) {
      const length = Math.min(r.clearance * 0.47, 0.68 + rand() * 1.3)
      put(Stone, 0, -0.48 - length * 0.5, 0, 1.29, length, 1.29, 0x756054, Rock)
      for (let i = 0; i < 8; i++) {
        const a = (i * PI) / 4
        const h = length * (0.25 + rand() * 0.59)
        const u = Math.cos(a) * 0.445,
          w = Math.sin(a) * 0.445
        put(
          Stone,
          u,
          -0.47 - h * 0.5,
          w,
          0.47,
          h,
          0.48,
          pick([0xb08462, 0x8e7261, 0x665055, 0xad9270]),
          Rock,
        )
        if (plants() < t.green * 0.09) {
          put(Leaf, u, -0.535, w, 0.444, 0.27, 0.46, foliage, Leaves)
          for (let k = 0; k < 3; k++) {
            const l = Math.min(length, 0.13 + plants() * 0.59)
            box(
              u * 1.34 + k * 0.04,
              -0.52 - l / 2,
              w * 1.33,
              0.036,
              l,
              0.042,
              flora[Math.floor(plants() * flora.length)],
              Leaves,
            )
          }
        }
      }
    } else {
      for (const u of [-0.49, 0.49]) {
        const flip = Math.sign(z)
        box(u, -0.58, -flip * 0.46, 0.112, 0.257, 0.28, wood, Wood)
        angle = PI / 2
        beam(-0.56 * flip, -0.49, 0.63 * flip, -0.975, u, 0.091, wood)
        angle = 0
      }
      const out = 0.47 * Math.sign(z)
      box(0, -0.548, out, 1.22, 0.118, 0.126, wood, Wood)
      if (japan && r.clearance >= 2 && r.seed % 3 !== 0) {
        phase = 3
        for (let i = -2; i <= 2; i++) {
          const h = -0.743 + 0.034 * i * i
          const x = i * 0.225
          box(x, h, out, 0.248, 0.022, 0.023, dark, Wood, i * 0.28)
          if (i % 2 === 0) lantern(x, h, out)
        }
      }
    }
  }
  function bridge() {
    const color = japan ? 0xe93823 : wood
    for (let i = -5; i <= 5; i++) {
      const h = 0.095 - 0.19 * (i / 5) ** 2
      box((i * W) / 11, -0.39 + h, 0, W / 11 + 0.007, 0.12, 0.63, color, Wood, -i * 0.055)
      for (const side of [-0.29, 0.29]) {
        post((i * W) / 11, -0.34 + h, 0.237, side, 0.033, color)
        box((i * W) / 11, -0.1 + h, side, 0.139, 0.048, 0.046, color, Wood, -i * 0.055)
      }
    }
    phase = 3
    person(0, -0.25, 0)
  }

  function face(side: number, leftFree: boolean, rightFree: boolean) {
    rand = random(r.seed + side * 753 + 41)
    angle = (side * PI) / 2
    const w = side % 2 === 0 ? B : H,
      half = side % 2 === 0 ? H : B
    const kind = Math.floor(rand() * 7)
    const gap = side === 1 ? r.recess & 6 : side === 3 ? r.recess & 9 : 0
    const access = (side === 1 && r.landing & 2) || (side === 3 && r.landing & 1)
    if (access || gap) {
      phase = 2
      box(0, 0.052, w, 0.642, 0.477, 0.035, wood, Wood)
      box(0, 0.054, w + 0.021, 0.546, 0.39, 0.027, glass, Glass)
      for (const i of [-1, 0, 1]) post(i * 0.138, -0.146, 0.4, w + 0.047, 0.03, port ? white : trim)
      return
    }
    const ledge = 0.237
    const ext = w + ledge
    const balcony = kind !== 4 && kind !== 5 && (!sand || kind < 3)
    const color = japan && rand() > 0.64 ? 0xc93c24 : wood
    const shutter = port ? pick([wood, 0x10a4b0, 0x56a674]) : trim
    phase = 2
    for (const j of [-1, 1]) post(j * (half - 0.052), -0.403, 0.83, w, 0.065, sand ? wall : wood)
    box(0, 0.36, w, half * 2, 0.08, 0.092, sand ? white : wood, Wood)
    if (sand || port) box(0, -0.345, w, half * 2, 0.074, 0.081, port ? 0xe5c8ad : wood, Rock)
    const shop = japan && kind < 2
    const panes = shop ? 3 : 2
    for (let j = 0; j < panes; j++) {
      const u = shop ? (j - 1) * 0.334 : (j - 0.5) * 0.51
      const a = shop ? 0.305 : sand ? 0.24 : 0.345
      const door = balcony && j === 0,
        bottom = door ? -0.392 : -0.172
      const high = sand || port ? 0.144 : 0.222
      const l = high - bottom
      box(u, bottom + l / 2, w + 0.011, a + 0.075, l + 0.077, 0.051, shutter, Wood)
      if (!japan) {
        put(Disc, u, high, w + 0.015, a + 0.077, a + 0.077, 0.048, shutter)
        put(Disc, u, high, w + 0.04, a, a, 0.03, glass, Glass)
      }
      const lit = rand() < 0.56
      phase = lit ? 4 : 3
      box(u, bottom + l / 2, w + 0.044, a, l, 0.025, lit ? 0xffc04d : glass, lit ? Glow : Glass)
      phase = 3
      if (!sand) {
        post(u, bottom, l, w + 0.065, 0.024, port ? white : trim)
        box(u, high - 0.135, w + 0.064, a, 0.026, 0.023, port ? white : trim)
      }
      box(u, bottom - 0.014, w + 0.057, a + 0.095, 0.047, 0.118, japan ? wood : white, Wood)
      if (port)
        for (const j of [-1, 1])
          box(u + j * (a / 2 + 0.081), bottom + l / 2, w + 0.047, 0.091, l, 0.052, shutter, Wood)
    }
    if (balcony) {
      box(0, -0.406, w + 0.131, half * 1.89, 0.083, 0.336, port ? white : wood, Wood)
      rail(-half + 0.067, half - 0.067, -0.37, ext + 0.05, color, shop ? 0.153 : 0.224)
      for (const j of [-1, 1])
        box(j * (half - 0.069), shop ? -0.22 : -0.15, w + 0.165, 0.047, 0.042, 0.247, color, Wood)
      if (plants() < t.green * 0.109) plant(0.393, -0.36, w + 0.161, 0.23 + plants() * 0.12)
      if (kind === 6 && japan && t.green > 2) {
        box(-0.125, -0.309, w + 0.157, 0.75, 0.124, 0.17, trim, Wood)
        for (let j = 0; j < 4; j++)
          put(
            Leaf,
            -0.39 + j * 0.18,
            -0.19,
            w + 0.167,
            0.251,
            0.224,
            0.215,
            flora[Math.floor(plants() * flora.length)],
            Leaves,
          )
      }
      if (kind === 2 && !port) person(-0.09, -0.363, w + 0.136)
    }
    if (kind === 4 && japan) {
      box(0.31, -0.269, w + 0.084, 0.33, 0.218, 0.179, 0xe1dcca, Rust)
      put(Disc, 0.267, -0.264, w + 0.181, 0.173, 0.173, 0.025, 0x575963, Fan)
      beam(0.462, -0.28, 0.462, 0.363, w + 0.094, 0.036, 0xbf9677, Rust)
    }
    if (shop || (port && kind === 2)) {
      const fabric = pick([accent, 0x1f7b78, 0xe28835, 0x314776])
      for (let i = -4; i <= 4; i++) {
        const c = kind === 1 ? fabric : i % 2 === 0 ? accent : white
        box(i * 0.123, 0.247, w + 0.19, 0.125, 0.092, 0.358, c, Fabric)
        box(i * 0.123, 0.182, w + 0.35, 0.124, 0.104, 0.04, c, Fabric, 0, Move.Flutter)
      }
      lantern(-0.44, 0.163, w + 0.279)
    } else if (kind === 3 || kind === 5) {
      for (const u of [-0.474, 0.474]) box(u, 0.314, w + 0.119, 0.041, 0.044, 0.252, wood)
      box(0, 0.309, w + 0.214, 0.956, 0.019, 0.018, dark)
      for (let j = 0; j < 4; j++) {
        const c = pick([white, 0xf57a4d, 0x82cdd3, white, 0xfabc58])
        box(j * 0.214 - 0.314, 0.168, w + 0.215, 0.177, 0.282, 0.024, c, Fabric, 0, Move.Flutter)
      }
    } else if (japan) {
      box(0, 0.338, w + 0.103, half * 1.96, 0.063, 0.236, roof, Tile)
      box(0, 0.308, w + 0.213, half * 1.96, 0.039, 0.048, trim)
      if (kind === 6) lantern(0.41, 0.32, w + 0.158)
    }
    if (japan && (kind === 1 || (kind === 0 && rightFree))) {
      const dir = leftFree ? -1 : 1
      box(dir * 0.503, 0.36, w + 0.24, 0.05, 0.043, 0.47, trim)
      box(dir * 0.503, 0.055, w + 0.424, 0.19, 0.59, 0.093, dark)
      box(dir * 0.503, 0.055, w + 0.478, 0.158, 0.548, 0.028, rand() > 0.45 ? accent : 0x146879, Sign)
    }
  }

  function roofGarden() {
    box(0, 0.454, 0, W, 0.087, D, port ? white : wood, Wood)
    phase = 3
    if (r.front && !r.stairs) rail(-0.563, 0.563, 0.49, 0.573, wood)
    if (r.back) rail(-0.563, 0.563, 0.49, -0.573, wood)
    const dir = r.front ? 1 : -1
    if (!r.stairs && plants() < t.green * 0.166)
      plant(0.142, 0.49, dir * 0.12, 0.61 + plants() * (r.headroom === 3 ? 0.26 : 0.48), true)
    if (!r.stairs && rand() < 0.58) person(-0.237, 0.5, dir * 0.385)
    if (!r.stairs && plants() < t.green * 0.1) plant(-0.4, 0.49, -dir * 0.204, 0.29)
    if (r.stairs) {
      const s = r.stairs
      const n = 11
      for (let i = 0; i < n; i++) {
        const u = ((i + 0.5) / n - 0.5) * 1.2 * s
        const l = (i + 1) / n
        box(u, 0.437 + l, 0.297, 0.113, 0.12, 0.43, port ? white : wood, port ? Rock : Wood)
        box(u, 0.502 + l, 0.297, 0.128, 0.038, 0.454, port ? 0xc49376 : gold)
        if (i % 2 === 0) post(u, 0.51 + l, 0.23, 0.5, 0.034, trim)
      }
      for (const w of [0.126, 0.46]) beam(-0.58 * s, 0.485, 0.593 * s, 1.421, w, 0.082, trim)
      beam(-0.58 * s, 0.758, 0.593 * s, 1.73, 0.501, 0.053, trim)
    }
  }
  function roofTop() {
    const front = r.front ? 0.11 : -0.016,
      back = r.back ? 0.11 : -0.016
    const length = D + front + back,
      mid = (front - back) / 2
    const width = W + (r.left ? 0.105 : -0.026) + (r.right ? 0.105 : -0.026)
    const shift = ((r.right ? 0.105 : -0.026) - (r.left ? 0.105 : -0.026)) / 2
    const tower = r.headroom === 5 && r.left && r.right && z === 0 && !(r.aboveLeft || r.aboveRight)
    const flag = (h: number) => {
      post(0.01, h, 0.733, 0, 0.034, trim)
      put(Leaf, 0.01, h + 0.753, 0, 0.078, 0.092, 0.078, gold)
      box(0.211, h + 0.584, 0, 0.42, 0.215, 0.023, accent, Fabric, 0, Move.Flutter)
      box(0.211, h + 0.583, 0.015, 0.42, 0.045, 0.016, white, Fabric, 0, Move.Flutter)
    }
    if (japan && !tower && r.seed % 5 === 2 && r.front) {
      box(0, 0.444, 0, W, 0.097, D, wood, Wood)
      put(Spire, 0, 0.731, 0, width, 0.537, length, roof, Tile)
      box(0, 0.99, 0, 0.341, 0.109, 0.223, trim, Wood)
      post(0, 1.03, 0.465, 0, 0.028, gold)
      put(Leaf, 0, 1.29, 0, 0.152, 0.187, 0.152, gold)
      return
    }
    if (sand) {
      box(0, 0.464, 0, W, 0.125, D, wall, Soil)
      for (const i of [-1, 1]) {
        box(0, 0.56, 0.556 * i, W, 0.152, 0.11, wall, Soil)
        box(0.574 * i, 0.56, 0, 0.105, 0.152, 1.08, wall, Soil)
      }
      if (rand() < 0.65 || tower) {
        put(Pole, 0, 0.6, 0, 0.91, 0.277, 0.91, white, Soil)
        put(Dome, 0, 0.727, 0, 0.963, 0.571, 0.963, roof, Tile)
        post(0, 1.24, 0.26, 0, 0.033, gold)
        put(Leaf, 0, 1.435, 0, 0.127, 0.148, 0.127, gold)
      } else if (t.green > 2) plant(0, 0.513, 0, 0.76, true)
      return
    }
    if (tower) {
      box(0, 0.487, 0, W, 0.122, D, wood, Wood)
      box(0, 0.918, 0, 1.012, 0.902, 0.98, wall, finish)
      for (let i = 0; i < 4; i++) {
        angle = (i * PI) / 2
        for (const u of [-0.43, 0.43]) post(u, 0.525, 0.814, 0.49, 0.064, wood)
        box(0, 1.241, 0.49, 0.916, 0.092, 0.082, wood)
        put(Disc, 0, 0.906, 0.513, 0.638, 0.638, 0.074, trim)
        put(Disc, 0, 0.906, 0.556, 0.539, 0.539, 0.031, white, Clock)
      }
      angle = 0
      box(0, 1.341, 0, 1.237, 0.142, 1.23, wood, Wood)
      put(Spire, 0, 1.846, 0, 1.452, 0.932, 1.432, roof, Tile)
      flag(2.237)
      return
    }
    const rise = (port ? 0.31 : 0.364) + rand() * 0.182
    const slope = Math.atan2(rise, width / 2)
    put(Gable, shift, 0.416 + rise / 2, 0, width - 0.08, rise, D, wall, finish)
    box(0, 0.41, 0, W, 0.061, D, trim)
    for (const i of [-1, 1]) {
      const u = shift + (i * width) / 4
      box(
        u,
        0.45 + rise / 2,
        mid,
        Math.hypot(width / 2, rise) + 0.051,
        0.099,
        length,
        roof,
        Tile,
        -slope * i,
      )
      box(shift + (i * width) / 2, 0.406, mid, 0.076, 0.089, length, trim, Wood)
      for (const j of [-1, 1]) {
        box(
          u,
          0.436 + rise / 2,
          mid + j * (length / 2 - 0.012),
          Math.hypot(width / 2, rise) + 0.07,
          0.054,
          0.072,
          japan ? 0xffda8e : white,
          Wood,
          -slope * i,
        )
      }
      if (japan) post(0, 0.421, rise, B * i, 0.063, wood)
    }
    box(shift, 0.489 + rise, mid, 0.121, 0.107, length + 0.061, roof, Tile)
    if (japan) {
      for (const j of [-1, 1]) {
        const a = mid + j * (length / 2 - 0.04)
        box(shift, 0.559 + rise, a, 0.088, 0.091, 0.132, roof, Tile)
        box(shift, 0.559 + rise, a + j * 0.07, 0.045, 0.055, 0.044, gold)
      }
    }
    if (rand() > 0.64 && r.headroom >= 4) {
      const u = 0.28
      box(u, 0.663 + rise * 0.56, -0.18, 0.19, 0.61, 0.196, port ? 0xfbe6b8 : 0xa85039, Rock)
      box(u, 0.961 + rise * 0.56, -0.18, 0.246, 0.069, 0.249, trim, Rock)
      phase = 5
      for (let i = 0; i < 5; i++)
        put(
          Puff,
          u,
          1.0 + rise * 0.56 + i * 0.119,
          -0.18,
          0.156,
          0.182,
          0.145,
          white,
          Smoke,
          0,
          Move.Smoke,
        )
    } else if (rand() < 0.14 && z === 0) flag(0.506 + rise)
  }

  if (r.bridge) {
    bridge()
    return parts
  }
  base()
  phase = 1
  box(0, 0.003, 0, W - 0.006, 0.832, D - 0.006, wall, finish)
  phase = 2
  if (!r.top) box(0, 0.453, 0, W, 0.094, D, wood, Wood)
  else if (r.headroom < 3) box(0, 0.466, 0, W, 0.109, D, roof, Tile)
  else if (r.stairs || r.terrace || (z !== 0 && rand() < 0.35) || (rand() < 0.14 && !r.left && !r.right))
    roofGarden()
  else roofTop()
  if (r.front) face(0, r.left, r.right)
  if (r.right) face(1, r.front, r.back)
  if (r.back) face(2, r.right, r.left)
  if (r.left) face(3, r.back, r.front)
  return parts
}
