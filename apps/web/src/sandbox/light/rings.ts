// The nested grids that carry deep snow. Kept apart from the renderer so that
// they run in a plain test.
import { forms } from '../view/forms.ts'
import foundations from '../urban/admiralty/foundations.json' with { type: 'json' }

/** Cells across one grid, a multiple of eight, and how many grids there are. */
export const across = 192
export const rings = 5
/** Snow thinner than this, in metres, is a relief and not part of the mesh. */
export const sinks = 0.05
/** Smallest cell in metres, close to the ground. */
export const finest = 0.125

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
    indices: number[] = []
  let k = 0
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
        if (r && Math.max(x, z) < half / 2 - 3) continue
        const a = (r * side + j) * side + i
        indices.push(a, a + side, a + 1, a + 1, a + side, a + side + 1)
      }
  return { positions, indices: new Uint32Array(indices) }
}

/** The outer rim already exceeds the 147 m bed. Keep the same tessellation
 * through climbs and dives, without doubling every cell at one altitude. */
export function ringPlaces(x: number, _y: number, z: number) {
  const out: number[] = []
  for (let r = 0; r < rings; r++) {
    const cell = finest * 2 ** r,
      snap = 2 * cell
    out.push(Math.round(x / snap) * snap, Math.round(z / snap) * snap, cell, (cell * across) / 2)
  }
  return out
}
