import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { stock } from '../../urban/terminal/profiles'
import { type Coating, type V, X, Y, Z } from '../../vessel/geometry'

const deck = metal.footway(0x71736e)
const sill = metal.turned(0x798180)
const shoe = metal.carbon(0x303337)
const tread = metal.tactile(0xb48b43)
const signs = [-1, 1]
export const bay = 10

// A folded slab from the centre outwards. Pair each upper fold with its
// lower return so that even the recessed soffits close at both cut ends.
type Fold = [x: number, bottom: number, top: number, under: Coating, over: Coating]
function slab(g: Works, folds: Fold[], edge: Coating) {
  const t = g.g
  for (const h of signs) {
    const at = (i: number, y: 1 | 2, z: number): V => [h * folds[i][0], folds[i][y], z]
    const n = folds.length - 1
    for (let i = 0; i < n; i++) {
      const j = i + 1
      for (const z of [-5, 5])
        t.face([at(i, 1, z), at(j, 1, z), at(j, 2, z), at(i, 2, z)], edge, [0, 0, z])
      t.face([at(i, 1, -5), at(j, 1, -5), at(j, 1, 5), at(i, 1, 5)], folds[i][3], [0, -1, 0])
      t.face([at(i, 2, -5), at(j, 2, -5), at(j, 2, 5), at(i, 2, 5)], folds[i][4], Y)
    }
    t.face([at(n, 1, -5), at(n, 1, 5), at(n, 2, 5), at(n, 2, -5)], edge, [h, 0, 0])
  }
}

