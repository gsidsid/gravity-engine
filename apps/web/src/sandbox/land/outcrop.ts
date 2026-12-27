import { random } from './field.ts'

/** Numbers that describe one block, see below. */
const facts = 9

/** Rock as joints cut it. They run in the same few directions through the whole
 * cliff, so every block shows the same faces: one to either side, a ledge on top
 * and a short overhang below. Large blocks are cut into smaller ones, some stay
 * whole and others are shattered, so sound slabs lie beside broken belts. Tiles
 * in both directions.
 *
 * Red and green lean along the tile and up it, blue is the height, alpha is a
 * shade of its own for every block. */
export function outcrop(seed: number, size: number) {
  const draw = random(seed ^ 0x6b43)
  // Blocks along the tile and up it.
  const levels = [
    [4, 3],
    [9, 7],
    [23, 19],
    [59, 47],
    [149, 127],
  ].map(([nx, ny], depth) => {
    const cells = new Float32Array(nx * ny * facts)
    for (let k = 0; k < cells.length; k += facts) {
      const wild = () => draw() + draw() - 1
      cells[k] = draw()
      cells[k + 1] = draw()
      // How far its corner stands out.
      cells[k + 2] = 0.95 * draw()
      // How steeply its faces fall away: left, right, the ledge, below.
      cells[k + 3] = 0.95 + 0.3 * wild()
      cells[k + 4] = 0.5 + 0.25 * wild()
      cells[k + 5] = 0.85 + 0.35 * wild()
      cells[k + 6] = 2.2 + wild()
      const loose = draw()
      cells[k + 7] = depth < 1 ? 0.55 + 0.4 * loose : 0.12 + 1.1 * loose * loose
      cells[k + 8] = draw()
    }
    // A block can reach two cells far. The smallest are a few texels wide, where
    // the next ones are enough. `of` and `near` hold those around the last place,
    // the most prominent first.
    const reach = depth < 4 ? 2 : 1,
      around = (2 * reach + 1) ** 2
    return { nx, ny, cells, reach, around, x: -1, y: 0, within: 0, near: new Float64Array(2 * around), of: new Int32Array(around) }
  })
  function gather(level: (typeof levels)[number], cx: number, cy: number, within: number) {
    const { nx, ny, cells, reach, around, near, of } = level
    level.x = cx
    level.y = cy
    level.within = within
    for (let n = 0; n < around; n++) {
      const u = cx - reach + (n % (2 * reach + 1)),
        v = cy - reach + Math.floor(n / (2 * reach + 1))
      // Every block is broken in its own way, so no crack runs on into the next.
      const k = facts * (((u + 2 * nx + within) % nx) + nx * ((v + 2 * ny + 3 * within) % ny))
      let i = n
      for (; i && cells[of[i - 1] + 2] < cells[k + 2]; i--) {
        of[i] = of[i - 1]
        near[2 * i] = near[2 * i - 2]
        near[2 * i + 1] = near[2 * i - 1]
      }
      of[i] = k
      near[2 * i] = u + cells[k]
      near[2 * i + 1] = v + cells[k + 1]
    }
  }
  const height = new Float32Array(size * size),
    coarse = new Float32Array(size * size),
    shade = new Float32Array(size * size)
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      let sum = 0,
        tone = 0,
        share = 1,
        open = 0,
        within = 0,
        edge = 1
      for (let depth = 0; depth < levels.length; depth++) {
        const level = levels[depth],
          { nx, ny, cells, around, near, of } = level
        const x = ((i + 0.5) / size) * nx,
          y = ((j + 0.5) / size) * ny,
          cx = Math.floor(x),
          cy = Math.floor(y)
        if (cx !== level.x || cy !== level.y || within !== level.within) gather(level, cx, cy, within)
        let first = -99,
          second = -99,
          at = 0
        // The block that stands out most is seen, so two meet along an edge.
        for (let n = 0; n < around; n++) {
          const k = of[n]
          // No part of a block is higher than its corner.
          if (cells[k + 2] <= second) break
          const a = x - near[2 * n],
            b = y - near[2 * n + 1],
            // Joints lean over to one side, so no block is an upright box.
            c = a + 0.28 * b
          const left = -cells[k + 3] * (c + 0.1 * b),
            right = cells[k + 4] * (c - 0.35 * b),
            above = cells[k + 5] * (b + 0.22 * a),
            below = -cells[k + 6] * (b + 0.55 - 0.15 * a)
          let fall = left > right ? left : right
          if (above > fall) fall = above
          if (below > fall) fall = below
          const out = cells[k + 2] - fall
          if (out > first) {
            second = first
            first = out
            at = k
          } else if (out > second) second = out
        }
        within = (within * 31 + at / facts) % 997
        // Smaller blocks end at the edge of the one that they are cut from.
        const scale = (share * edge) / Math.sqrt(nx * ny)
        // Some joints have opened.
        const groove = cells[at + 8] > 0.6 ? Math.max(0, 1 - (first - second) * 9) : 0
        sum += scale * (0.9 * first - 0.1 * groove)
        if (depth === 1) coarse[j * size + i] = sum
        open += share * groove * 0.3
        tone += share * (cells[at + 8] - 0.5)
        share *= cells[at + 7]
        edge *= Math.min(1, 9 * (first - second))
      }
      height[j * size + i] = sum
      shade[j * size + i] = tone - open
    }
  const wrap = size - 1
  // The large blocks are seen with many pixels to a texel. A sharp edge would be
  // a saw there.
  const soft = new Float32Array(size * size)
  const tent = [1, 2, 1]
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++)
      for (let u = 0; u < 3; u++) soft[j * size + i] += (tent[u] / 4) * coarse[j * size + ((i + u - 1) & wrap)]
  for (let k = 0; k < height.length; k++) height[k] -= coarse[k]
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++)
      for (let u = 0; u < 3; u++) height[j * size + i] += (tent[u] / 4) * soft[((j + u - 1) & wrap) * size + i]
  let mean = 0
  for (const h of height) mean += h / height.length
  const out = new Uint8Array(size * size * 4)
  const at = (x: number, y: number) => height[(x & wrap) + size * (y & wrap)]
  const byte = (v: number) => Math.max(0, Math.min(255, Math.round(v)))
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const a = (at(i - 1, j) - at(i + 1, j)) * 0.5 * size,
        b = (at(i, j - 1) - at(i, j + 1)) * 0.5 * size,
        w = 127 / Math.sqrt(1 + a * a + b * b),
        k = 4 * (j * size + i)
      out[k] = 128 + a * w
      out[k + 1] = 128 + b * w
      out[k + 2] = byte(128 + 700 * (at(i, j) - mean))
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
