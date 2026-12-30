import { type Coating, type V, Y } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { label, legend } from '../../../port/legends'
import {
  type District,
  pane,
  level,
  down,
  sides,
  seal,
  latch,
  brass,
  ivory,
  warm,
  mist,
  pewter,
} from '../returns'

const cobalt = metal.glass(0x345866)
const sand = metal.glass(0x77503d)
const celadon = metal.glass(0x446864)
const wall = metal.grit(0x766459)

// Two parked sliding leaves in front of a deep, lit lobby. For a corner
// opening the survey is reversed and all the hardware faces the rear
// pavement. The return beyond the outer leaf is always under the lintel.
export function vestibule(
  d: District,
  x: number,
  y: number,
  back: number,
  depth: number,
  w: number,
  h: number,
  band: Coating,
  facing: number,
  icon: number,
  anchor = true,
) {
  const { box, t, p, g, fine, ice, dry } = d
  const z = (v: number) => back + facing * v * depth
  const X = (v: number) => x + v * w
  const n: V = [0, 0, facing]
  const color = ice ? warm : dry ? mist : ivory
  const glass = ice ? sand : dry ? cobalt : celadon
  const face = (m: Coating, a: number, b: number, u: number, v: number, k: number) =>
    t.face(pane(X(a), X(b), y + u, y + v, z(k)), m, n)
  // The sill steps over the apron. Its inset mat, flush runners and
  // raised shoe each own a face above the heated base in Frost.
  const floor = (m: Coating, u: number, a: number, b: number, width: number) => {
    const tread = () => t.face(level(X(-width * 0.5), X(width * 0.5), y + u, z(a), z(b)), m, Y)
    if (ice) g.heatedFloor(tread)
    else tread()
  }
  // A real opening through the outer wall. The second set of glass
  // doors is at the back of the air lock, past the mat and lit reveal.
  face(wall, -0.492, 0.492, 0.012, h - 0.066, 0.016)
  face(p.frame, -0.288, 0.288, 0.014, h - 0.263, 0.037)
  face(glass, -0.267, 0.267, 0.099, h - 0.324, 0.055)
  face(latch, -0.009, 0.009, 0.057, h - 0.321, 0.071)
  face(dry ? warm : mist, -0.253, 0.253, h - 0.539, h - 0.419, 0.078)
  floor(p.rib, 0.022, 0.009, 1.038, 0.964)
  floor(seal, 0.03, 0.193, 0.898, 0.533)
  floor(latch, 0.041, 0.934, 1.073, 0.978)
  t.face(level(X(-0.481), X(0.481), y + h - 0.113, z(0.022), z(0.978)), d.deep, down)
  t.face(level(X(-0.406), X(0.406), y + h - 0.124, z(0.19), z(0.473)), warm, down)
  for (const s of sides) {
    const a = X(0.477 * s)
    const panel: V[] = [
      [a, y + 0.017, z(0.023)],
      [a, y + h - 0.104, z(0.023)],
      [a, y + h - 0.104, z(0.961)],
      [a, y + 0.017, z(0.961)],
    ]
    t.face(panel, ice ? d.stone : d.cladding, [-s, 0, 0])
    if (fine || anchor) {
      const u = X(0.316 * s)
      box(d.deep, u, y + h * 0.431, z(0.217), w * 0.071, h * 0.817, depth * 0.409)
      box(warm, u, y + h * 0.551, z(0.432), w * 0.037, h * 0.44, 0.044)
    }
    // Outside leaf has a structural jamb, a broad kickplate, a
    // laminated light and a contrasting band at walking eye height.
    const u = X(s * 0.364)
    const a0 = s * 0.258,
      b0 = s * 0.47
    face(p.frame, a0, b0, 0.054, h - 0.131, 0.823)
    face(glass, s * 0.274, s * 0.452, 0.296, h - 0.274, 0.837)
    face(band, s * 0.272, s * 0.456, 1.004, 1.193, 0.852)
    face(latch, s * 0.272, s * 0.456, 0.091, 0.248, 0.867)
    const travel = X(s * 0.246)
    if (fine || anchor) box(latch, travel, y + h * 0.476, z(0.917), 0.076, h * 0.912, 0.098)
    else face(pewter, s * 0.232, s * 0.264, 0.044, h - 0.17, 0.934)
    if (!fine) continue
    box(p.frame, a, y + h * 0.474, z(0.914), 0.121, h * 0.942, 0.156)
    box(pewter, a, y + h * 0.483, z(0.992), 0.054, h * 0.921, 0.043)
    box(seal, u, y + h * 0.863, z(0.883), w * 0.189, 0.067, 0.08)
    box(pewter, u, y + 0.288, z(0.901), w * 0.195, 0.041, 0.073)
    box(latch, u, y + 1.218, z(0.897), w * 0.184, 0.021, 0.086)
    box(color, u, y + 1.109, z(0.88), w * 0.067, 0.045, 0.039)
    // Narrow return handle and the separate lock rail at the sliding edge.
    const handle = X(s * 0.289)
    for (const k of [0.839, 1.58]) box(pewter, handle, y + k, z(0.939), 0.057, 0.052, depth * 0.225)
    t.pipe(brass, [handle, y + 0.839, z(1.044)], [handle, y + 1.58, z(1.044)], 0.029, 6)
    for (let k = 0; k < 4; k++)
      face(pewter, s * 0.049, s * (0.079 + 0.047 * k), 0.341 + k * 0.179, 0.38 + k * 0.179, 0.087)
  }
  if (anchor || fine) box(p.frame, x, y + h - 0.111, z(0.853), w * 0.981, 0.274, depth * 0.371)
  else face(p.frame, -0.49, 0.49, h - 0.243, h, 1.031)
  face(color, -0.399, 0.399, h - 0.209, h - 0.143, 1.051)
  if (anchor) {
    g.lamp([x, y + h - 0.317, z(0.607)], warm[0], 2.058, -1)
    const t0 = X(-0.418)
    box(seal, t0, y + 1.412, z(0.977), 0.208, 0.443, depth * 0.166)
    face(mist, -0.438, -0.398, 1.474, 1.553, 1.069)
  }
  if (!fine) return
  for (let k = 1; k < 7; k++) floor(pewter, 0.036, 0.197 + k * 0.088, 0.207 + k * 0.088, 0.521)
  box(seal, x, y + h - 0.083, z(1.046), 1.423, 0.274, 0.086)
  legend(
    t,
    icon || label.door,
    [x, y + h - 0.084, z(1.052) + facing * 0.055],
    0.942,
    0.224,
    0.226,
    [facing, 0, 0],
    Y,
  )
  for (const q of sides) face(mist, q * 0.204, q * 0.216, h - 0.176, h - 0.062, 1.057)
}
