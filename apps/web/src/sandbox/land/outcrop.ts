import { random } from './field.ts'

/** Rock as it breaks: flat facets that end at joints, large ones cut into
 * smaller ones. Some blocks stay whole and others are shattered, so sound
 * slabs lie beside broken belts. Tiles in both directions.
 *
 * Red and green lean along the tile and up it, blue is the height, alpha is a
 * shade of its own for every block. */
export function outcrop(seed: number, size: number) {
  const draw = random(seed ^ 0x6b43)
  // Cells along the tile and up it. The land itself has the long buttresses
  // between gullies, so no block here is much longer than wide.
  const levels = [
    [5, 4],
    [11, 9],
    [23, 31],
    [71, 53],
    [139, 173],
  ].map(([nx, ny], depth) => {
    const cells = new Float32Array(nx * ny * 7)
    for (let k = 0; k < cells.length; k += 7) {
      cells[k] = 0.08 + 0.84 * draw()
      cells[k + 1] = 0.08 + 0.84 * draw()
      cells[k + 2] = 0.8 * (draw() + draw() - 1)
      cells[k + 3] = 0.8 * (draw() + draw() - 1)
      cells[k + 4] = 0.9 * (draw() - 0.5)
      const loose = draw()
      cells[k + 5] = depth < 1 ? 0.6 + 0.6 * loose : 0.15 + 1.2 * loose * loose
      cells[k + 6] = draw()
    }
    // Each column owns the pixel centres in [column, column + 1).
    // Test the actual coordinate, including when a centre lies on an edge.
    const axis = Float64Array.from({ length: size }, (_, i) => ((i + 0.5) / size) * nx)
    const edge = new Uint32Array(nx + 1)
    let i = 0
    for (let c = 1; c <= nx; c++) {
      while (i < size && axis[i] < c) i++
      edge[c] = i
    }
    return { nx, ny, cells, axis, edge, breadth: Math.sqrt(nx * ny) }
  })
  const height = new Float32Array(size * size),
    shade = new Float32Array(size * size)
  // Sweep one row at a time. Keep the accumulators at full number precision
  // until the finished height and shade are written to their float maps.
  const sum = new Float64Array(size), tone = new Float64Array(size),
    share = new Float64Array(size), open = new Float64Array(size)
  const first = new Float64Array(size), second = new Float64Array(size), best = new Uint32Array(size)
  for (let j = 0; j < size; j++) {
    sum.fill(0)
    tone.fill(0)
    share.fill(1)
    open.fill(0)
    for (const { nx, ny, cells, axis, edge, breadth } of levels) {
      first.fill(-9)
      second.fill(-9)
      best.fill(0)
      const y = ((j + 0.5) / size) * ny, cy = Math.floor(y)
      // Each wedge reaches its own column and the two beside it. Visit
      // them left to right, so every pixel sees the same nine candidates
      // in order, even at a tie or across the wrapped edge of the rock.
      for (let v = cy - 1; v <= cy + 1; v++) {
        const row = nx * ((v + ny) % ny)
        for (let u = -1; u <= nx; u++) {
          const k = 7 * (row + (u + nx) % nx)
          const left = edge[Math.max(0, u - 1)], right = edge[Math.min(nx, u + 2)]
          const b = y - v - cells[k + 1], lean = 0.35 * b
          const centre = cells[k], angle = cells[k + 2], rise = cells[k + 3] * b, base = cells[k + 4]
          for (let i = left; i < right; i++) {
            const a = axis[i] - u - centre
            const far = Math.max(Math.abs(a + lean), Math.abs(b - 0.3 * a), 0.8 * Math.abs(a - b))
            let out = base + angle * a + rise
            if (far > 0.3) out -= 1.1 * (far - 0.3)
            if (far > 0.72) out -= 5 * (far - 0.72)
            if (out > first[i]) {
              second[i] = first[i]
              first[i] = out
              best[i] = k
            } else if (out > second[i]) second[i] = out
          }
        }
      }
      for (let i = 0; i < size; i++) {
        const at = best[i], scale = share[i] / breadth
        // Some joints have opened.
        const groove = cells[at + 6] > 0.55 ? Math.max(0, 1 - (first[i] - second[i]) * 7) : 0
        sum[i] += scale * (0.75 * first[i] - 0.12 * groove)
        open[i] += share[i] * groove * 0.3
        tone[i] += share[i] * (cells[at + 6] - 0.5)
        share[i] *= cells[at + 5]
      }
    }
    for (let i = 0; i < size; i++) {
      height[j * size + i] = sum[i]
      shade[j * size + i] = tone[i] - open[i]
    }
  }
  const out = new Uint8Array(size * size * 4)
  const at = (x: number, y: number) => height[(x & (size - 1)) + size * (y & (size - 1))]
  const byte = (v: number) => Math.max(0, Math.min(255, Math.round(v)))
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const a = (at(i - 1, j) - at(i + 1, j)) * 0.5 * size,
        b = (at(i, j - 1) - at(i, j + 1)) * 0.5 * size,
        w = 127 / Math.sqrt(1 + a * a + b * b),
        k = 4 * (j * size + i)
      out[k] = 128 + a * w
      out[k + 1] = 128 + b * w
      out[k + 2] = byte(128 + 700 * at(i, j))
      out[k + 3] = byte(128 + 105 * shade[j * size + i])
    }
  return out
}

/** Beds of a rock from bottom to top: thick and thin, hard and soft. Hard
 * beds stand out as ledges. Red leans up, green is how far the bed stands
 * out, blue is its shade, alpha how hard it is. */
export function strata(seed: number, size: number) {
  const draw = random(seed ^ 0x2f19)
  const stands = new Float32Array(size),
    shade = new Float32Array(size),
    hard = new Float32Array(size)
  let massive = 0.5
  for (let at = 0; at < size; ) {
    // Thick beds come together, and so do thin ones.
    massive = 0.65 * massive + 0.35 * draw()
    const thick = Math.min(size - at, Math.ceil(4 + 90 * massive * massive * massive * (0.4 + 2 * draw())))
    const strong = draw(),
      tone = draw()
    for (let k = 0; k < thick; k++) {
      const up = k / thick
      // Worn round at the top, undercut below.
      stands[at + k] = (4 + 0.28 * thick) * strong * Math.min(1, 5 * up + 0.4, 2.6 * (1 - up) + 0.1)
      shade[at + k] = tone
      hard[at + k] = strong
    }
    at += thick
  }
  const out = new Uint8Array(size * 4)
  for (let k = 0; k < size; k++) {
    const lean = 0.5 * (stands[(k + size - 1) % size] - stands[(k + 1) % size])
    out[4 * k] = 128 + (127 * lean) / Math.sqrt(1 + lean * lean)
    out[4 * k + 1] = Math.min(255, 9 * stands[k])
    out[4 * k + 2] = 255 * shade[k]
    out[4 * k + 3] = 255 * hard[k]
  }
  return out
}

/** Both as layers of one texture. A layer is `size` texels wide, so pairs of
 * texels of the beds are joined, and every row holds the same beds. */
export function crag(seed: number, size: number) {
  const layer = size * size * 4
  const out = new Uint8Array(2 * layer)
  out.set(outcrop(seed, size))
  const beds = strata(seed, 2 * size)
  for (let k = 0; k < 4 * size; k++) {
    const i = 2 * k - (k % 4)
    out[layer + k] = (beds[i] + beds[i + 4] + 1) >> 1
  }
  for (let j = 1; j < size; j++) out.copyWithin(layer + 4 * size * j, layer, layer + 4 * size)
  return out
}
