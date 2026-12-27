import { type Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import { metal } from '../../port/metalwork'
import { type Coating, Y } from '../../vessel/geometry'
import { stock } from '../terminal/profiles'
import { first, pitch } from './timetable'

const tar = metal.asphalt(0x383d40)
const track = metal.wheelpath(0x34393c)
const bone = metal.stripe(0xe2dcca)
const straw = metal.stripe(0xe5b040)
const rail = metal.satin(0x777f80)
const black = metal.elastic(0x222626)
const cat = metal.optic(0xffcc81)
const silver = metal.optic(0xc3ecff)

/** Open-ended constant sections. A single transverse cut shared by
 * neighbouring slices keeps all the edges watertight in a skew bend. */
export function deck(g: Works, theme: PortTheme, lod: number, open = 0) {
  const t = stock[theme],
    b = g.g
  function ribbon(m: Coating, z: number, y: number, v: number, h: number, nz: number, ny: number) {
    b.face(
      [
        [-18, y, z],
        [18, y, z],
        [18, h, v],
        [-18, h, v],
      ],
      m,
      [0, ny, nz],
    )
  }
  // Each wearing course is a single flush layer. The varying widths
  // are shared by both adjoining materials so no decal can lift off a
  // graded road, blink out at distance, or shadow its own asphalt.
  function surface(side: number, merge: boolean) {
    let edge = .44
    const band = (to: number, m: Coating) => {
      ribbon(m, side * edge, 0, side * to, 0, 0, 1)
      edge = to
    }
    const pieces = (to: number, draw: (put: (end: number, m: Coating) => void) => void) => {
      let from = -18
      draw((end, m) => {
        b.face([
          [from, 0, side * edge], [end, 0, side * edge],
          [end, 0, side * to], [from, 0, side * to],
        ], m, Y)
        from = end
      })
      edge = to
    }
    band(.597, tar)
    band(.763, straw)
    if (lod) for (let k = 0; k < 3; k++) {
      const center = first + k * pitch
      if (lod > 1) for (const d of [-.84, .84]) {
        band(center + d - .235, tar)
        band(center + d + .235, track)
      }
      if (k === 2) continue
      const line = center + pitch * .5
      band(line - .074, tar)
      pieces(line + .074, put => {
        for (const x of [-12, 0, 12]) {
          put(x - 1.82, tar)
          put(x + 1.82, bone)
        }
        put(18, tar)
      })
    }
    if (merge) {
      band(12.4, tar)
      return
    }
    band(11.749, tar)
    band(11.931, bone)
    if (lod > 1) {
      band(12.097, tar)
      pieces(12.323, put => {
        // The polar return has a heated collector in two halves.
        // The quarry uses coarse screens, the wet belt finer combs.
        const n = theme === 'ice' ? 2 : theme === 'badlands' ? 4 : 7
        const step = .84 / n
        for (const x of [-16, -8, 0, 8, 16]) {
          put(x - .42, black)
          for (let i = 0; i < n; i++) {
            const a = x - .42 + step * i
            put(a + .19 * step, rail)
            put(a + .81 * step, black)
            put(a + step, rail)
          }
        }
        put(18, black)
      })
    }
    band(12.38, tar)
  }
  g.heatedFloor(() => {
    for (const a of [-1, 1]) {
      // The merge is open across its full length. The outer crash
      // rail keeps its original toe, cap and flare at both ends.
      const merge = open === a
      surface(a, merge)
      if (!merge) {
        if (lod) {
          ribbon(t.rib, a * 12.38, 0, a * 12.432, .261, -a, 0)
          ribbon(t.flank, a * 12.432, .261, a * 12.503, .332, -a, 1)
          ribbon(t.dark, a * 12.503, .332, a * 12.561, .39, -a, 1)
          ribbon(t.dark, a * 12.561, .39, a * 12.671, .936, -a, 0)
          ribbon(t.flank, a * 12.671, .936, a * 12.598, 1.009, -a, -1)
          ribbon(t.rib, a * 12.598, 1.009, a * 12.65, 1.34, -a, 0)
        } else ribbon(t.rib, a * 12.38, 0, a * 12.65, 1.34, -a, 0)
        ribbon(t.frame, a * 12.65, 1.34, a * 13.04, 1.34, 0, 1)
      }
      // Profile the trim into the outer web. On an open merge the
      // section shares the slope down from the exposed shoulder.
      const start = merge ? 12.4 : 13.04, head = merge ? 0 : 1.34
      if (lod) {
        const web = (fall: number) => (merge ? 12.4 + .64 * fall / .89 : 13.04)
        ribbon(t.flank, a * start, head, a * web(.263), -.263, a, 0)
        ribbon(t.dark, a * web(.263), -.263, a * (web(.275) + .012), -.275, a, 1)
        ribbon(rail, a * (web(.275) + .012), -.275, a * (web(.381) + .012), -.381, a, 0)
        ribbon(t.dark, a * (web(.381) + .012), -.381, a * (web(.422) + .013), -.422, a, 0)
        ribbon(t.trim, a * (web(.422) + .013), -.422, a * (web(.794) + .013), -.794, a, 0)
        ribbon(t.flank, a * (web(.794) + .013), -.794, a * 13.04, -.89, a, 0)
      } else ribbon(t.flank, a * start, head, a * 13.04, -.89, a, 0)
      ribbon(t.rib, a * 0.44, 0, a * 0.22, 1.05, a, 0)
      ribbon(t.dark, a * 0.22, 1.05, 0, 1.05, 0, 1)
      if (!lod) continue
      if (!merge) for (const x of [-9, 9]) {
        b.box(black, [x, 0.685, a * 12.583], [1.28, 0.267, 0.23])
        b.box(silver, [x, 0.69, a * 12.459], [1.023, 0.112, 0.051])
      }
      b.box(cat, [0, 0.766, a * 0.292], [0.34, 0.134, 0.043])
      if (lod < 2) continue
      if (!merge) for (let i = -16; i <= 16; i += 4) {
        // Cat's eyes at the tail of a bypass stripe, not at the seam.
        for (const dz of [-1, 1])
          b.box(bone, [i + 0.59 * dz, 0.008, a * 12.21], [0.111, 0.022, 0.18], 0.008)
        b.box(black, [i, 0.502, a * 13.067], [0.165, 1.55, 0.094])
        b.box(rail, [i, 0.6, a * 13.112], [0.117, 1.43, 0.102], 0.014)
      }
      for (let k = 0; k < 2; k++)
        for (let i = -11; i <= 13; i += 12) {
          const z = a * (first + (k + 0.5) * pitch)
          b.box(black, [i + 0.99, 0.018, z], [0.093, 0.036, 0.14], 0.009)
          b.box(silver, [i + 0.943, 0.024, z], [0.021, 0.022, 0.098])
        }
      if (merge) continue
      for (const x of [-12, 0, 12]) {
        b.box(black, [x, .653, a * 12.59], [.431, .541, .166], .041)
        b.box(rail, [x, .652, a * 12.511], [.259, .463, .074], .027)
        for (const y of [.514, .789])
          b.pipe(t.rib, [x, y, a * 12.493], [x, y, a * 12.451], .046, 6)
      }
    }
  })
  ribbon(t.dark, -7.45, -12.87, 7.45, -12.87, 0, -1)
  for (const a of [-1, 1]) {
    ribbon(t.dark, a * 13.04, -0.89, a * 11.84, -2.04, a, -1)
    ribbon(t.frame, a * 11.84, -2.04, a * 8.28, -3.15, a, -1)
    ribbon(t.dark, a * 8.28, -3.15, a * 7.45, -12.87, a, -1)
    if (theme === 'alpine') {
      // A folded soffit behind the white acoustic shell.
      ribbon(t.rib, 13.081 * a, -0.842, 12.566 * a, -2.334, a, -1)
      ribbon(t.dark, 12.566 * a, -2.334, 11.901 * a, -2.641, a, -1)
      ribbon(t.flank, 11.901 * a, -2.641, 10.303 * a, -2.377, a, -1)
    } else if (theme === 'ice') {
      // An insulated collecting duct directly below the scuppers.
      ribbon(t.rib, 11.698 * a, -2.032, 11.698 * a, -3.346, a, 0)
      ribbon(t.trim, 11.698 * a, -3.346, 11.279 * a, -3.81, a, -1)
      ribbon(t.frame, 11.279 * a, -3.81, 10.498 * a, -3.81, 0, -1)
      ribbon(t.dark, 10.498 * a, -3.81, 10.498 * a, -2.402, -a, 0)
    } else {
      ribbon(t.flank, 8.161 * a, -4.7, 8.83 * a, -5.95, a, 0)
      ribbon(t.trim, 8.83 * a, -5.95, 8.83 * a, -6.57, a, 0)
      ribbon(t.dark, 8.83 * a, -6.57, 7.928 * a, -6.78, 0, -1)
    }
    if (!lod) continue
    ribbon(t.rib, a * 9.24, -11.76, a * 9.24, -12.39, a, 0)
    ribbon(t.frame, a * 9.24, -12.39, a * 7.416, -12.62, a, -1)
    ribbon(t.frame, a * 9.24, -11.76, a * 7.575, -11.82, a, 1)
    // Opposed diagonals bear on the same nodes even at a curved joint.
    for (const i of [-1, 1]) {
      b.beam(t.rib, [0, -11.997, 8.65 * a], [i * 17.65, -2.4, a * 10.6], 0.69, 0.665)
      b.box(t.frame, [17.431 * i, -2.561, a * 10.621], [1.107, 0.991, 1.26])
      if (theme === 'ice') {
        b.box(t.frame, [9 * i, -2.867, 11.011 * a], [0.449, 2.147, 1.679])
        b.box(cat, [9 * i, -3.063, 11.858 * a], [0.25, 0.41, 0.034])
      } else if (theme === 'badlands') {
        b.beam(t.flank, [i * 17.34, -11.895, a * 8.226], [i * 0.862, -2.702, a * 9.362], 0.617, 0.44)
        b.box(t.flank, [i * 17.129, -11.404, a * 8.493], [1.712, 0.968, 1.235])
      } else {
        b.box(black, [7.23 * i, -2.512, 12.375 * a], [7.992, 0.241, 0.544])
        b.box(silver, [7.23 * i, -2.547, 12.654 * a], [7.331, 0.079, 0.033])
      }
      if (lod > 1) b.beam(t.frame, [0, -2.755, 9.09 * a], [i * 17.65, -12.03, a * 8.12], 0.31, 0.34)
    }
    b.box(t.frame, [0, -7.42, 8.53 * a], [0.946, 9.4, 0.71])
    b.box(t.flank, [0, -11.421, a * 8.597], [2.46, 1.15, 0.928])
    b.box(t.trim, [0, -11.453, a * 9.082], [1.94, 0.58, 0.1])
    if (lod < 2) continue
    for (const y of [-4, -5.03]) {
      b.pipe(rail, [-18, y, a * 8.51], [18, y, a * 8.51], 0.257, 10)
      for (let j = -15; j <= 15; j += 6) {
        b.pipe(t.frame, [j - 0.094, y, a * 8.51], [j + 0.094, y, a * 8.51], 0.31, 10)
        b.box(black, [j, y, a * 8.297], [0.14, 0.299, 0.47])
      }
    }
    const bracket = theme === 'ice' ? -3.612 : theme === 'alpine' ? -2.404 : -2.214
    for (const x of [-14, -4, 4, 14]) {
      b.box(t.frame, [x, bracket, 10.77 * a], [0.417, 0.56, 1.976])
      b.box(rail, [x, bracket - 0.308, 10.76 * a], [0.335, 0.089, 1.24], 0.026)
      b.box(cat, [x, bracket - 0.356, 10.76 * a], [0.171, 0.024, 0.996])
    }
    for (let j = -2; j <= 2; j++) {
      b.pipe(rail, [j * 0.29, -11.421, a * 9.12], [j * 0.29, -11.421, a * 9.176], 0.077, 6)
    }
  }
}
