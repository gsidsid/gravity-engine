import { formedTube, metal } from '../../../port/metalwork'
import { type V, Y } from '../../../vessel/geometry'
import { tint } from '../../../citykit/civic/joinery'
import { type Site, at, run, sweep, grade, foot, legs, bronze, zinc } from './bank'
import type { Bench } from './plans'

const deck = 0.379
const grille = metal.grate(0x4c4d46)
function dais(s: Site, lo: number, hi: number) {
  const { stone, coping, m } = s
  const rows = run(s, lo - 0.503, hi + 0.503)
  if (!s.mid) {
    sweep(
      s,
      rows,
      [
        [2.417, foot],
        [2.417, deck],
        [-0.17, deck],
        [-0.17, foot],
      ],
      stone,
      true,
    )
    return
  }
  // Two 167mm risers. The 440mm intermediate tread turns with the
  // seating line and wraps the return, with a contrasting nosing.
  sweep(
    s,
    rows,
    [
      [2.418, foot],
      [2.416, 0.198, coping],
      [2.401, 0.212, coping],
      [2.298, 0.212, grille],
      [1.976, 0.212, m.frame],
      [1.976, 0.351, coping],
      [1.954, deck, coping],
      [1.84, deck],
      [-0.169, deck],
      [-0.169, foot],
    ],
    stone,
    true,
  )
  if (!s.fine) return
  for (const f of [lo - 0.128, (lo + hi) * 0.5, hi + 0.128]) {
    for (const k of [0, 1]) {
      const y = 0.153 + k * 0.159,
        z = 2.418 - 0.442 * k
      sweep(
        s,
        run(s, f - 0.323, f + 0.323),
        [
          [z + 0.019, y - 0.024, m.glow],
          [z + 0.028, y + 0.003],
          [z + 0.024, y + 0.021],
          [z - 0.014, y + 0.022],
          [z - 0.016, y - 0.023],
        ],
        legs,
      )
    }
  }
}

// The four board widths are stock. Only the length between two end
// shoes and the position of the intermediate arms follow the court.
export function settle(s: Site, [lo, hi, style]: Bench) {
  const { g, fine, mid, seat, m, ice } = s
  const raised = style === 'gallery',
    low = style === 'perch'
  const level = raised ? deck : grade
  if (raised) dais(s, lo, hi)
  const rows = run(s, lo, hi)
  if (!mid) {
    const z = low ? 0.628 : 0.712
    for (let i = 1; i < rows.length; i++) {
      const { x: a, f: b } = rows[i - 1],
        { x: c, f: e } = rows[i]
      g.face(
        [
          [a, level + 0.452, b + z],
          [c, level + 0.452, e + z],
          [c, level + 0.452, e - 0.045],
          [a, level + 0.452, b - 0.045],
        ],
        seat,
        Y,
      )
      if (raised)
        g.face(
          [
            [a, level + 0.452, b - 0.045],
            [c, level + 0.452, e - 0.045],
            [c, 0.708, e - 0.045],
            [a, 0.708, b - 0.045],
          ],
          legs,
          [0, 0, 1],
        )
    }
    return
  }
  const end = low ? 0.641 : 0.724,
    pitch = low ? 0.126 : 0.144
  if (!fine) {
    const y = level + 0.464
    sweep(
      s,
      rows,
      [
        [end, y - 0.092],
        [end, y],
        [0.123, y - 0.019],
        [0.123, y - 0.095],
      ],
      seat,
    )
    if (!low)
      sweep(
        s,
        rows,
        [
          [0.246, y + 0.068],
          [0.117, y + 0.468],
          [0.024, y + 0.473],
          [0.151, y + 0.069],
        ],
        seat,
      )
  } else {
    for (let i = 0; i < 4; i++) {
      const a = end - i * pitch,
        b = a - pitch + 0.008,
        h = level + 0.47 - 0.006 * i
      sweep(
        s,
        rows,
        [
          [a, h - 0.054],
          [a, h - 0.014],
          [a - 0.014, h],
          [b + 0.011, h],
          [b, h - 0.013],
          [b, h - 0.054],
        ],
        tint(seat, 1 - 0.046 * (i % 3)),
      )
    }
    if (!low)
      for (let j = 0; j < 3; j++) {
        const h = level + 0.532 + j * 0.132
        const u = 0.236 - j * 0.041
        sweep(
          s,
          rows,
          [
            [u, h],
            [u - 0.036, h + 0.112],
            [u - 0.05, h + 0.123],
            [u - 0.099, h + 0.116],
            [u - 0.064, h + 0.004],
            [u - 0.055, h - 0.008],
          ],
          tint(seat, j === 1 ? 1.096 : 0.94),
        )
      }
    // The LED is recessed below the front board and aimed at the ground.
    const lights = run(s, lo + 0.129, hi - 0.129)
    sweep(
      s,
      lights,
      [
        [end - 0.033, level + 0.359],
        [end - 0.034, level + 0.422],
        [end - 0.139, level + 0.414],
        [end - 0.126, level + 0.364, m.glow],
      ],
      m.frame,
    )
  }
  const count = Math.ceil((hi - lo - 0.426) / (fine ? 1.194 : 1.75))
  for (let i = 0; i <= count; i++) {
    const x = lo + 0.213 + (i * (hi - lo - 0.426)) / count
    const { f } = at(s, x)
    const point = (h: number, z: number): V => [x, level + h, f + z]
    // The upper rail laps into the ends of the boards. Its lower
    // dog-leg is buried in the cast wall, never balanced on a slab.
    g.beam(legs, point(0.347, -0.128), point(0.372, end - (fine ? 0.157 : 0.061)), 0.102, 0.095)
    if (!low) g.beam(legs, point(0.363, 0.197), point(0.924, 0.033), 0.071, 0.094)
    if (!fine) continue
    g.beam(m.trim, point(0.233, -0.132), point(0.374, end - 0.178), 0.053, 0.047)
    g.box(m.frame, point(0.289, -0.061), [0.216, 0.297, 0.152], 0.019)
    if (i === 0 || i === count || (raised && i === Math.floor(count / 2))) {
      // Stanchions land inside the first and third seat boards.
      const z = end - pitch * 0.57,
        r = end - pitch * 2.587
      formedTube(
        g,
        ice ? zinc : bronze,
        [point(0.457, z), point(0.667, z), point(0.653, r), point(0.436, r)],
        0.023,
        0.069,
        8,
      )
      for (const u of [z, r]) g.pipe(legs, point(0.446, u), point(0.484, u), 0.047, 8, 0.029)
    }
  }
}
