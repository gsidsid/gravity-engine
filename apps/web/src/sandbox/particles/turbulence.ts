// One small block of turbulence that repeats without a seam. Flames, smoke,
// dust and spray read it at different scales instead of hashing per step.

/** r: soft eddies. g: billows, like the edge of a cloud. b: fine eddies.
 * a: a second set of soft eddies. Each has a mean near one half. */
export function turbulence(size = 48, seed = 7) {
  const wrap = (x: number, n: number) => ((x % n) + n) % n
  const hash = (x: number, y: number, z: number, k: number) => {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647) ^ Math.imul(k + seed, 1274126177)
    h = Math.imul(h ^ (h >>> 13), 1103515245)
    h = Math.imul(h ^ (h >>> 16), 1597334677)
    return ((h ^ (h >>> 15)) >>> 0) / 4294967296
  }
  /** Smooth noise with `n` cells along each side, tabulated once. */
  const layer = (n: number, k: number) => {
    const grid = new Float32Array(n * n * n)
    for (let z = 0, i = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) grid[i++] = hash(x, y, z, k)
    const low = new Uint16Array(size), high = new Uint16Array(size), part = new Float32Array(size)
    for (let i = 0; i < size; i++) {
      const at = (i / size) * n, f = at % 1
      low[i] = Math.floor(at)
      high[i] = (low[i] + 1) % n
      part[i] = f * f * f * (f * (f * 6 - 15) + 10)
    }
    return (x: number, y: number, z: number) => {
      const a = part[x], b = part[y], c = part[z]
      const x0 = low[x], x1 = high[x], u = 1 - a
      const r = (low[z] * n + low[y]) * n, s = (low[z] * n + high[y]) * n
      const t = (high[z] * n + low[y]) * n, v = (high[z] * n + high[y]) * n
      const front = (grid[r + x0] * u + grid[r + x1] * a) * (1 - b) + (grid[s + x0] * u + grid[s + x1] * a) * b
      const back = (grid[t + x0] * u + grid[t + x1] * a) * (1 - b) + (grid[v + x0] * u + grid[v + x1] * a) * b
      return front * (1 - c) + back * c
    }
  }
  /** We only need distances below one cell. Visit the voxels within a
   * cell of each point, including its periodic copies across the seam.
   * This avoids 27 wrapped lookups per voxel on the first frame. */
  const cells = (n: number, k: number) => {
    const distance = new Float64Array(size ** 3).fill(1)
    const at = Float64Array.from({ length: size }, (_, i) => (i / size) * n)
    const start = (x: number) => Math.max(0, Math.floor((x - 1) * size / n))
    const end = (x: number) => Math.min(size, Math.ceil((x + 1) * size / n))
    for (let z = -1; z <= n; z++) for (let y = -1; y <= n; y++) for (let x = -1; x <= n; x++) {
      const a = wrap(x, n), b = wrap(y, n), c = wrap(z, n)
      const px = x + Math.fround(hash(a, b, c, k))
      const py = y + Math.fround(hash(a, b, c, k + 1))
      const pz = z + Math.fround(hash(a, b, c, k + 2))
      const x0 = start(px), x1 = end(px), y0 = start(py), y1 = end(py), z1 = end(pz)
      for (let iz = start(pz); iz < z1; iz++) {
        const dz = pz - at[iz]
        for (let iy = y0; iy < y1; iy++) {
          const dy = py - at[iy]
          if (dy * dy + dz * dz >= 1) continue
          let i = (iz * size + iy) * size + x0
          for (let ix = x0; ix < x1; ix++, i++) {
            const dx = px - at[ix]
            distance[i] = Math.min(distance[i], dx * dx + dy * dy + dz * dz)
          }
        }
      }
    }
    return distance
  }
  const a = [layer(4, 1), layer(8, 2), layer(16, 3)], b = [layer(4, 4), layer(8, 5), layer(16, 6)]
  const fine = [layer(12, 7), layer(24, 8)], lumps = [cells(4, 20), cells(8, 30)]
  const data = new Uint8Array(size ** 3 * 4)
  const mix = (l: typeof a, x: number, y: number, z: number) => l[0](x, y, z) * 0.55 + l[1](x, y, z) * 0.29 + l[2](x, y, z) * 0.16
  const byte = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)))
  for (let z = 0, i = 0; z < size; z++) for (let y = 0; y < size; y++) for (let x = 0; x < size; x++, i += 4) {
    // Averages crowd around one half, so stretch them over the whole range.
    data[i] = byte((mix(a, x, y, z) - 0.5) * 1.7 + 0.5)
    data[i + 1] = byte(1.08 - (Math.sqrt(lumps[0][i >> 2]) * 0.68 + Math.sqrt(lumps[1][i >> 2]) * 0.32) * 1.15)
    data[i + 2] = byte((fine[0](x, y, z) * 0.62 + fine[1](x, y, z) * 0.38 - 0.5) * 1.5 + 0.5)
    data[i + 3] = byte((mix(b, x, y, z) - 0.5) * 1.7 + 0.5)
  }
  return { size, data }
}
