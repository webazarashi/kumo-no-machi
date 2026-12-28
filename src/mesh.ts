import { Mesh, type Point } from './model'

export function vertices(kind: Mesh) {
  const data: number[] = []
  function tri(a: Point, b: Point, c: Point) {
    const [i, j, k] = b.map((x, n) => x - a[n]),
      [u, v, w] = c.map((x, n) => x - a[n])
    const x = j * w - k * v,
      y = k * u - i * w,
      z = i * v - j * u
    const len = Math.hypot(x, y, z)
    if (len < 1e-7) return
    for (const p of [a, b, c]) data.push(...p, x / len, y / len, z / len)
  }
  function ring(n: number, y: number, r: number, offset = 0, rough = 0) {
    const result: Point[] = []
    for (let i = 0; i < n; i++) {
      const a = (2 * Math.PI * (i + offset)) / n,
        rad = r * (1 + rough * Math.sin(i * 243 + y * 59))
      result.push([Math.sin(a) * rad, y, Math.cos(a) * rad])
    }
    return result
  }
  function connect(...rings: Point[][]) {
    for (let j = 1; j < rings.length; j++) {
      const a = rings[j - 1],
        b = rings[j]
      for (let i = 0; i < a.length; i++) {
        const k = (i + 1) % a.length
        tri(a[i], a[k], b[i])
        tri(a[k], b[k], b[i])
      }
    }
  }
  function prism(points: number[][]) {
    const face = (s: number) => points.map(([x, y]): Point => [x, y, s])
    const front = face(0.5),
      back = face(-0.5)
    for (let i = 2; i < front.length; i++) {
      tri(front[0], front[i - 1], front[i])
      tri(back[0], back[i], back[i - 1])
    }
    connect(back, front)
  }
  switch (kind) {
    case Mesh.Box:
      prism([
        [-0.5, -0.5],
        [0.5, -0.5],
        [0.5, 0.5],
        [-0.5, 0.5],
      ])
      break
    case Mesh.Gable:
      prism([
        [-0.5, -0.5],
        [0.5, -0.5],
        [0, 0.5],
      ])
      break
    case Mesh.Disc:
      prism(
        Array.from({ length: 14 }, (_, i) => [
          Math.sin((i * Math.PI) / 7) * 0.5,
          -Math.cos((i * Math.PI) / 7) * 0.5,
        ]),
      )
      break
    case Mesh.Pole:
      connect(ring(8, -0.5, 0), ring(8, -0.5, 0.5), ring(8, 0.5, 0.5), ring(8, 0.5, 0))
      break
    case Mesh.Spire:
      connect(
        ring(4, -0.5, 0),
        ring(4, -0.5, Math.SQRT1_2, 0.5),
        ring(4, 0.5, 0.08, 0.5),
        ring(4, 0.5, 0),
      )
      break
    case Mesh.Stone:
      connect(
        ring(7, -0.5, 0),
        ring(7, -0.247, 0.211, 0.21, 0.32),
        ring(7, 0.201, 0.436, 0, 0.17),
        ring(7, 0.5, 0.52, 0.07, 0.14),
        ring(7, 0.5, 0),
      )
      break
    case Mesh.Dome:
      connect(
        ring(12, 0, 0),
        ...Array.from({ length: 6 }, (_, i) =>
          ring(12, Math.sin((i * Math.PI) / 10), 0.5 * Math.cos((i * Math.PI) / 10)),
        ),
      )
      break
    default:
      connect(
        ring(6, -0.5, 0),
        ring(6, -0.23, 0.444, 0.5),
        ring(6, 0.16, 0.49, 0, 0.075),
        ring(6, 0.5, 0),
      )
  }
  return new Float32Array(data)
}
