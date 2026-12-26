// Distance fields of whole objects, small enough for a 3D texture.

/** Distance to the nearest marked cell along one line (Felzenszwalb 2012). */
function line(f: Float32Array, n: number, out: Float32Array, v: Int32Array, z: Float32Array) {
  let k = 0
  v[0] = 0
  z[0] = -1e20
  z[1] = 1e20
  for (let q = 1; q < n; q++) {
    let s = 0
    do {
      const r = v[k]
      s = (f[q] + q * q - f[r] - r * r) / (2 * q - 2 * r)
    } while (s <= z[k] && --k > -1)
    k++
    v[k] = q
    z[k] = s
    z[k + 1] = 1e20
  }
  k = 0
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++
    out[q] = (q - v[k]) ** 2 + f[v[k]]
  }
}
export type Field = { low: number[]; cell: number; size: [number, number, number]; data: Float32Array }
/** Distance field in metres of a set of triangles given as positions. */
export function distanceField(soups: { position: ArrayLike<number>; index: ArrayLike<number> }[], cell = 0.32): Field {
  const low = [1e9, 1e9, 1e9],
    high = [-1e9, -1e9, -1e9]
  for (const { position, index } of soups)
    for (let i = 0; i < index.length; i++)
      for (let a = 0; a < 3; a++) {
        const v = position[index[i] * 3 + a]
        low[a] = Math.min(low[a], v)
        high[a] = Math.max(high[a], v)
      }
  const margin = 2.2
  const size = [0, 1, 2].map((a) => Math.min(128, Math.ceil((high[a] - low[a] + 2 * margin) / cell))) as Field['size']
  const start = low.map((v) => v - margin)
  const [w, h, d] = size
  const grid = new Float32Array(w * h * d).fill(1e10)
  const mark = (x: number, y: number, z: number) => {
    const i = Math.floor((x - start[0]) / cell),
      j = Math.floor((y - start[1]) / cell),
      k = Math.floor((z - start[2]) / cell)
    if (i >= 0 && j >= 0 && k >= 0 && i < w && j < h && k < d) grid[i + w * (j + h * k)] = 0
  }
  for (const { position: p, index } of soups)
    for (let t = 0; t < index.length; t += 3) {
      const [a, b, c] = [index[t] * 3, index[t + 1] * 3, index[t + 2] * 3]
      const long = Math.max(
        Math.hypot(p[a] - p[b], p[a + 1] - p[b + 1], p[a + 2] - p[b + 2]),
        Math.hypot(p[a] - p[c], p[a + 1] - p[c + 1], p[a + 2] - p[c + 2]),
        Math.hypot(p[c] - p[b], p[c + 1] - p[b + 1], p[c + 2] - p[b + 2]),
      )
      const n = Math.max(1, Math.ceil(long / (cell * 0.7)))
      for (let i = 0; i <= n; i++)
        for (let j = 0; j <= n - i; j++) {
          const u = i / n,
            v = j / n,
            s = 1 - u - v
          mark(
            p[a] * s + p[b] * u + p[c] * v,
            p[a + 1] * s + p[b + 1] * u + p[c + 1] * v,
            p[a + 2] * s + p[b + 2] * u + p[c + 2] * v,
          )
        }
    }
  const n = Math.max(w, h, d),
    f = new Float32Array(n),
    out = new Float32Array(n),
    v = new Int32Array(n),
    z = new Float32Array(n + 1)
  const sweep = (count: number, step: number, bases: () => Iterable<number>) => {
    for (const base of bases()) {
      for (let q = 0; q < count; q++) f[q] = grid[base + q * step]
      line(f, count, out, v, z)
      for (let q = 0; q < count; q++) grid[base + q * step] = out[q]
    }
  }
  sweep(w, 1, function* () {
    for (let i = 0; i < h * d; i++) yield i * w
  })
  sweep(h, w, function* () {
    for (let k = 0; k < d; k++) for (let i = 0; i < w; i++) yield i + k * w * h
  })
  sweep(d, w * h, function* () {
    for (let i = 0; i < w * h; i++) yield i
  })
  for (let i = 0; i < grid.length; i++) grid[i] = Math.sqrt(grid[i]) * cell
  return { low: start, cell, size, data: grid }
}


/** Round off the voxel steps, so that gradients of the field are smooth. */
export function soften({ size: [w, h, d], data }: Field) {
  const row = new Float32Array(Math.max(w, h, d))
  for (const [count, step, starts] of [
    [w, 1, (i: number) => i * w],
    [h, w, (i: number) => (i % w) + Math.floor(i / w) * w * h],
    [d, w * h, (i: number) => i],
  ] as const) {
    for (let l = 0; l < (w * h * d) / count; l++) {
      const base = starts(l)
      for (let q = 0; q < count; q++) row[q] = data[base + q * step]
      for (let q = 0; q < count; q++)
        data[base + q * step] =
          0.25 * row[Math.max(0, q - 1)] + 0.5 * row[q] + 0.25 * row[Math.min(count - 1, q + 1)]
    }
  }
}
