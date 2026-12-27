import { tile } from '../../../port/kit'
import { metal } from '../../../port/metalwork'
import { type Coating, type V } from '../../../vessel/geometry'
import { ash, chalk, pitch, rubber, sides, type Site, up } from './commons.ts'
import { course, ivory, label, tint, zinc } from './fabric.ts'

const slate = metal.grit(0x494a48)
const stripe = metal.grit(0xccc6ae)

// Travelling feet wear the rubber around each end line. The gloss changes
// with use, independent of the colour of adjacent paving and drainage.
function scuffs({ g }: Site, paint: Coating, x: number, z: number, k: number) {
  for (let i = 0; i < 7; i++) {
    const t = k + i,
      a = t * 51.173,
      width = 0.004 + 0.003 * Math.sin(t * 7.1)
    const px = x + 0.09 * Math.sin(a),
      pz = z + 0.11 * Math.cos(a * 1.83)
    const r = 0.033 + 0.018 * Math.cos(t * 2.346)
    const p = (d: number, h: number): V => [
      px + r * d + 0.013 * h,
      0.03844 + i * 0.000066,
      pz + width * h + 0.63 * d * r,
    ]
    g.face([p(-1, 0), p(0.65, -1), p(1, 0), p(0.09, 1)], tint(paint, t % 3 === 0 ? 9 : -11), [0, 1, 0])
  }
}

function lane(s: Site, side: number) {
  const { g, m, fine, w, slab } = s,
    x = side * 2.559
  // Separate the resilient play surface from the service pavement with a
  // narrow drain, removable strainer and recessed floor lights.
  g.box(pitch, [x, 0.028, 0.008], [0.132, 0.013, 8.179])
  for (const d of sides) g.box(zinc, [x + d * 0.069, 0.032, 0.005], [0.012, 0.017, 8.181])
  if (!fine) {
    g.box(m.glow, [x, 0.034, 0.12], [0.034, 0.012, 7.514])
    return
  }
  for (let i = 0; i < 16; i++) {
    const z = (i - 7.5) * 0.503
    w.roof(tile.grating, x, 0.035, z, 0.112, 0.442, 0x85827b)
    g.box(ash, [x, 0.038, z + 0.241], [0.137, 0.011, 0.031])
    if (i % 3 !== 2) continue
    g.box(rubber, [x, 0.036, z], [0.079, 0.014, 0.312], 0.006)
    g.box(m.glow, [x, 0.041, z], [0.032, 0.009, 0.281])
  }
  course(s, tint(slab, -33), [3.238 * side, 0.029, 0], 1.153, 7.89, 2, 10)
  g.box(zinc, [side * 3.838, 0.03, 0], [0.028, 0.014, 7.794])
  const z = side * 4.51
  course(s, ash, [0, 0.029, z], 4.92, 0.279, 5, 1)
  g.box(rubber, [0, 0.033, z], [1.033, 0.014, 0.264])
  label(s, 'C12', [0, 0.04, z], 0.161, ivory, [side, 0, 0], [0, 0, -side], 0.002)
  for (const d of sides) {
    g.box(m.trim, [0.429 * d, 0.04, z], [0.037, 0.009, 0.206])
    g.box(m.accent, [0.361 * d, 0.042, z], [0.021, 0.009, 0.203])
  }
}

export function pad(s: Site) {
  const { g, m, fine, ice, dry } = s
  const surface = metal.grit(ice ? 0x50616b : dry ? 0x65594f : 0x425650)
  g.loft(
    slate,
    [
      [0, 4.74, 3.89, 0.771],
      [0.029, 4.71, 3.87, 0.784],
    ],
    [0, 0, 0],
    up,
  )
  g.loft(
    surface,
    [
      [0.026, 4.318, 2.473, 0.41],
      [fine ? 0.036 : 0.038, 4.313, 2.468, 0.412],
    ],
    [0, 0, 0],
    up,
  )
  if (fine) {
    // Edges sit flush to within 2 mm. The joints are sealed, not trip slots.
    for (let i = 0; i < 7; i++)
      for (let j = 0; j < 13; j++) {
        const x = (i - 3) * 0.701,
          z = (j - 6) * 0.596
        const amount = 2 * Math.cos(33 * i + j * 5.71) + 1.8 * Math.sin(17 * j - i * 3.25)
        g.box(tint(surface, amount), [x, 0.035, z], [0.698, 0.006, 0.593])
      }
  }
  for (const d of sides) {
    lane(s, d)
    const z = d * 3.954
    g.box(chalk, [d * 2.299, 0.037, 0], [0.037, 0.009, 7.904])
    g.box(chalk, [0, 0.036, z], [4.619, 0.009, 0.047])
    g.box(m.accent, [0, 0.038, d * 3.272], [2.213, 0.009, 0.071])
    g.box(chalk, [0, 0.037, d * 3.618], [0.047, 0.011, 0.616])
    for (const t of sides)
      g.beam(chalk, [d * 2.311, 0.037, t * 3.621], [d * 1.976, 0.037, t * 3.949], 0.012, 0.041)
    // Two crescents describe the reach of a return, on either side of
    // the line actually used for service.
    const a = d === 1 ? Math.PI : 0
    g.turn(
      stripe,
      [0, 0, d * 3.269],
      [
        [0.035, 1.149],
        [0.035, 1.189],
        [0.041, 1.189],
        [0.041, 1.149],
      ],
      fine ? 36 : 14,
      up,
      a - 1.358,
      a + 1.358,
    )
    if (!fine) continue
    for (let i = 0; i < 7; i++) {
      const t = i - 3
      g.box(i === 3 ? m.accent : stripe, [t * 0.293, 0.038, d * 1.932], [0.026, 0.008, 0.098])
      scuffs(s, surface, t * 0.492, d * (2.783 + 0.17 * Math.sin(t * 3.57)), i * 71)
    }
    for (let j = 0; j < 7; j++)
      g.box(stripe, [d * 1.617, 0.037, d * (0.641 + j * 0.358)], [0.039, 0.011, 0.174])
    label(
      s,
      d === 1 ? 'A1' : 'B2',
      [d * 1.554, 0.038, d * 3.493],
      0.247,
      chalk,
      [d, 0, 0],
      [0, 0, -d],
      0.002,
    )
    g.box(m.trim, [d * 1.713, 0.038, d * 3.743], [0.617, 0.008, 0.031])
    for (const t of sides) {
      g.box(slate, [d * 2.201, 0.037, t * 1.179], [0.114, 0.008, 0.634])
      for (let j = -3; j <= 3; j++)
        g.box(
          j === 0 ? m.glow : ivory,
          [d * 2.201, 0.041, t * 1.179 + 0.079 * j],
          [j === 0 ? 0.09 : 0.058, 0.006, 0.026],
        )
    }
  }
}
