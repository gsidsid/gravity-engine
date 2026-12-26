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
      const row = (yy: number, zz: number) => {
        const o = (zz * n + yy) * n
        return grid[o + low[x]] * (1 - a) + grid[o + high[x]] * a
      }
      const plane = (zz: number) => row(low[y], zz) * (1 - b) + row(high[y], zz) * b
      return plane(low[z]) * (1 - c) + plane(high[z]) * c
    }
  }
  /** Distance to the nearest of one point per cell, in cells. */
  const cells = (n: number, k: number) => {
    const point = new Float32Array(n * n * n * 3)
    for (let z = 0, i = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++)
      for (let j = 0; j < 3; j++) point[i++] = hash(x, y, z, k + j)
    return (px: number, py: number, pz: number) => {
      const x = (px / size) * n, y = (py / size) * n, z = (pz / size) * n
      const cx = Math.floor(x), cy = Math.floor(y), cz = Math.floor(z)
      let near = 9
      for (let k = -1; k <= 1; k++) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const o = ((wrap(cz + k, n) * n + wrap(cy + j, n)) * n + wrap(cx + i, n)) * 3
        const dx = cx + i + point[o] - x, dy = cy + j + point[o + 1] - y, dz = cz + k + point[o + 2] - z
        near = Math.min(near, dx * dx + dy * dy + dz * dz)
      }
      return Math.min(1, Math.sqrt(near))
    }
  }
  const a = [layer(4, 1), layer(8, 2), layer(16, 3)], b = [layer(4, 4), layer(8, 5), layer(16, 6)]
  const fine = [layer(12, 7), layer(24, 8)], lumps = [cells(4, 20), cells(8, 30)]
  const data = new Uint8Array(size ** 3 * 4)
  const byte = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)))
  for (let z = 0, i = 0; z < size; z++) for (let y = 0; y < size; y++) for (let x = 0; x < size; x++, i += 4) {
    const mix = (l: ((x: number, y: number, z: number) => number)[]) => l[0](x, y, z) * 0.55 + l[1](x, y, z) * 0.29 + l[2](x, y, z) * 0.16
    // Averages crowd around one half, so stretch them over the whole range.
    data[i] = byte((mix(a) - 0.5) * 1.7 + 0.5)
    data[i + 1] = byte(1.08 - (lumps[0](x, y, z) * 0.68 + lumps[1](x, y, z) * 0.32) * 1.15)
    data[i + 2] = byte((fine[0](x, y, z) * 0.62 + fine[1](x, y, z) * 0.38 - 0.5) * 1.5 + 0.5)
    data[i + 3] = byte((mix(b) - 0.5) * 1.7 + 0.5)
  }
  return { size, data }
}
