// Mountain hoist. The gutter on the eyebrow drains to the dry side of
// the frame. Slotted splash plates shield the lower bearings; the shaft
// throats remain visible for drop inspection and rigging.
import { add, X, Y, Z, type V } from '../../../vessel/geometry.ts'
import { formedTube, metal } from '../../../port/metalwork.ts'
import { sides, socketHead, vertical } from '../form.ts'
import { cast, basalt } from '../mineral.ts'
import { scuff, weep, weld } from '../wear.ts'
import { darkSteel, fitting, paper, stencil, tag, zinc } from './hardware.ts'
import { aft, brass, circle, conduit, facing, iron, vent } from './field.ts'
import { black, front, rubber, steel, up, type Plant } from './stock.ts'
import { shaft } from './traction.ts'

const foam = metal.grit(0x424443)
const enamel = metal.enamel(0x35453e)
const green = metal.grit(0x353c39)
const copper = metal.turned(0x7a624a)

function braces(p: Plant) {
  const { g, n, fine } = p
  for (const s of sides) {
    const face = facing(s)
    const toe: V = [s * 0.718, 0.592, 1.068]
    cast(g, basalt, toe, front, 0.521, 0.643, 0.286, fine, {
      batter: s > 0 ? [0.049, 0.157] : [0.157, 0.049],
      lot: s + 197,
      ties: [1, 2],
    })
    const tab = add(toe, [-0.039 * s, 0.242, -0.089])
    g.box(iron, tab, [0.292, 0.143, 0.237], 0.012)
    g.box(black, add(tab, [0, 0.041, 0.091]), [0.217, 0.079, 0.089], 0.009)
    const at: V = [0.679 * s, 1.834, 0.341]
    g.loft(
      enamel,
      [
        [0.814, 0.136, 0.107, 0.021, 0, -0.5],
        [0.947, 0.13, 0.116, 0.017, 0, -0.347],
        [1.532, 0.096, 0.09, 0.011, 0, -0.107],
        [1.821, 0.138, 0.107, 0.016],
      ],
      [s * 0.684, 0, 0.371],
      vertical,
    )
    g.band(black, at, -0.191, 0.111, 0.127, 0, 0.009, n, front)
    g.band(steel, at, 0.092, 0.146, 0.111, 0, 0.009, n, front)
    g.band(copper, at, 0.124, 0.161, 0.061, 0, 0.008, 6, front)
    // Tall stiffeners contact the two support arms outside the wheel.
    const sleeve = add(shaft, [s * 0.637, 0.131, 0.196])
    g.beam(iron, sleeve, add(sleeve, [0.109 * s, 0.84, -0.039]), 0.096, 0.102, 0.007)
    const latch = add(sleeve, [s * 0.089, 0.664, -0.066])
    g.band(iron, latch, -0.087, 0.067, 0.111, 0, 0.013, n, face)
    g.band(black, latch, 0.049, 0.088, 0.09, 0, 0.006, n, face)
    if (!fine) continue
    circle(p, at, front, 0.146, 0.084, 7, 0.01)
    socketHead(g, add(at, [0, 0, 0.161]), Z, 0.021)
    for (const t of sides) {
      const q = add(tab, [t * 0.082, 0.041, 0.1355])
      socketHead(g, q, Z, 0.012)
      weep(g, q, [0.006, -0.031, 0], Z, 0.012, 151 + t)
    }
    socketHead(g, add(latch, [0.088 * s, 0, 0]), face[0], 0.038)
    const boot: V = [s * 0.682, 0.397, -1.034]
    g.box(green, boot, [0.309, 0.141, 0.151], 0.011)
    g.box(steel, add(boot, [0, -0.01, -0.077]), [0.207, 0.09, 0.03], 0.004)
    for (const t of sides) socketHead(g, add(boot, [0.077 * t, -0.01, -0.092]), aft[0], 0.011)
  }
}
function chutes(p: Plant) {
  const { g, n, fine } = p
  // Gutter lip stays above the wheel envelope even where it rolls back
  // over the saddle. The downpipe turns behind the control cabinet.
  const frontEdge: V = [0, 2.851, 0.783]
  const back: V = [0, 2.91, -0.655]
  g.box(darkSteel, frontEdge, [1.748, 0.123, 0.109], 0.011)
  g.box(iron, add(frontEdge, [0, -0.024, 0.057]), [1.761, 0.064, 0.047], 0.006)
  g.box(foam, back, [1.712, 0.142, 0.115], 0.011)
  g.box(zinc, add(back, [0, -0.019, -0.059]), [1.693, 0.065, 0.019], 0.003)
  const top: V = [0.813, 2.92, -0.692]
  const down: V = [0.918, 0, -0.938]
  formedTube(
    g,
    copper,
    [
      top,
      [0.923, 2.911, -0.698],
      [0.923, 2.882, -0.951],
      [0.921, 1.084, -0.941],
      [0.867, 0.593, -0.849],
      [0.87, 0.269, -0.845],
    ],
    0.041,
    0.078,
    fine ? 14 : 7,
  )
  for (const y of [1.128, 2.046, 2.594]) {
    const brace: V = [0.924, y, -0.938]
    g.band(iron, down, y - 0.049, y + 0.052, 0.067, 0, 0.009, n, up)
    g.beam(soot, brace, [0.683, y, y > 2 ? -0.091 : -0.524], 0.051, 0.058, 0.004)
    if (fine) socketHead(g, add(brace, [0, 0, -0.066]), aft[0], 0.022)
  }
  for (const s of sides) {
    const bracket = add(frontEdge, [s * 0.697, 0, 0])
    g.box(black, bracket, [0.166, 0.188, 0.157], 0.009)
    g.beam(iron, bracket, [s * 0.691, 2.69, 0.031], 0.079, 0.083, 0.009)
    g.beam(ink, [s * 0.679, 2.781, 0.029], add(back, [s * 0.643, 0, 0]), 0.071, 0.079, 0.009)
    g.box(black, add(frontEdge, [s * 0.26, 0.011, 0.059]), [0.338, 0.092, 0.053], 0.008)
    if (!fine) continue
    socketHead(g, add(bracket, [0, 0, 0.0785]), Z, 0.023)
    tag(p, add(frontEdge, [s * 0.26, 0.011, 0.089]), 0.205, s < 0 ? 'U-1' : 'U-2')
    const hinge: V = [s * 0.729, 2.818, 0.483]
    g.band(iron, hinge, -0.131, 0.109, 0.066, 0, 0.006, n)
    socketHead(g, add(hinge, [0.107, 0, 0]), X, 0.019)
    weep(g, add(bracket, [0, 0, 0.0785]), [0.003, -0.078, 0], Z, 0.022, s + 66)
  }
  if (!fine) return
  fitting(p, [0.921, 1.691, -0.944], Y, 0.042)
  g.band(iron, [0.868, 0, -0.846], 0.228, 0.443, 0.06, 0, 0.009, n, up)
  const small: V = [0.794, 2.249, -0.911]
  g.box(soot, small, [0.313, 0.168, 0.115], 0.009)
  for (const j of sides) socketHead(g, add(small, [0.121 * j, 0, -0.0575]), aft[0], 0.016)
  weld(g, [0.411, 2.887, 0.8375], [0.528, 2.885, 0.8375], Z, 0.004, 72)
}
const ink = metal.grit(0x2c3030)
const soot = metal.satin(0x424746)

