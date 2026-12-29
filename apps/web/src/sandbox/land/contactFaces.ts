import type { refine } from './detail.ts'
import { patchHeight } from './morph.ts'

type Patch = ReturnType<typeof refine>
const side = 257, rows = 256, rim = 12, free = 2 * rim, span = rows - free
const fields = ['position', 'normal', 'uv', 'climate', 'grass', 'mineral', 'earth', 'state', 'burnt'] as const
const widths = [3, 3, 2, 4, 4, 4, 4, 4, 4]

function regular({ nested, east, south }: Patch) {
  if (!nested || east.length !== side || south.length !== side) return false
  for (let i = 0; i < rows; i++) {
    const edge = Math.min(i, rows - 1 - i)
    const step = edge < 12 ? 4 : edge < 28 ? 2 : edge < 48 ? 1 : edge < 80 ? .5 : .25
    if (east[i + 1] - east[i] !== step || south[i + 1] - south[i] !== step) return false
  }
  return true
}

function ordinary(indices: Uint32Array, cell: number) {
  const a = cell + (cell >> 8)
  let k = 6 * cell
  indices[k++] = a
  indices[k++] = a + 1
  indices[k++] = a + side
  indices[k++] = a + side
  indices[k++] = a + 1
  indices[k] = a + side + 1
}

function border(indices: Uint32Array, clear: boolean) {
  for (let j = 0; j < rows; j++) {
    const edge = j < rim || j >= rows - rim ? rows / 2 : rim
    const a = rows * j, b = a + rows - edge
    if (clear) {
      indices.fill(0, a * 6, (a + edge) * 6)
      indices.fill(0, b * 6, (b + edge) * 6)
    } else for (let i = 0; i < edge; i++) {
      ordinary(indices, a + i)
      ordinary(indices, b + i)
    }
  }
}

// Reuse only the collapsed rows, leaving their first column in order for
// reflection slicing and both opposite corners in place for the mesh bounds.
function spare(k: number) {
  return 1 + k % rows + ((k >> 8) + (k >= rim * rows ? span + 1 : 0)) * side
}

/** The inner grid crosses a 2 m parent square in two, four or eight thin
 * strips. Triangulating each rectangle independently cuts across a sharp
 * diagonal ridge. Split each strip where that same diagonal crosses it.
 * Keep every original survey vertex, with the finer relief above the
 * parent plane interpolated along each strip edge. */