// Ten nominal metres per splice. Field fitting varies the length, never
// the width, the floor, the shoulder height or the weather seal.
export function span(g: Works, theme: PortTheme, lod: number) {
  const { dark, frame, rib, flank, trim, glass } = stock[theme], t = g.g
  const ice = theme === 'ice', rain = theme === 'alpine', fine = lod === 2
  const wall = ice ? metal.glass(0x273b45) : glass
  const apex = ice ? 6.16 : rain ? 5.62 : 5.27
  if (!lod) {
    t.loft(frame, [[-5, 4.42, 1.17, .76], [5, 4.42, 1.17, .76]], [0, -1.17, 0], [Z, X, Y])
    const cap = (apex - 3.72) / 2
    t.loft(rib, [[-5, 4.46, cap, .59], [5, 4.46, cap, .59]], [0, apex - cap, 0], [Z, X, Y])
  } else {
    slab(g, [
      [0, -1.61, 0, dark, deck],
      [2.18, -1.61, 0, frame, deck],
      [2.91, -2.34, 0, rib, deck],
      [3.66, -2.34, 0, frame, shoe],
      [4.42, -1.58, -.76, dark, frame],
    ], frame)
    slab(g, [
      [0, 4.29, apex, dark, ice ? rib : frame],
      [2.76, 4.29, ice ? 5.63 : apex, frame, rib],
      [3.33, 3.72, ice ? 5.06 : apex, dark, rain ? frame : flank],
      [4.46, 3.72, ice ? 4.67 : apex - .41, frame, frame],
    ], frame)
    if (ice) {
      // Bolted heat tape follows each insulated roof joint.
      for (const h of signs) {
        t.beam(dark, [h * .21, 6.108, -4.54], [h * 2.85, 5.604, -4.54], .14, .29)
        t.beam(sill, [h * .23, 6.174, -4.54], [h * 2.86, 5.671, -4.54], .074, .163)
      }
    } else if (rain) {
      // The outer drains are continuous, the inspection lid floats.
      t.loft(dark, [[5.604, 1.41, 4.72, .37], [5.81, 1.21, 4.52, .31]], [0, 0, 0], [Y, X, Z])
      t.loft(rib, [[5.794, 1.12, 4.41, .25], [5.93, .99, 4.28, .23]], [0, 0, 0], [Y, X, Z])
      if (fine) for (const z of [-3.29, 3.29]) t.box(frame, [0, 5.87, z], [2.51, .21, .23])
    } else {
      // Shield the roof intake behind a clinker deflector. The louvers
      // stay below the edge that takes the first blast of sand.
      t.loft(dark, [[5.25, 2.46, 4.55, .71], [5.59, 2.12, 4.21, .56]], [0, 0, 0], [Y, X, Z])
      t.loft(rib, [[5.58, 1.92, 3.91, .43], [5.88, 1.62, 3.61, .37]], [0, 0, 0], [Y, X, Z])
      t.box(shoe, [.04, 5.88, -1.51], [2.85, .12, 3.28])
      for (let i = 0; i < (fine ? 6 : 3); i++)
        t.box(sill, [.04, 5.96, -2.75 + i * (fine ? .49 : 1.1)], [2.55, .124, fine ? .18 : .37])
      if (fine) for (const h of signs) t.box(frame, [h * 1.26, 5.91, 1.98], [.144, .085, 2.59])
    }
  }
  for (const h of signs) {
    // The exposed rain truss stops at a hip rail. Frost and dust
    // sections are sealed, with the pane set behind an impact belt.
    const waist = ice ? 1.34 : rain ? 1.17 : .89
    const x = h * 3.49
    if (!lod && !rain) {
      t.box(wall, [x, 1.86, 0], [.23, 3.72, bay])
      t.box(ice ? frame : flank, [h * 3.98, ice ? 1.05 : 3.48, 0], [.87, ice ? 1.03 : 1.09, 9.93])
      continue
    }
    t.box(rain ? frame : rib, [x, waist * .5, 0], [.34, waist, bay])
    if (!rain) t.box(wall, [x, (3.72 + waist) * .5, 0], [.19, 3.72 - waist, bay])
    if (rain) {
      t.beam(frame, [h * 3.77, -.35, -4.32], [h * 3.77, 4.1, .13], .48, .54)
      t.beam(frame, [h * 3.75, 4.11, .1], [h * 3.75, -.36, 4.56], .52, .46)
    } else if (ice) {
      t.loft(frame, [[-4.901, .36, .39, .13], [4.901, .36, .39, .13]], [3.99 * h, 1.05, 0], [Z, X, Y])
    } else {
      t.loft(flank, [[-4.91, .46, .52, .21], [4.91, .46, .52, .21]], [3.99 * h, 3.52, 0], [Z, X, Y])
    }
    if (!lod) continue
    // A shear plate at the fixed end, slip joint at the floating end.
    for (const z of [-4.65, 4.68]) {
      const f = z < 0
      t.loft(f ? frame : dark, [
        [-1.58, .49, .28, .11], [.11, .49, .28, .11],
        [.4, .31, .27, .1], [3.29, .31, .27, .1],
        [3.54, .48, .28, .11], [4.39, .48, .28, .11],
      ], [h * 3.962, 0, z], [Y, X, Z])
      t.box(f ? rib : shoe, [h * 4.24, 1.85, z], [.14, 2.55, .32])
    }
    if (ice) {
      for (const z of [-2.9, -.57, 1.76]) {
        t.loft(frame, [[.18, .32, .19, .08], [3.92, .32, .19, .08]], [h * 3.86, 0, z], [Y, X, Z])
        if (fine) t.box(sill, [h * 4.19, 2.56, z], [.085, 1.97, .15], .018)
      }
      t.box(dark, [h * 3.04, 5.4, 0], [.34, .27, 9.73])
      t.box(trim, [h * 3.07, 5.53, 0], [.15, .11, 9.55])
    } else if (rain) {
      t.box(sill, [h * 3.72, 1.19, 0], [.31, .14, 9.88])
      t.box(trim, [h * 3.66, 4.73, 0], [.15, 1.03, 9.85])
      t.box(frame, [h * 3.68, 5.32, 0], [.39, .34, 9.9])
      if (fine) for (const z of [-2.35, 2.35])
        t.beam(sill, [h * 3.53, .82, z], [h * 3.53, 4.09, z], .115, .14)
    } else {
      t.box(frame, [h * 3.67, 1.04, 0], [.22, .47, 9.813])
      for (const z of [-2.82, 2.76])
        t.beam(dark, [3.76 * h, .82, z], [3.76 * h, 3.37, z + h * .42], .29, .34)
      for (const y of [2.39, 2.79])
        t.beam(rib, [3.61 * h, y, -4.52], [3.61 * h, y, 4.52], .145, .71)
      if (fine) for (let i = -2; i <= 2; i++)
        t.beam(frame, [h * 3.66, 2.13, i * 1.53], [h * 4.26, 2.73, i * 1.53], .16, .14)
    }
    // The bottom cable trough and a conductive braid live under the
    // walking surface. The two expand separately at the splice.
    t.box(dark, [h * 3.16, -2.42, 0], [.49, .24, 9.81])
    t.box(sill, [h * 3.18, -2.54, 0], [.27, .1, 9.54])
    if (!fine) continue
    t.box(tread, [h * 2.63, .008, 0], [.24, .016, 9.87])
    t.box(sill, [h * 3.06, 1.07, 0], [.086, .1, 9.96], .018)
    for (const z of [-4.18, -.07, 4.18]) {
      t.box(frame, [h * 3.237, 1.025, z], [.435, .082, .117])
      if (!ice) t.box(frame, [h * 3.41, .906, z], [.09, .299, .161])
      t.box(frame, [h * 3.17, -2.47, z + .18], [.62, .43, .26])
    }
    for (const z of [-4.65, 4.68]) {
      t.box(sill, [h * 4.39, -.85, z], [.24, 1.42, .24], .037)
      for (const y of [-1.32, -.42]) t.box(shoe, [h * 4.504, y, z], [.063, .129, .146])
    }
  }
}
