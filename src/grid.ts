export const cell = (x: number, y: number) =>
  x < -16 || x >= 16 || y < -24 || y >= 24 ? -1 : (y + 24) * 32 + x + 16
export const col = (id: number) => (id % 32) - 16
export const row = (id: number) => (id >> 5) - 24
