// Alpine rain diverter. Two unequal pitched aprons meet in the open
// spine. Each seam stands proud of the pan and drains toward the return;
// the hydraulic yoke sits under the spine, never across the flue.
import { add, cross, mul, sub, unit, Y, Z, type Axes, type V } from '../../../vessel/geometry.ts'
import { formedTube, metal } from '../../../port/metalwork.ts'
import { shade, sides, socketHead } from '../form.ts'
import { scuff, weep } from '../wear.ts'
import { black, bright, rubber, steel, up, front, type Plant } from './stock.ts'
import { darkSteel, fitting, paper, stencil, zinc } from './hardware.ts'
import { iron } from './field.ts'

const soffit = metal.carbon(0x272c2c)
const coating = metal.enamel(0x384441)
const copper = metal.turned(0x76614e)

function wing(p: Plant, s: number) {
  const { g, fine } = p
  const toe: V = [0.084 + 0.066 * s, 4.322, 0.015],
    nose: V = s < 0 ? [-1.397, 4.842, 0.015] : [1.397, 4.626, 0.015]
  const span = Math.hypot(...sub(nose, toe))
  const along = unit(sub(nose, toe))
  const axis = mul(Z, -s)
  const out = cross(along, axis)
  const frame: Axes = [along, axis, out]
  const at = (d: number, z: number, h: number) =>
    add(add(add(toe, mul(along, d)), [0, 0, z]), mul(out, h))
  const base = 1.087,
    peak = s < 0 ? 0.951 : 1.061
  const width = (t: number) => base + ((peak - base) * t) / span
  g.loft(
    soffit,
    [
      [0, base, 0.063, 0.013],
      [0.129, base, 0.069, 0.019],
      [span - 0.111, width(span - 0.111), 0.083, 0.021],
      [span, peak, 0.062, 0.013],
    ],
    toe,
    frame,
  )
  // Sheet pans are formed one side at a time with a separate standing
  // seam. The metal under the lower flash is darker where it retains water.
  const count = s < 0 ? 6 : 5
  for (let j = 0; j < count; j++) {
    const z = ((j - (count - 1) * 0.5) * 2) / count
    const start = at(0.034, base * z, 0.058)
    const end = at(span - 0.017, peak * z, 0.071)
    const w0 = base / count - 0.011,
      w1 = peak / count - 0.011
    const mat =
      j === 2 && s < 0
        ? darkSteel
        : j === 1 && s > 0
          ? shade(coating, 0.827)
          : shade(p.panel, 0.82 + 0.083 * Math.sin(j + 0.3 * s))
    const lateral = (peak - base) * z * -s
    g.loft(
      mat,
      [
        [0, w0, 0.035, 0.008],
        [0.078, w0, 0.043, 0.013, (0.078 * lateral) / span],
        [span - 0.113, w1, 0.054, 0.009, lateral - (0.036 * lateral) / span, 0.011],
        [span - 0.047, w1, 0.036, 0.008, lateral, 0.015],
      ],
      start,
      frame,
    )
    const zb = z + 1 / count
    const capA = at(0.078, base * zb, 0.091),
      capB = at(span - 0.036, peak * zb, 0.118)
    g.beam(j === count - 1 ? darkSteel : iron, capA, capB, 0.046, 0.038, 0.006)
    if (!fine) continue
    for (const t of [0.183, 0.491, 0.908]) {
      const pos = add(capA, mul(sub(capB, capA), t))
      g.box(darkSteel, pos, [0.081, 0.092, 0.051], 0.009, frame)
      socketHead(g, add(pos, mul(out, 0.0255)), out, 0.013)
    }
    const press = add(start, mul(out, 0.029))
    g.beam(shade(mat, 1.064), press, add(end, mul(out, 0.039)), 0.019, 0.037, 0.004)
  }
  // Deep wind baffles along the open edge and rolled lips on the two
  // flanks. Chamfered baffle corners expose a replaceable end slide.
  g.box(iron, at(span - 0.021, 0, -0.046), [0.117, peak * 2 + 0.082, 0.264], 0.023, frame)
  g.box(black, at(span + 0.018, 0, 0.063), [0.077, peak * 2 + 0.114, 0.056], 0.009, frame)
  for (const t of sides) {
    const cheek = at(span - 0.032, peak * t, -0.044)
    g.box(coating, cheek, [0.186, 0.154, 0.278], 0.021, frame)
    const root = at(0.048, base * t, -0.036)
    g.beam(iron, root, cheek, 0.153, 0.084, 0.012)
    if (!fine) continue
    socketHead(g, add(cheek, [0, 0, t * 0.077]), [0, 0, t], 0.021)
    for (let j = 0; j < 8; j++) {
      const u = 0.089 + j * 0.112
      const pivot = add(add(root, mul(sub(cheek, root), u)), [0, 0, t * 0.03])
      g.box(black, pivot, [0.047, 0.048, 0.129], 0.005, frame)
      socketHead(g, add(pivot, [0, 0, t * 0.024]), [0, 0, t], 0.013)
    }
  }
  const pier: V = [s * 1.194, 4.214, 0.025]
  // The yoke feet stay coaxial with the two hydraulic upper pins.
  for (const t of sides) {
    const top = at(span * 0.861, t * 0.726, -0.081)
    const pad = at(span * 0.861, t * 0.727, -0.124)
    g.beam(black, pier, top, 0.102, 0.074, 0.011)
    g.box(iron, pad, [0.218, 0.164, 0.123], 0.009, frame)
    if (fine) {
      g.beam(steel, add(pier, [0, 0.092, 0]), add(top, [0, 0.031, 0]), 0.039, 0.059, 0.003)
      g.pipe(iron, add(pad, [-0.144, 0, 0]), add(pad, [0.144, 0, 0]), 0.046, 17)
      socketHead(g, add(pad, [s * 0.144, 0, 0]), [s, 0, 0], 0.019)
    }
  }
  g.beam(copper, at(span * 0.728, -0.861, -0.084), at(span * 0.728, 0.871, -0.084), 0.097, 0.087, 0.008)
  g.beam(soffit, at(0.229, -0.951, -0.064), at(0.229, 0.948, -0.064), 0.083, 0.096, 0.007)
  if (!fine) return
  // Replaceable impact plate and bolt courses on the exposed outboard edge.
  for (const z of [-0.624, -0.163, 0.347, 0.696]) {
    const pad = at(span + 0.024, z, -0.055)
    g.box(darkSteel, pad, [0.067, 0.237, 0.152], 0.009, frame)
    for (const i of sides) {
      const bolt = add(add(pad, mul(along, 0.0335)), [0, 0, 0.084 * i])
      socketHead(g, bolt, along, 0.016)
    }
  }
}

