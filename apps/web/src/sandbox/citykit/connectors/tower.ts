import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { stock } from '../../urban/terminal/profiles'
import { X, Y, Z } from '../../vessel/geometry'
import { half } from './survey'

const sides = [-1, 1]
const iron = metal.satin(0x646965)
const joint = metal.elastic(0x1c2022)
const cast = metal.carbon(0x373d40)
const latch = metal.optic(0xffad4b)
const access = metal.grate(0x505959)
export const pit = 3.57
export const crown = 6.18
export const stage = 22

// The same caisson receives the bottom and top bridges on opposite
// faces. Local -Z is the arrival end. Shaft travel begins at the flat
// bearing on the cap, never inside a scaled doorway.
export function dock(g: Works, theme: PortTheme, lod: number, upper = false) {
  const { frame, dark, rib, glass, trim, flank } = stock[theme], t = g.g
  const ice = theme === 'ice', dust = theme === 'badlands', fine = lod === 2
  t.loft(frame, [[-half, 4.46, pit / 2, .78], [half, 4.46, pit / 2, .78]], [0, -pit / 2, 0], [Z, X, Y])
  t.loft(dust ? rib : frame, [[-half, 4.43, .98, .55], [half, 4.43, .98, .55]], [0, crown - .98, 0], [Z, X, Y])
  t.loft(dark, [[0, 3.95, 2.55, .67], [4.22, 3.95, 2.55, .67]], [0, 0, .94], [Y, X, Z])
  for (const h of sides) {
    t.box(rib, [h * 3.58, 2.127, -2.25], [1.16, 4.32, 2.77])
    if (!lod) continue
    const edge = h * 3.67
    // Exhaust returns on the lee side, insulated switch cupboards on
    // the snow line, open service ladders over the alpine drain racks.
    t.loft(ice ? rib : frame, [
      [-2.86, .69, 1.44, .37], [-2.25, .81, 2.05, .46],
      [3.67, .81, 2.05, .46], [4.43, .76, 1.29, .39],
    ], [edge, 0, .96], [Y, X, Z])
    if (dust) {
      t.box(joint, [h * 4.485, 1.19, .95], [.065, 3.97, 2.58])
      for (let j = 0; j < (fine ? 8 : 4); j++) {
        const y = 2.87 - j * (fine ? .46 : .91)
        t.box(j % 4 ? iron : flank, [h * 4.52, y, .94], [.048, fine ? .14 : .27, 2.35])
      }
    } else if (ice) {
      t.box(flank, [h * 4.41, 1.18, 1.03], [.21, 3.75, 2.41], .078)
      for (const z of [.07, 1.99]) t.box(dark, [h * 4.51, 1.19, z], [.056, 2.99, .093])
    } else {
      for (const z of [-.07, 1.99]) t.box(iron, [h * 4.47, 1.06, z], [.12, 4.53, .13])
      for (let i = -1; i <= 2; i++) t.box(dark, [h * 4.48, i + .53, .96], [.116, .11, 2.04])
    }
    // Recessed door pair with raised tracks, strike faces, a small
    // occupancy indicator and a deep inspection window in each leaf.
    t.box(iron, [h * 1.012, 1.78, -1.65], [1.96, 3.53, .13])
    t.box(frame, [h * 2.29, 1.85, -1.72], [.47, 3.759, .36])
    t.box(glass, [h * 1.14, 2.14, -1.745], [.75, 1.04, .115])
    t.box(dark, [h * 2.285, 1.27, -1.913], [.29, .64, .075])
    t.box(latch, [h * 2.285, 1.47, -1.96], [.154, .058, .036])
    t.loft(frame, [[-2.4, .39, .39, .11], [5.41, .39, .39, .11]], [h * 3.93, 0, -2.97], [Y, X, Z])
    if (!fine) continue
    t.box(joint, [h * .134, 1.8, -1.718], [.078, 3.429, .035])
    t.box(trim, [h * 1.026, .39, -1.728], [1.46, .123, .043])
    t.box(iron, [h * 2.285, 1.21, -1.959], [.17, .21, .038])
    t.box(joint, [h * 3.19, 1.22, -3.604], [.23, 1.21, .072], .019)
    for (const y of [-1.61, 3.07, 4.68]) {
      t.box(iron, [h * 4.38, y, -2.97], [.24, .55, .84])
      for (const e of sides) t.box(joint, [h * 4.493, y, -2.97 + e * .25], [.084, .157, .157])
    }
    for (const k of sides) {
      t.box(dark, [h * 2.67, -.11, k * 3.49], [1.02, .29, .22])
      t.box(iron, [h * 2.67, .039, k * 3.49], [.89, .044, .12])
    }
  }
  if (!lod) return
  if (upper) {
    // An upper service hatch can lift out between the bolted runners.
    // The lower station carries a shaft instead of a false rooftop vent.
    t.loft(dark, [[6.155, 3.39, 3.22, .59], [6.231, 3.31, 3.14, .57]], [0, 0, 0], [Y, X, Z])
    t.loft(ice ? flank : rib, [[6.224, 2.16, 2.86, .45], [6.275, 2.11, 2.81, .42]], [0, 0, 0], [Y, X, Z])
    for (const h of sides) {
      t.box(iron, [h * 2.79, 6.254, .04], [.24, .123, 5.68])
      t.box(dark, [h * .93, 6.274, -.47], [1.43, .039, 3.74])
      if (fine) {
        for (const z of [-2.13, 2.13])
          t.box(cast, [h * 2.31, 6.28, z], [.744, .066, .25])
        for (let i = 0; i < 5; i++)
          t.box(dust ? iron : frame, [h * .93, 6.295, -1.93 + i * .72], [1.27, .036, .18])
      }
    }
  }
  t.box(frame, [0, 3.91, -1.76], [5.41, .57, .49])
  t.box(joint, [0, 3.86, -2.013], [3.65, .25, .056])
  t.box(trim, [0, 3.88, -2.038], [1.77, .09, .044])
  t.box(access, [0, .014, -2.18], [4.11, .028, .43])
  t.box(dark, [0, 1.93, 3.46], [5.91, 3.39, .29])
  t.box(ice ? flank : rib, [0, 1.89, 3.57], [5.34, 2.85, .13], .035)
  if (fine) {
    for (const x of [-1.74, -.38, 1.72]) t.box(cast, [x, 1.87, 3.626], [.123, 2.49, .026])
    t.box(joint, [0, 3.01, 3.631], [2.19, .121, .017])
  }
}

