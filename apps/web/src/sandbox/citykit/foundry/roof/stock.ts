import type { PortTheme } from '../../../berths/reserve'
import type { Works } from '../../../port/kit'
import { metal, milled } from '../../../port/metalwork.ts'
import { X, Y, Z, type Axes, type V } from '../../../vessel/geometry.ts'
import { socketHead } from '../form.ts'
import { palette } from '../../asset.ts'

export const up: Axes = [Y, Z, X]
export const front: Axes = [Z, X, Y]
export const sides = [-1, 1]
export const rubber = metal.elastic(0x1b2125)
export const steel = metal.satin(0x89857a)
export const bright = metal.turned(0x848783)
export const bone = metal.ceramic(0xd7d2ba)
export const black = metal.carbon(0x282e31)
export const enamel = metal.enamel(0xb04c30)
export const caution = metal.amber(0xe6a038)

export function plant(w: Works, theme: PortTheme, fine: boolean) {
  const industry =
    theme === 'ice'
      ? {
          panel: metal.ceramic(0xbac5c6),
          frame: metal.satin(0x52606c),
          trim: metal.turned(0xa6b3b4),
          accent: metal.amber(0xc67439),
        }
      : theme === 'badlands'
        ? {
            panel: metal.ceramic(0x986548),
            frame: metal.carbon(0x453d39),
            trim: metal.satin(0xb49072),
            accent: metal.enamel(0xd3a44a),
          }
        : {
            panel: metal.enamel(0x405c54),
            frame: metal.carbon(0x333e41),
            trim: metal.turned(0xa58b66),
            accent: metal.enamel(0xc1573b),
          }
  return {
    g: w.g,
    theme,
    fine,
    ...palette(theme),
    ...industry,
    glass: metal.glass(0x426066),
    n: fine ? 24 : 8,
  }
}
export type Plant = ReturnType<typeof plant>

// Rear hose termination with a captive blank. The socket is on the face
// of the blank, not the surround. Its gasket stays on when the line is removed.
export function port(p: Plant, x: number, y: number, z: number, end: number, r: number) {
  const { g, fine, n, trim, frame } = p
  const center: V = [x, y, z]
  g.pipe(frame, [x, y, z + 0.04], [x, y, end], r, n)
  // Leave a recessed, field-replaceable ring around the locating pilot.
  // Only the pilot and outer shoulder touch the flange datum.
  g.band(trim, center, 0, 0.076, 1.57 * r, 0.96 * r, 0, n, front)
  g.band(steel, center, 0, 0.052, 0.754 * r, 0, 0.008, n, front)
  g.band(rubber, center, 0.01, 0.044, 1.073 * r, 0.628 * r, 0, n, front)
  if (!fine) return
  g.band(steel, center, 0.002, 0.026, 0.924 * r, 0.862 * r, 0.002, n, front)
  g.band(rubber, center, 0.064, 0.106, 1.26 * r, 0, 0, n, front)
  g.band(bright, center, 0.103, 0.194, 1.1 * r, 0, 0.01, n, front)
  g.band(steel, center, 0.147, 0.215, 1.22 * r, 1.03 * r, 0.009, n, front)
  // Keep bolt heads inside the specified rear face so the union still
  // registers directly on the mating flange.
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4,
      u = x + Math.cos(a) * r * 1.411,
      v = y + Math.sin(a) * r * 1.411
    g.pipe(black, [u, v, z + 0.063], [u, v, z + 0.092], 0.115 * r, 6)
    socketHead(g, [u, v, z + 0.092], Z, 0.101 * r)
  }
}

export function isolator(p: Plant, x: number, z: number, r: number) {
  const { g, n, trim, fine } = p
  const at: V = [x, 0, z]
  g.band(rubber, at, 0, 0.072, r, 0, 0, n, up)
  g.band(trim, at, 0.061, 0.152, r * 0.86, 0, fine ? 0.018 : 0, n, up)
  if (fine) {
    g.band(black, at, 0.099, 0.126, r * 0.905, r * 0.824, 0, n, up)
    g.band(steel, at, 0.046, 0.064, r * 1.018, r * 0.972, 0, n, up)
  }
}

// Gloved quarter-turn isolator with a captive escutcheon, detent stops
// and a stout removable key. Red exposed at the keyed end.
export function breaker(p: Plant, x: number, y: number, z: number) {
  const { g, seam, accent, signal, fine } = p
  if (!fine) {
    g.box(seam, [x, y, z], [0.187, 0.22, 0.061])
    g.pipe(accent, [x, y - 0.016, z + 0.021], [x, y - 0.016, z + 0.064], 0.068, 8)
    g.box(signal, [x, y + 0.075, z + 0.03], [0.087, 0.017, 0.019])
    return
  }
  milled(g, seam, [x, y, z], 0.192, 0.22, 0.059, 0.019, 0.006, 2)
  const at: V = [x, y - 0.015, z]
  g.band(steel, at, 0.027, 0.04, 0.076, 0, 0.003, 16, front)
  g.band(rubber, at, 0.039, 0.054, 0.065, 0, 0.005, 16, front)
  g.band(accent, at, 0.051, 0.066, 0.042, 0, 0.003, 16, front)
  g.beam(
    accent,
    [x - 0.034, y + 0.019, z + 0.062],
    [x + 0.035, y - 0.056, z + 0.081],
    0.027,
    0.039,
    0.004,
  )
  g.pipe(black, [x, y - 0.015, z + 0.062], [x, y - 0.015, z + 0.088], 0.016, 6)
  g.box(signal, [x - 0.021, y + 0.078, z + 0.03], [0.046, 0.013, 0.009])
  for (const s of sides)
    for (const t of sides)
      g.pipe(
        bright,
        [x + 0.078 * s, y + 0.091 * t, z + 0.027],
        [x + 0.078 * s, y + 0.091 * t, z + 0.036],
        0.006,
        6,
      )
}