export function canopy(p: Plant) {
  const { g, n, fine } = p
  for (const s of sides) wing(p, s)
  // The two sloped sheaves stop clear of the box gutter. Front collector
  // carries the removable flap. Rear outlet taps the twin return lines.
  g.loft(
    iron,
    [
      [-1.137, 0.106, 0.066, 0.009, 0, -0.067],
      [-0.758, 0.11, 0.083, 0.014, 0, -0.046],
      [0.606, 0.114, 0.08, 0.011, 0, 0.023],
      [1.114, 0.122, 0.078, 0.013, 0, 0.056],
    ],
    [0.084, 4.308, 0],
    front,
  )
  const end: V = [0.087, 4.35, 1.131]
  g.box(soffit, end, [0.539, 0.216, 0.114], 0.012)
  g.box(darkSteel, add(end, [0, 0.017, 0.073]), [0.489, 0.163, 0.068], 0.008)
  if (fine) stencil(p, add(end, [0, 0.017, 0.107]), 'A-12', 0.111, paper)
  g.band(iron, [0.084, 4.132, -1.014], -0.102, 0.204, 0.093, 0, 0.013, n, up)
  for (const s of sides) {
    formedTube(
      g,
      copper,
      [
        [0.087, 4.135, -1.014],
        [s * 0.262, 4.135, -1.014],
        [s * 0.274, 3.781, -1.014],
        [s * 0.274, 3.592, -0.916],
      ],
      0.036,
      0.076,
      fine ? 14 : 7,
    )
    g.band(black, [s * 0.274, 3.748, -1.003], -0.058, 0.067, 0.052, 0, 0.009, n, up)
    if (!fine) continue
    const q = add(end, [0.216 * s, 0.022, 0.107])
    socketHead(g, q, Z, 0.014)
    weep(g, q, [0.002, -0.071, 0], Z, 0.012, 37 + s)
    fitting(p, [s * 0.259, 3.938, -1.014], Y, 0.036)
    const pad: V = [s * 1.296, 4.213, 0.025]
    g.band(iron, pad, -0.171, 0.194, 0.121, 0, 0.007, n, front)
    g.band(black, pad, 0.189, 0.257, 0.091, 0, 0.006, n, front)
    socketHead(g, add(pad, [0, 0, 0.257]), Z, 0.039)
  }
  if (!fine) return
  scuff(g, add(end, [-0.182, -0.051, 0.107]), add(end, [0.048, -0.053, 0.107]), Z, 0.004, 81)
  const grid: V = [0.083, 4.457, 0.805]
  g.box(black, grid, [0.256, 0.059, 0.429], 0.009)
  for (let i = 0; i < 8; i++) {
    const at = add(grid, [0, 0.028, -0.157 + 0.045 * i])
    g.box(i === 7 ? iron : zinc, at, [0.224, 0.021, 0.019], 0.003)
  }
  const trap: V = [0.081, 4.098, -1.014]
  g.band(rubber, trap, -0.037, 0.047, 0.099, 0.08, 0.005, 24, up)
  g.band(bright, trap, -0.078, -0.012, 0.063, 0, 0.008, 24, up)
  socketHead(g, add(trap, [0, -0.078, 0]), [0, -1, 0], 0.019)
}