// The extrusion between collars is never visible through the door. The
// long axis is the only scaled axis. Its two 7.28 m bearing faces carry
// the side stays and the plumb guide rails are visible through the fins.
export function shaft(g: Works, theme: PortTheme, lod: number) {
  const { dark, frame, flank, rib, glass } = stock[theme], t = g.g
  const ice = theme === 'ice', dust = theme === 'badlands'
  const a = stage / 2
  if (!lod) {
    t.loft(dark, [[-a, 3.82, half, .79], [a, 3.82, half, .79]], [0, 0, 0], [Y, X, Z])
    for (const h of sides) t.box(dust ? rib : flank, [h * 4.04, 0, -.28], [.93, stage - .01, 2.28])
    return
  }
  t.loft(ice ? frame : dark, [[-a, 3.82, 3.08, .64], [a, 3.82, 3.08, .64]], [0, 0, 0], [Y, X, Z])
  for (const h of sides) {
    for (const e of sides) {
      // Steel jambs carry the braces. Between them a recessed band of
      // heat exchanger louvers breaks the vertical concrete run.
      t.box(frame, [h * 2.62, 0, e * 3.29], [1.57, stage - .021, .7])
    }
    t.loft(dust ? rib : flank, [[-a + .04, .52, 1.32, .31], [a - .04, .52, 1.32, .31]], [h * 3.98, 0, -.28], [Y, X, Z])
    t.box(dark, [0, 0, h * 3.124], [3.79, stage - .22, .21])
    t.box(ice ? rib : cast, [0, a - 1.2, h * 3.28], [4.13, 1.42, .46])
    t.box(iron, [dust ? .91 : -.98, -.9, h * 3.29], [.31, 19.2, .26])
    if (lod === 2) for (let i = 0; i < 4; i++)
      t.box(dust ? flank : frame, [0, a - .6 - i * .34, h * 3.52], [3.48, .129, .098])
    t.box(iron, [h * 3.97, 0, 2.18], [.51, stage - .13, .33])
    t.box(dark, [h * 4.19, 0, 2.19], [.14, stage - .45, .19])
    t.box(ice ? rib : cast, [h * 4.48, 0, -.29], [.122, stage - .62, 1.53])
    t.box(glass, [h * 4.527, -.65, -.31], [.038, stage - 2.43, .68])
    t.loft(rib, [
      [a - 1.48, .61, 2.09, .37], [a - 1.04, .61, 2.53, .47],
      [a - .26, .61, 2.53, .47], [a - .11, .56, 2.38, .41],
    ], [h * 3.91, 0, .17], [Y, X, Z])
    if (dust) {
      t.beam(flank, [h * 3.98, a - 1.14, -2.07], [h * 3.98, a - 4.22, 1.01], .46, .57)
      t.box(frame, [h * 3.81, -1.28, -2.38], [.42, 18.14, .57])
    } else if (ice) {
      t.box(rib, [h * 3.74, -.14, -2.26], [.37, stage - .51, 1.11])
      t.box(iron, [h * 3.92, -1.43, -2.18], [.15, stage - 3.43, .19])
    } else {
      for (const e of sides) t.beam(frame, [h * 3.82, e * 4.76, -2.39], [h * 3.82, e * 8.2, 1.05], .39, .38)
    }
    if (lod < 2) continue
    for (let i = 0; i < 4; i++) {
      const y = -8.87 + i * 5.26
      t.box(frame, [h * 4.11, y, 1.59], [.46, .39, 1.92])
      t.box(iron, [h * 4.34, y, 2.18], [.096, .22, .26])
      t.box(joint, [h * 4.48, y, -.29], [.094, .123, 1.74])
    }
  }
}

// Two independent box girders with a maintenance tray between. The
// centre remains open below the tray, avoiding a full-height ribbon wall.
export function stay(g: Works, theme: PortTheme, lod: number) {
  const { dark, frame, rib, flank } = stock[theme], t = g.g
  for (const h of sides) {
    const x = h * 2.7
    if (!lod) {
      t.box(frame, [x, 0, 0], [1.74, 2.77, 10])
      continue
    }
    t.loft(frame, [[-5, .87, 1.4, .43], [5, .87, 1.4, .43]], [x, 0, 0], [Z, X, Y])
    t.box(rib, [x, 1.42, 0], [1.15, .33, 9.78])
    t.box(dark, [x, -1.43, 0], [1.23, .33, 9.72])
    if (lod === 2) for (const z of [-4.67, -.23, 4.67]) {
      t.box(flank, [h * 3.58, 0, z], [.32, 2.19, .31])
      t.box(iron, [h * 3.76, 0, z], [.11, 1.26, .17])
    }
  }
  t.box(access, [0, .99, 0], [3.89, .25, 9.97])
}
