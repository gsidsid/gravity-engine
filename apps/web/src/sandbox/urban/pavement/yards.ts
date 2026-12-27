import type { Plan } from '../../frontage/inlay'
import { finish } from '../../frontage/stock'
import { course } from './finish'
import type { Lines } from './lines'
import { feeder, type Access, type Gap } from './loading'
import { hands, mix, palette, type Paint } from './surface'
import type { Footprint } from './survey'

// Turn the templates onto either street. Everything here is cut into
// the walking surface, down to the narrow optics beside the gates.
function setting(d: Lines, side: boolean) {
  const at = (x: number, z: number): Plan => (side ? [z, x] : [x, z])
  const line = (
    a: number,
    b: number,
    x: number,
    z: number,
    width: number,
    tint: number,
    stock = finish.paint,
  ) => d.stroke(at(a, b), at(x, z), width, tint, stock)
  const band = (x: number, z: number, a: number, r: number, w: number, tint: number, stock: number) =>
    d.cut([at(x - a, z), at(x + a, z), at(x + w, r), at(x - w, r)], tint, stock)
  return { line, band }
}

type Setting = ReturnType<typeof setting>

function driveway({ line, band }: Setting, p: Paint, q: Access, x: number) {
  const { half, mouth, start, sill, family } = q
  const cast = family === 3
  const border = half - 0.094
  const bend = start + Math.min(2.357, (sill - start) * 0.284)
  const color = mix(p.paver, p.track, cast ? 0.71 : 0.54)
  const polish = mix(color, p.asphalt, 0.276)
  const marking = mix(p.paint, p.trim, cast ? 0.64 : 0.23)
  // Splayed turn-in, then a straight bed up to the recessed shutter.
  // The steel strip and trench drain run from boot to boot.
  band(x, start, mouth, bend, border, color, course.traffic)
  band(x, bend, border, sill, border, color, course.traffic)
  line(x - border, sill - 0.156, x + border, sill - 0.156, 0.312, p.shade, finish.extrusion)
  const drain = sill - 1.465
  line(x - border, drain, x + border, drain, 0.234, p.seam, finish.drainage)
  const gauge = cast ? 1.029 : 0.873
  for (const k of hands) {
    const wheel = x + k * gauge
    line(wheel, start, wheel, drain - 0.117, cast ? 0.52 : 0.433, polish, course.polish)
    const a = x + k * (border - 0.363)
    line(x + k * (mouth - 0.41), start + 0.189, a, bend, 0.131, marking)
    line(a, bend, a, drain - 0.424, 0.131, marking)
    line(a, drain - 0.424, a - k * 1.04, drain - 0.424, 0.174, marking)
    line(a, drain + 0.36, a - k * 0.782, drain + 0.36, 0.109, p.caution, finish.guide)
  }
  // Ironworks and postal carts use a stop tee and a split guide bar.
  const stop = drain - 0.72
  if (cast) {
    line(x - 0.624, stop, x + 0.624, stop, 0.181, p.trim)
    line(x, stop - 1.34, x, stop, 0.146, marking)
  } else {
    for (const k of hands) line(x + k * 0.478, stop - 0.59, x, stop, 0.151, marking)
  }
}

function landing({ line, band }: Setting, p: Paint, q: Access) {
  const { exit, back, rear, center, lobby, front } = q
  const stone = mix(p.walk, p.trim, 0.22)
  band(exit, rear, 1.208, back + 0.74, 1.671, stone, finish.nonslip)
  band(exit, back + 0.74, 1.671, back + 2.25, 1.671, stone, finish.nonslip)
  line(exit - 1.54, back + 0.33, exit + 1.54, back + 0.33, 0.153, p.seam, finish.drainage)
  // The passenger queue is between the loading lanes, directly under
  // the shop's portico. Leave its own door light and contrasting nosing.
  const low = q.road ? q.start : front - 1.58
  // The vestibule casts its own shallow ramp. Set the inset strip just
  // beyond its toe, with the same climate-dependent setback as entry().
  const eave = p === palette('ice') ? 0.913 : p === palette('badlands') ? 0.232 : 0.529
  const toe = Math.max(lobby - 3.333, front + eave + 0.01)
  band(center, low, 2.553, lobby, 1.627, p.walk, finish.nonslip)
  line(center - 1.601, toe - 0.68, center + 1.601, toe - 0.68, 0.248, p.trim, course.stud)
  line(center - 0.957, toe - 0.327, center + 0.957, toe - 0.327, 0.092, p.lamp, finish.guide)
}

type Alley = { side: boolean; start: number; span: Gap }

// Consolidate neighbouring loading aprons on the same back street
// into one aisle. Narrow shared lanes serve handcarts from the walk.
export function yards(
  d: Lines,
  p: Paint,
  dx: number,
  dz: number,
  lots: readonly Footprint[],
  u: number,
  v: number,
) {
  const lanes: Alley[] = []
  const plots: Access[] = []
  for (const { access: q } of lots) {
    if (!q || q.dx !== dx || q.dz !== dz) continue
    plots.push(q)
    const { side, start } = q
    const span = feeder(q, lots, (side ? v : u) - 3.17)
    if (!span) continue
    const old = lanes.find(
      (l) => l.side === side && l.start === start && l.span[0] <= span[1] && l.span[1] >= span[0],
    )
    if (old) {
      old.span[0] = Math.min(old.span[0], span[0])
      old.span[1] = Math.max(old.span[1], span[1])
    } else lanes.push({ side, start, span })
  }
  for (const q of plots) landing(setting(d, q.side), p, q)
  for (const {
    side,
    start,
    span: [a, b],
  } of lanes) {
    const { line } = setting(d, side)
    line(a, start + 2.07, b, start + 2.07, 4.14, mix(p.paver, p.track, 0.43), finish.nonslip)
    line(a, start + 0.155, b, start + 0.155, 0.158, p.seam, finish.drainage)
    line(a, start + 3.77, b, start + 3.77, 0.124, p.trim)
  }
  for (const q of plots) {
    if (!q.gates.length) continue
    const face = setting(d, q.side)
    for (const gate of q.gates) driveway(face, p, q, gate)
  }
}
