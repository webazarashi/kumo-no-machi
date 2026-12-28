export function birds(canvas: HTMLCanvasElement, w: number, h: number, t: number, night: boolean) {
  const c = canvas.getContext('2d')!
  if (canvas.width !== w * 2 || canvas.height !== h * 2) {
    canvas.width = w * 2
    canvas.height = h * 2
    c.scale(2, 2)
  }
  c.clearRect(0, 0, w, h)
  for (let group = 0; group < 2; group++) {
    for (let i = 0; i < 5; i++) {
      const x = ((t * (group ? 12 : 8) + w * (group ? 0.16 : 0.99) + i * 19) % (w + 180)) - 90
      const y =
        h * (group ? 0.21 : 0.664) + Math.sin(i * 4.52) * 11 + 9 * Math.sin(x * 0.024 + t * 0.53) - i * 2
      const flap = Math.sin(5 * t + i * 2.2) * 2
      const size = (group ? 0.95 : 0.65) + 0.14 * Math.sin(i * 11)
      c.save()
      c.translate(x, y)
      c.rotate(0.2 * Math.sin(t + i))
      c.scale(size, size)
      c.beginPath()
      c.moveTo(-7, flap - 2)
      c.quadraticCurveTo(-2, -2, 0, 0)
      c.quadraticCurveTo(3, -4, 7, flap - 3)
      c.quadraticCurveTo(3, -2, 0, 2)
      c.closePath()
      c.strokeStyle = night ? '#bbcbd9' : '#416074'
      c.lineWidth = 0.66
      c.stroke()
      c.fillStyle = '#fff7e4'
      c.fill()
      c.restore()
    }
  }
}
