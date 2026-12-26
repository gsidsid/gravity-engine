// A periodic pressure field. The three shifted channels are sampled
// together at different offsets to warp a second, finer flow. The fourth
// carries only the high octaves for the torn edge of the sheet.
export const size = 48
export function turbulence() {
  let seed = 15791
  function noise() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647 - 0.5
  }
  const n = size,
    total = n * n * n
  const data = new Uint8Array(4 * total)
  const field = new Float32Array(total)
  const fine = new Float32Array(total)
  for (const scale of [6, 12, 24, 48]) {
    const nodes = Float32Array.from({ length: scale ** 3 }, noise)
    const low = new Int32Array(n),
      high = new Int32Array(n),
      weight = new Float32Array(n)
    for (let i = 0; i < n; i++) {
      const v = (i * scale) / n
      low[i] = Math.floor(v)
      high[i] = (low[i] + 1) % scale
      const f = v - low[i]
      weight[i] = f * f * (3 - 2 * f)
    }
    const gain = Math.pow(6 / scale, 0.81)
    let k = 0
    for (let z = 0; z < n; z++)
      for (let y = 0; y < n; y++) {
        const l = low[z] * scale,
          h = high[z] * scale
        const a = (l + low[y]) * scale,
          b = (l + high[y]) * scale
        const c = (h + low[y]) * scale,
          d = (h + high[y]) * scale
        const v = weight[y],
          w = weight[z]
        for (let x = 0; x < n; x++) {
          const u = weight[x],
            i = low[x],
            j = high[x]
          const r = (1 - u) * nodes[a + i] + u * nodes[a + j]
          const s = (1 - u) * nodes[b + i] + u * nodes[b + j]
          const t = (1 - u) * nodes[c + i] + u * nodes[c + j]
          const p = (1 - u) * nodes[d + i] + u * nodes[d + j]
          const f = gain * ((1 - w) * ((1 - v) * r + v * s) + w * ((1 - v) * t + v * p))
          field[k] += f
          if (scale > 6) fine[k] += f
          k++
        }
      }
  }
  const byte = (f: number) => Math.min(255, Math.max(0, 128 + 224 * f))
  let k = 0
  for (let z = 0; z < n; z++)
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const a = (((x + 7) % n) * n + ((z + 29) % n)) * n + ((y + 16) % n)
        const b = (((y + 34) % n) * n + ((x + 19) % n)) * n + ((z + 3) % n)
        data[4 * k] = byte(field[k])
        data[4 * k + 1] = byte(field[a])
        data[4 * k + 2] = byte(field[b])
        data[4 * k + 3] = byte(fine[k] * 1.73)
        k++
      }
  return data
}
