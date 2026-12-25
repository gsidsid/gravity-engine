// Nested latitude rings retain the same surface parameterization across
// resolutions. The vertex shader cuts and erodes each specimen separately.
export function stoneShape(level: number) {
  const rings = [0, 4, 8, 16, 32][level],
    sides = 2 * rings
  const positions: number[] = [0, -1, 0],
    indices: number[] = []
  const cap = 1 + sides * (rings - 1)
  for (let i = 1; i < rings; i++) {
    const v = (i / rings - 0.5) * Math.PI
    for (let j = 0; j < sides; j++) {
      const a = (j * Math.PI * 2) / sides + 0.21 * Math.sin(v * 3)
      positions.push(Math.cos(v) * Math.cos(a), Math.sin(v), Math.cos(v) * Math.sin(a))
      const k = 1 + sides * (i - 1),
        p = k + j,
        q = k + ((j + 1) % sides)
      if (i === 1) indices.push(p, 0, q)
      if (i === rings - 1) indices.push(p, q, cap)
      else indices.push(p, q, q + sides, p, q + sides, p + sides)
    }
  }
  positions.push(0, 1, 0)
  return { positions, indices }
}
