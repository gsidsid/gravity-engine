// The nested grids that carry deep snow. Kept apart from the renderer so that
// they run in a plain test.
import { stays } from '../view/detail.ts'
import { forms } from '../view/forms.ts'
import foundations from '../urban/admiralty/foundations.json' with { type: 'json' }

/** Cells across one grid, a multiple of eight, and how many grids there are. */
export const across = 192
export const rings = 5
/** Snow thinner than this, in metres, is a relief and not part of the mesh. */
export const sinks = 0.05
/** Smallest cell in metres, close to the ground. */
export const finest = 0.125

// gridCells stores one complete centre, followed by identical annuli.
// The probe can therefore draw a prefix of the ordinary index buffer
// and address the same length of the outer end of the places array.
const hole = across / 2 - 6
export function bankCount(first: number) {
  return 6 * (across ** 2 + (rings - first - 1) * (across ** 2 - hole ** 2))
}

// Scale on a 90 degree cube face. Even the nearest snow must fit the
// selected step inside a reflection texel.
export function bankStart(pixels: number, clearance: number) {
  if (!(pixels > 0 && clearance > 0)) return 0
  let first = 0
  while (first + 1 < rings && finest * 2 ** (first + 1) * pixels <= 2 * clearance) first++
  return first
}

// A continuous level for the viewing camera. Before retiring a grid,
// move its odd vertices onto the coarser lattice. The integer part selects
// the first complete grid. At full blend both meshes sample the same bed.
// Use the closest possible surface, even on a steeply banked approach.
export function bankLevel(eye: number, ceiling: number) {
  // A pair of cells determines the slope on either side of a crest.
  const clearance = Math.max(0, eye - ceiling, -sinks - eye)
  let level = 0
  for (let r = 1; r < rings; r++) {
    const merge = 1 - stays(2 * finest * 2 ** r, clearance)
    level += merge
    if (merge < 1) break
  }
  return level
}

// Half a snap of travel beyond the grid edge on each side.
export const bankExtent = (across / 2 + 1) * finest * 2 ** (rings - 1)

// Metres across a wind lip and a bank. The last geometry sinks into the
// surface relief before that relief itself gives way to distant streaks.
export const windSize = { near: 1, wide: 3.2 }
export function bankReach(layer: keyof typeof windSize) {
  return forms.frost.span(0, windSize[layer])[1]
}
// The two upper pads have snow on top, hundreds of metres above the
// ploughed lanes. Keep sheets ready while approaching either from any side.
export function bedClearance(eye: { x: number; y: number; z: number }, yard: number) {
  const [x, z, height, c, s] = foundations.ice.axis
  const ground = Math.abs(eye.y)
  if (yard <= .5) return ground
  const along = s * (eye.x - x) + c * (eye.z - z)
  const across = c * (eye.x - x) - s * (eye.z - z)
  return Math.abs(across) < 600 && Math.abs(along - 356) < 450 ? Math.min(ground, Math.abs(eye.y - height)) : ground
}

/** Vertices as steps from the middle and the number of the grid. */
export function gridCells() {
  const side = across + 1,
    half = across / 2,
    positions = new Float32Array(rings * side * side * 3),
    indices = new Uint32Array(bankCount(0))
  let k = 0, t = 0
  for (let r = 0; r < rings; r++)
    for (let j = 0; j < side; j++)
      for (let i = 0; i < side; i++) {
        positions[k++] = i - half
        positions[k++] = j - half
        positions[k++] = r
        if (i === across || j === across) continue
        // The next finer grid covers the middle, but not to the last cell.
        const x = Math.abs(i + 0.5 - half),
          z = Math.abs(j + 0.5 - half)
        if (r && Math.max(x, z) < hole / 2) continue
        const a = (r * side + j) * side + i
        indices[t++] = a
        indices[t++] = a + side
        indices[t++] = a + 1
        indices[t++] = a + 1
        indices[t++] = a + side
        indices[t++] = a + side + 1
      }
  return { positions, indices }
}

/** All levels use the same snaps in flight, reflection and close inspection. */
export function ringPlaces(x: number, _y: number, z: number) {
  const out: number[] = []
  for (let r = 0; r < rings; r++) {
    const cell = finest * 2 ** r,
      snap = 2 * cell
    out.push(Math.round(x / snap) * snap, Math.round(z / snap) * snap, cell, (cell * across) / 2)
  }
  return out
}
