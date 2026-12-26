import { random } from './field.ts'

/** Rock as it breaks: flat facets that end at joints, large ones cut into
 * smaller ones. Some blocks stay whole and others are shattered, so sound
 * slabs lie beside broken belts. Tiles in both directions.
 *
 * Red and green lean along the tile and up it, blue is the height, alpha is a
 * shade of its own for every block. */
export function outcrop(seed: number, size: number) {
  const draw = random(seed ^ 0x6b43)
  // Cells along the tile and up it. The large ones stand upright, as the
  // buttresses between gullies do, and the small ones lie like blocks in beds.
  const levels = [
    [5, 3],
    [13, 7],
    [19, 37],
    [71, 53],
    [127, 191],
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
    return { nx, ny, cells }
  })
  const height = new Float32Array(size * size),
    shade = new Float32Array(size * size)
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      let sum = 0,
        tone = 0,
        share = 1,
        open = 0
      for (const { nx, ny, cells } of levels) {
        // Joints lean a little, each set its own way.
        const x = ((i + 0.5) / size) * nx,
          y = ((j + 0.5) / size) * ny,
          cx = Math.floor(x),
          cy = Math.floor(y)
        let first = -9,
          second = -9,
          at = 0
        for (let v = cy - 1; v <= cy + 1; v++)
          for (let u = cx - 1; u <= cx + 1; u++) {
            const k = 7 * (((u + nx) % nx) + nx * ((v + ny) % ny))
            const a = x - u - cells[k],
              b = y - v - cells[k + 1]
            // Every block is a blunt wedge with flat sides. The one that
            // stands out most is seen, so two blocks meet along an edge.
            const far = Math.max(Math.abs(a + 0.35 * b), Math.abs(b - 0.3 * a), 0.8 * Math.abs(a - b))
            const out = cells[k + 4] + cells[k + 2] * a + cells[k + 3] * b - 1.1 * Math.max(0, far - 0.3) - 5 * Math.max(0, far - 0.72)
            if (out > first) {
              second = first
              first = out
              at = k
            } else if (out > second) second = out
          }
        const scale = share / Math.sqrt(nx * ny)
        // Some joints have opened.
        const groove = cells[at + 6] > 0.55 ? Math.max(0, 1 - (first - second) * 7) : 0
        sum += scale * (0.75 * first - 0.12 * groove)
        open += share * groove * 0.3
        tone += share * (cells[at + 6] - 0.5)
        share *= cells[at + 5]
      }
      height[j * size + i] = sum
      shade[j * size + i] = tone - open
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
