// Battery baggage tug with a drawbar and a single roller-bed trailer.
// A fleet can share the same axle spacing at every one of the quays.
import type { PortTheme } from '../../berths/reserve'
import { limbs, panel, zinc, seam } from '../../headhouses/section'
import { type Works, tile } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { stock } from '../terminal/profiles'

const wheel = metal.elastic(0x1b1e20)
const lens = metal.optic(0xffb56b)
export function tractor(g: Works, theme: PortTheme, near: boolean) {
  const t = g.g,
    { shell, trim, dark, rib, frame, glass, light, flank } = stock[theme]
  const paint = theme === 'alpine' ? shell : trim
  if (!near) {
    t.box(frame, [0, 0.628, 0], [2.324, 0.608, 5.532])
    t.box(paint, [0, 1.114, -1.362], [2.43, 0.734, 2.669])
    t.box(shell, [0, 1.132, 1.403], [2.326, 0.799, 2.639])
    t.loft(
      glass,
      [
        [-1.137, 0.491, 0.986, 0.126],
        [1.137, 0.491, 0.986, 0.126],
      ],
      [0, 1.969, 1.311],
    )
    t.box(paint, [0, 2.478, 1.287], [2.377, 0.133, 2.21])
    t.box(dark, [0, 0.739, 2.723], [2.561, 0.448, 0.394])
    t.box(frame, [0, 0.569, -3.569], [0.587, 0.281, 2.284])
    t.box(dark, [0, 0.541, -6.828], [2.343, 0.331, 5.114])
    t.box(flank, [0, 0.769, -6.828], [2.578, 0.173, 5.217])
    for (const z of [-8.051, -5.623]) {
      t.loft(
        rib,
        [
          [-1.06, 0.72, 1.129, 0.175],
          [1.06, 0.72, 1.129, 0.175],
        ],
        [0, 1.513, z],
      )
      panel(g, tile.container, 0, 1.518, z - 1.153, 1.83, 0.979)
    }
    for (const s of limbs) {
      t.box(light, [s * 0.952, 1.177, 2.734], [0.253, 0.26, 0.044])
      t.box(trim, [s * 1.137, 1.088, -6.821], [0.163, 0.488, 4.969])
      for (const z of [1.722, -1.588, -5.364, -8.401]) {
        const r = z < -4 ? 0.345 : 0.486
        t.pipe(wheel, [0.913 * s, r, z], [1.306 * s, r, z], r, 8)
      }
    }
    return
  }
  t.box(dark, [0, 1.139, 2.731], [1.249, 0.37, 0.132])
  panel(g, tile.vent, 0, 1.138, 2.809, 1.017, 0.281, 1)
  t.box(frame, [0, 1.497, -1.268], [1.913, 0.097, 2.117])
  g.roof(tile.grating, 0, 1.568, -1.268, 1.713, 1.858)
  t.box(seam, [0, 0.646, -3.946], [0.681, 0.386, 0.83])
  t.pipe(zinc, [0, 0.637, -3.9], [0, 0.862, -3.9], 0.162, 8)
  for (const s of limbs) {
    for (const z of [1.722, -1.588, -5.364, -8.401]) {
      const r = z < -4 ? 0.345 : 0.486
      t.pipe(frame, [1.24 * s, r, z], [1.32 * s, r, z], r * 0.741, 12)
      t.pipe(zinc, [1.311 * s, r, z], [1.353 * s, r, z], r * 0.492, 12)
      t.box(dark, [s * 1.205, r * 2 + 0.045, z], [0.29, 0.086, r * 2.211])
    }
    t.box(frame, [s * 1.021, 1.751, 2.327], [0.113, 0.387, 0.148])
    t.beam(zinc, [s * 0.986, 1.732, 2.312], [s * 0.986, 2.419, 2.232], 0.097, 0.138)
    t.box(rib, [s * 1.19, 1.823, 0.394], [0.147, 1.507, 0.115])
    t.pipe(lens, [s * 0.748, 2.539, 0.54], [s * 0.748, 2.735, 0.54], 0.127, 8, 0.097)
    t.box(frame, [s * 1.292, 1.039, 0.198], [0.372, 0.156, 0.875])
    t.box(light, [s * 0.941, 0.607, -9.439], [0.264, 0.18, 0.182])
    for (const z of [-8.051, -5.623]) {
      g.face(tile.container, 1.089 * s, 1.531, z, 1.933, 1.103, s)
      for (const end of limbs) {
        const q = z + end * 0.627
        t.box(trim, [1.12 * s, 1.512, q], [0.104, 1.33, 0.131])
        t.box(dark, [0.582 * s, 2.233, q], [1.12, 0.116, 0.108])
      }
    }
  }
}