// Weathered terminal shields leave the end bells and panel controls open.
function service(p: Plant) {
  const { g, n, fine } = p
  const fan: V = [-1.392, 2.184, -0.013]
  const side = facing(-1)
  g.loft(
    green,
    [
      [-0.494, 0.043, 0.336, 0.021, -0.037],
      [-0.313, 0.081, 0.367, 0.016],
      [0.262, 0.081, 0.376, 0.011, 0.032],
      [0.474, 0.047, 0.293, 0.014, 0.044],
    ],
    fan,
  )
  for (const s of sides) {
    const plate = add(fan, [0, 0.019, 0.338 * s])
    g.beam(iron, plate, add(plate, [0.109, -0.168, 0]), 0.086, 0.109, 0.006)
    if (fine) {
      socketHead(g, add(plate, [0, 0.079, 0]), Y, 0.018)
      g.box(iron, add(plate, [0.021, -0.107, 0]), [0.211, 0.109, 0.039], 0.009)
    }
  }
  const c: V = [-1.441, 0.618, 0.62]
  g.box(ink, c, [0.449, 0.557, 0.235], 0.031)
  vent(p, add(c, [0, 0.043, 0.113]), 0.353, 0.308, 9, iron)
  const pad = add(c, [0, -0.157, 0.123])
  g.box(foam, pad, [0.298, 0.082, 0.041], 0.006)
  if (fine) stencil(p, add(pad, [0, 0, 0.0205]), 'A-9', 0.045, paper)
  g.box(iron, add(c, [-0.211, 0.086, 0]), [0.121, 0.186, 0.178], 0.009)
  g.band(black, add(c, [-0.242, 0.083, 0]), -0.056, 0.114, 0.081, 0, 0.009, n, side)
  conduit(
    p,
    [
      [-1.722, 0.703, 0.618],
      [-1.807, 0.812, 0.624],
      [-1.811, 1.145, 0.622],
      [-1.509, 1.079, 0.679],
      [-1.465, 0.802, 0.629],
    ],
    0.031,
    0.092,
  )
  const cabinet: V = [1.552, 1.521, 0.466]
  g.loft(
    ironwork,
    [
      [-0.398, 0.036, 0.241, 0.009],
      [-0.327, 0.059, 0.259, 0.009],
      [0.217, 0.053, 0.292, 0.008, 0.018],
      [0.323, 0.041, 0.256, 0.007, 0.009],
    ],
    cabinet,
  )
  const relay = add(cabinet, [0, 0.172, -0.081])
  g.box(black, relay, [0.375, 0.29, 0.291], 0.021)
  g.band(steel, relay, 0.102, 0.181, 0.126, 0, 0.009, n, front)
  g.band(rubber, relay, 0.169, 0.202, 0.103, 0, 0.006, n, front)
  g.band(brass, relay, 0.184, 0.229, 0.059, 0, 0.005, 8, front)
  const lead: V = [1.031, 0.85, -0.694]
  conduit(
    p,
    [
      lead,
      [1.068, 0.875, -0.838],
      [1.438, 0.852, -0.905],
      [1.71, 0.346, -0.835],
      [1.71, 0.195, -0.678],
    ],
    0.032,
    0.123,
  )
  if (!fine) return
  socketHead(g, add(relay, [0, 0, 0.229]), Z, 0.023)
  circle(p, relay, front, 0.181, 0.105, 7, 0.009)
  scuff(g, add(c, [0.047, -0.237, 0.1175]), add(c, [0.143, -0.231, 0.1175]), Z, 0.004, 184)
  const lower: V = [1.64, 0.37, -0.672]
  g.box(green, lower, [0.233, 0.174, 0.192], 0.012)
  g.band(iron, lower, -0.083, 0.145, 0.061, 0, 0.008, n, aft)
  const lock: V = [1.18, 1.973, -0.37]
  g.pipe(steel, [1.052, 1.943, -0.452], lock, 0.027, n)
  g.band(black, lock, -0.068, 0.045, 0.043, 0, 0.004, n, front)
  socketHead(g, add(lock, [0, 0, 0.045]), Z, 0.017)
}

const ironwork = metal.satin(0x545859)
export function drip(p: Plant) {
  braces(p)
  chutes(p)
  service(p)
}
