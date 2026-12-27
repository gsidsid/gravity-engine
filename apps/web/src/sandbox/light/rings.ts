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

// gridCells stores one complete centre, followed by identical annuli.
// The probe can therefore draw a prefix of the ordinary index buffer
// and address the same length of the outer end of the places array.
const hole = across / 2 - 6
export function bankCount(first: number) {
  return 6 * (across ** 2 + (rings - first - 1) * (across ** 2 - hole ** 2))
}

// Scale on a 90 degree cube face. Even the nearest snow must fit the
// selected step inside a reflection texel. Never thin the eye or shadow.
export function bankStart(pixels: number, clearance: number) {
  if (!(pixels > 0 && clearance > 0)) return 0
  let first = 0
  while (first + 1 < rings && finest * 2 ** (first + 1) * pixels <= 2 * clearance) first++
  return first
}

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
