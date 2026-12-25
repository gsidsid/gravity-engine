// A light stand-in for small objects seen from far away. Vertices that share a
// grid cell, a facing and a material are merged, and triangles that collapse
// are dropped. Attributes come from an existing vertex, so codes kept in
// texture coordinates stay valid.

export type Soup = { index: Uint32Array; source: Uint32Array }

export function coarsen(
  position: ArrayLike<number>,
  normal: ArrayLike<number>,
  index: ArrayLike<number>,
  cell: number,
  code: (vertex: number) => number = () => 0,
): Soup {
  const map = new Map<string, number>(),
    source: number[] = [],
    to = new Int32Array(position.length / 3).fill(-1)
  // The outermost vertex speaks for its cell, which keeps the outline.
  const middle = [0, 0, 0]
  for (let i = 0; i < position.length; i++) middle[i % 3] += (3 * position[i]) / position.length
  const reach = (i: number) =>
    Math.hypot(position[i * 3] - middle[0], position[i * 3 + 1] - middle[1], position[i * 3 + 2] - middle[2])
  const place = (i: number) => {
    if (to[i] >= 0) return to[i]
    const [x, y, z] = [0, 1, 2].map((a) => Math.round(position[i * 3 + a] / cell))
    let side = 0,
      most = 0
    for (let a = 0; a < 3; a++) {
      const n = normal[i * 3 + a]
      if (Math.abs(n) > most + 1e-4) {
        most = Math.abs(n)
        side = a * 2 + (n > 0 ? 1 : 0)
      }
    }
    const key = `${x},${y},${z},${side},${code(i)}`
    let at = map.get(key)
    if (at === undefined) map.set(key, (at = source.push(i) - 1))
    else if (reach(i) > reach(source[at])) source[at] = i
    return (to[i] = at)
  }
  for (let i = 0; i < index.length; i++) place(index[i])
  const out: number[] = [],
    seen = new Set<string>()
  for (let t = 0; t < index.length; t += 3) {
    const a = to[index[t]],
      b = to[index[t + 1]],
      c = to[index[t + 2]]
    const [p, q, r] = [a, b, c].map((v) => source[v] * 3)
    const u = [0, 1, 2].map((k) => position[q + k] - position[p + k]),
      v = [0, 1, 2].map((k) => position[r + k] - position[p + k])
    const area = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0])
    if (area < cell * cell * 0.02) continue
    const low = Math.min(a, b, c)
    const key = low === a ? `${a},${b},${c}` : low === b ? `${b},${c},${a}` : `${c},${a},${b}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push(a, b, c)
  }
  return { index: Uint32Array.from(out), source: Uint32Array.from(source) }
}

/** Vertex data of the merged soup, for every attribute of the original. */
export function gather(data: ArrayLike<number>, size: number, source: Uint32Array) {
  const out = new Float32Array(source.length * size)
  source.forEach((v, i) => {
    for (let k = 0; k < size; k++) out[i * size + k] = data[v * size + k]
  })
  return out
}