export function contactFaces() {
  const used = new Uint8Array(rows)
  let previous: Uint32Array | undefined, changed: Uint32Array, saved: Float32Array
  let cells = 0, points = 0

  function clear(indices: Uint32Array) {
    for (let k = 0; k < cells; k++) {
      const word = changed[k], extra = (word >>> 16) * 6
      ordinary(indices, word & 65535)
      indices.fill(0, extra, extra + 6)
    }
    used.fill(0)
    cells = points = 0
  }

  function cross(h: Patch, left: number, right: number, t: number, bend: number) {
    const slot = spare(points)
    let offset = 32 * points++
    for (let i = 0; i < fields.length; i++) {
      const field = h[fields[i]], width = widths[i]
      for (let c = 0; c < width; c++) {
        const index = slot * width + c
        saved[offset++] = field[index]
        field[index] = (1 - t) * field[left * width + c] + t * field[right * width + c]
      }
    }
    const p = h.position
    // At the diagonal the parent differs from a line between the two
    // sides by t(1-t) times the difference between opposite corner sums.
    p[3 * slot + 1] = (1 - t) * p[3 * left + 1] + t * p[3 * right + 1] + bend * t * (1 - t)
    return slot
  }

  // Called after refine has replaced all vertex attributes. The mesh may
  // still share the previous index buffer, so undo its cuts before reuse.
  function write(h: Patch, sea?: number) {
    const { position: p, indices } = h
    const had = indices === previous && !!points
    if (had) clear(indices)
    else if (points) {
      used.fill(0)
      cells = points = 0
    }
    previous = indices
    if (sea !== undefined && regular(h)) for (const step of [1, side]) {
      const transpose = step === side, stride = transpose ? 1 : side
      for (let j = 28, n = 0; j < 228; j += n) {
        n = j < 48 || j >= 208 ? 2 : j < 80 || j >= 176 ? 4 : 8
        squares: for (let edge = 0; edge < 32; edge++) {
          const i = edge < 16 ? rim + edge : 212 + edge
          const a = i * step + j * stride, c = a + n * stride
          const bend = p[(a + step) * 3 + 1] + p[c * 3 + 1] - p[a * 3 + 1] - p[(c + step) * 3 + 1]
          // A peak correction below 20 cm does not warrant a new index
          // upload. Leave the full wave and grounding margin to the coast.
          if (Math.abs(bend) < .8) continue
          const floor = sea + 40 + .25 * Math.abs(bend)
          for (let k = a; k <= c; k += stride)
            if (Math.min(p[k * 3 + 1], p[(k + step) * 3 + 1]) < floor) continue squares
          // Keep all triangles in their original row. If it is full,
          // preserve the entire unmodified square and all its edges.
          if (transpose) {
            if (used[i] + n > free) continue
          } else for (let k = j; k < j + n; k++) if (used[k] === free) continue squares
          if (!points && !had) border(indices, true)
          changed ??= new Uint32Array(span * free)
          saved ??= new Float32Array(span * free * 32)
          let upper = a + step
          for (let k = 0; k < n; k++) {
            const l = a + k * stride, r = l + stride
            const lower = k + 1 === n ? r : cross(h, r, r + step, 1 - (k + 1) / n, bend)
            const row = transpose ? i : j + k, column = transpose ? j + k : i
            const slot = used[row]++, extra = row * rows + slot + (slot < rim ? 0 : span)
            const cell = row * rows + column
            changed[cells++] = (extra << 16) | cell
            // Retain one triangle at each original corner and place up
            // to two triangles between them, preserving the winding.
            const at = 6 * cell, add = 6 * extra, swap = transpose ? 1 : 0
            indices[at + 1 + swap] = upper
            indices[at + 3 + swap] = lower
            if (k + 1 < n) {
              indices[add] = upper
              indices[add + 1 + swap] = lower
              indices[add + 2 - swap] = r
            }
            if (k) {
              indices[add + 3] = upper
              indices[add + 4 + swap] = l + step
              indices[add + 5 - swap] = lower
            }
            upper = lower
          }
        }
      }
    }
    if (had && !points) border(indices, false)
    return had || !!points
  }

  // A turn or zoom can expose the entire original window without a new
  // survey. Restore even inactive material channels before drawing it.
  function restore(h: Patch) {
    if (!points) return false
    for (let k = 0; k < points; k++) {
      const slot = spare(k)
      let offset = 32 * k
      for (let i = 0; i < fields.length; i++) {
        const field = h[fields[i]], width = widths[i]
        for (let c = 0; c < width; c++) field[slot * width + c] = saved[offset++]
      }
    }
    clear(h.indices)
    border(h.indices, false)
    return true
  }

  return { write, restore, get active() { return !!points } }
}

/** Sample the same split triangles for the camera. Landing and plant
 * placement keep the unmodified survey. */
export function faceHeight(
  h: Patch, i: number, j: number, u: number, v: number,
  ground: (x: number, z: number) => number | undefined, limits: number[], share: number,
) {
  const along = h.east[i + 1] - h.east[i] === 2
  if (!along && h.south[j + 1] - h.south[j] !== 2) return
  const a = side * j + i, b = a + (along ? 1 : side), c = a + (along ? side : 1)
  const offset = 6 * (rows * j + i) + (along ? 1 : 2)
  const top = h.indices[offset], bottom = h.indices[offset + 2]
  if (top === b && bottom === c) return
  const p = h.position, axis = along ? 0 : 2, x = along ? u : v, z = along ? v : u
  const t = (p[3 * top + axis] - p[3 * a + axis]) * .5
  const s = (p[3 * bottom + axis] - p[3 * a + axis]) * .5
  const at = (k: number) => patchHeight(p[3 * k + 1], ground, p[3 * k], p[3 * k + 2], limits, share)
  const edge = t * (1 - z) + s * z
  if (x <= edge) {
    if (!s || x <= t * (1 - z)) {
      const q = x / t
      return at(a) * (1 - q - z) + at(top) * q + at(c) * z
    }
    const q = (x - t * (1 - z)) / s
    return at(top) * (1 - z) + at(c) * (z - q) + at(bottom) * q
  }
  if (t < 1 && x < 1 - z + s * z) {
    const q = (x - edge) / (1 - t)
    return at(top) * (1 - z - q) + at(bottom) * z + at(b) * q
  }
  const q = (x - 1 + z - s * z) / (1 - s)
  return at(b) * (1 - z) + at(bottom) * (z - q) + at(a + side + 1) * q
}
