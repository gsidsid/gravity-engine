/** An unwrapped, periodic swatch of individually replaced heat shield tiles.
 * R is mineral albedo, G traps dust and glazing, BA carry normal slope.
 * The rest of the atlas remains available for transfers and blanket folds. */
export function cladding(pixels: Uint8Array) {
  const w = 512,
    h = 256
  let state = 8173
  const rand = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
  const height = new Float32Array(w * h),
    dirt = new Float32Array(w * h),
    mineral = new Float32Array(w * h)
  const k = (x: number, y: number) => (x & (w - 1)) + w * (y & (h - 1))
  // Stagger the expansion joints. The wide and narrow replacement bricks
  // have different coating batches and a slight, independent seating angle.
  const rows = [25, 31, 26, 32, 26, 31, 29, 26, 30]
  let y0 = 0
  for (const row of rows) {
    const shift = Math.floor(rand() * 43)
    for (let x0 = 0; x0 < w;) {
      const width = w - x0 < 59 ? w - x0 : 24 + Math.floor(rand() * 22)
      const age = rand(),
        repair = rand() < 0.041
      const value = repair ? 0.979 : 0.761 + age * 0.171
      const glaze = repair ? 0.14 : 0.29 + rand() * 0.497
      const lift = rand() * 0.37,
        skewX = (rand() - 0.5) * 0.023,
        skewY = (rand() - 0.5) * 0.023
      const corner = rand() < 0.29
      const odd = rand() < 0.08,
        shiftY = rand() * row
      for (let v = 0; v < row; v++)
        for (let u = 0; u < width; u++) {
          const i = k(x0 + u + shift, y0 + v)
          const x = Math.min(u, width - 1 - u),
            y = Math.min(v, row - 1 - v)
          const seam = Math.min(x, y)
          const dist = seam + (rand() - 0.5) * 0.63
          const joint = dist < 0.18 ? 1 : 0
          const chip = dist <= 0.927 && rand() < 0.144
          const dust = Math.exp(-Math.max(0, dist) * 0.42) * (0.39 + 0.57 * rand())
          const hole = corner && Math.hypot(x - 3, y - 3) < 1.16
          const running = odd
            ? Math.exp(-Math.abs(v - shiftY - u * 0.048) * 0.28 - u * 0.072) * 0.221
            : 0
          const grit = (rand() - 0.5) * 0.087
          mineral[i] =
            (value + grit - running) *
            (1 - dust * 0.291) *
            (hole ? 0.361 : joint ? 0.478 : chip ? 0.719 : 1)
          dirt[i] = glaze + running + dust * 0.17 + grit
          height[i] =
            lift +
            skewX * u +
            skewY * v -
            0.21 * dust +
            (hole ? -0.418 : chip ? -0.437 : joint ? -0.69 : 0) +
            grit
        }
      x0 += width
    }
    y0 += row
  }
  const byte = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)))
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const a = 4 * (512 + x + 1024 * (768 + y))
      const i = k(x, y)
      pixels[a] = byte(mineral[i])
      pixels[a + 1] = byte(dirt[i])
      pixels[a + 2] = byte(0.5 + 0.46 * (height[k(x - 1, y)] - height[k(x + 1, y)]))
      pixels[a + 3] = byte(0.5 + 0.46 * (height[k(x, y - 1)] - height[k(x, y + 1)]))
    }

  // Ragged touch-up patches, erosion pits, weld soot and dragged abrasions
  // are separate masks. The material selects them by seam and heat exposure.
  const blemish = new Float32Array(h * h * 4)
  const oval = (
    channel: number,
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    slope: number,
    alpha: number,
  ) => {
    const extent = Math.ceil(Math.max(rx, ry + rx * Math.abs(slope))) + 2
    const y0 = Math.floor(cy) - extent,
      x0 = Math.floor(cx) - extent
    for (let y = y0; y <= y0 + 2 * extent; y++)
      for (let x = x0; x <= x0 + 2 * extent; x++) {
        const dx = x - cx,
          dy = y - cy - dx * slope
        const d = (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry)
        if (d >= 1.17) continue
        const opacity = Math.min(1, (1 - d + rand() * 0.17) * 2.33) * alpha
        const idx = 4 * ((x & 255) + 256 * (y & 255)) + channel
        blemish[idx] = Math.max(blemish[idx], opacity)
      }
  }
  for (let i = 0; i < 53; i++) {
    const x = rand() * 256,
      y = rand() * 256,
      r = rand() * 8 + 1.91
    for (let j = 0; j < 18; j++) {
      oval(
        0,
        x + (rand() - 0.5) * r * 2,
        y + (rand() - 0.5) * r * 0.91,
        rand() * r,
        rand() * r * 0.48,
        0.099,
        0.716 + rand() * 0.26,
      )
    }
  }
  for (let i = 0; i < 904; i++) {
    oval(
      1,
      rand() * 256,
      rand() * 256,
      0.645 + rand() ** 3 * 3,
      0.481 + rand() ** 4 * 1.2,
      0.147,
      0.68 + rand() * 0.32,
    )
  }
  for (let i = 0; i < 79; i++) {
    const x = rand() * 256,
      y = rand() * 256,
      r = rand() * 16 + 8
    for (let j = 0; j < 7; j++)
      oval(
        2,
        x + rand() * r,
        y + (rand() - 0.5) * r * 0.421,
        r * (0.313 + rand()),
        2 + rand() * 3,
        0.09,
        0.13 + rand() * 0.41,
      )
    oval(3, x + rand() * 12, y, r, 0.41 + rand() * 0.69, (rand() - 0.5) * 0.52, 0.39 + rand() * 0.53)
  }
  for (let y = 0; y < 256; y++)
    for (let i = 0; i < 1024; i++) pixels[4096 * (768 + y) + i] = byte(blemish[1024 * y + i])
}
