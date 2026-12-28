import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import type { Coating, V } from '../../vessel/geometry'
import type { Lines } from '../../urban/pavement/lines'
import { across, mix, palette, way, type Paint } from '../../urban/pavement/surface'
import { finish } from '../../frontage/stock'
import type { Driveway } from '../garages/plan'

// No street furniture can sit in the first 155 mm behind the drain.
// Leave space for a seal to separate the toe of the pavement from any
// foundation. The road, grade crossing and walk all have the same datum.
const depth = 0.129
const gutter = way + depth
const mouth = across + 0.036

type Slice = [x: number, lift: number]

export function kerb(
  g: Works,
  d: Lines,
  p: Paint,
  dx: number,
  dz: number,
  u: number,
  link: number,
  phase: number,
  openings: readonly Driveway[] = [],
) {
  // Clear the entire lay-by and the widening of any through street. The
  // straight stretch of road before the lift is also needed for turning.
  const end = u - (link === 2 ? 14.91 : link === 1 ? 34.62 : 21.48)
  if (end - mouth < 9) return
  const ice = p === palette('ice'),
    dry = p === palette('badlands')
  const lift = ice ? 0.086 : dry ? 0.112 : 0.102
  const raise = 1.51
  const path: Slice[] = [
    [mouth, 0],
    [mouth + raise, lift],
  ]

  // Match the inlet of the actual cabinet on this corner. The inbound
  // road has a detector cable, the opposite bank carries the runoff.
  const inbound = dx * dz < 0
  const cover = inbound ? 14.84 : phase === 1 ? 11.15 : 16.45
  const half = inbound ? 0.364 : ice ? 0.454 : 0.682
  const left = cover - half,
    right = cover + half
  if (end > 24) {
    const marker = Math.min(9.32, left - 2.538)
    path.push(
      [marker, lift],
      [marker + 0.771, lift],
      [left - raise, lift],
      [left, 0],
      [right, 0],
      [right + raise, lift],
    )
  }
  const first = path.at(-1)![0]
  const count = Math.max(1, Math.round((end - raise - first) / (ice ? 13.8 : dry ? 12.14 : 11.67)))
  for (let i = 1; i < count; i++) path.push([first + ((end - raise - first) * i) / count, lift])
  path.push([end - raise, lift], [end, 0])

  // Cut only the actual castings out of the host. The transducer sits
  // flush with the untouched floor. At zero lift the whole return lies
  // flush, including the drafted cheeks. Their normals must point up.
  const open = (x: number, r: number) =>
    d.cut(
      [
        [x, way],
        [r, way],
        [r, gutter],
        [x, gutter],
      ],
      null,
    )
  let runs = end > 24 ? [[mouth, left], [right, end]] : [[mouth, end]]
  let crossing = false
  for (const o of openings) {
    const x = o.x * dx
    if (o.side !== dz || x + o.half <= mouth || x - o.half >= end) continue
    crossing = true
    // Leave the original walk in place through a vehicle opening. Adjacent
    // aprons share a continuous throat when their tapered cheeks overlap.
    const a = x - o.half, b = x + o.half
    const rest: number[][] = []
    for (const [from, to] of runs) {
      if (a >= to || b <= from) rest.push([from, to])
      else {
        if (a - from > 2 * raise + .17) rest.push([from, a])
        if (to - b > 2 * raise + .17) rest.push([b, to])
      }
    }
    runs = rest
  }
  if (crossing) {
    const stations = path.slice()
    path.length = 0
    for (const [from, to] of runs) {
      path.push([from, 0], [from + raise, lift])
      for (const q of stations) {
        if (q[1] && q[0] > from + raise + .07 && q[0] < to - raise - .07) path.push(q)
      }
      path.push([to - raise, lift], [to, 0])
    }
    if (!path.length) return
  }
  for (const [from, to] of runs) open(from, to)

  const profile = (x: number, h: number): V[] => {
    const pt = (width: number, y: number): V => [x * dx, y, (way + width) * dz]
    return [pt(0, 0), pt(0.009, h * 0.753), pt(0.035, h), pt(0.105, h), pt(depth, 0)]
  }
  const toward: V[] = [
    [0, 1, -dz],
    [0, 1, -dz],
    [0, 1, 0],
    [0, 1, dz],
  ]
  const foot = ice ? metal.satin : metal.grit
  const color = ice ? p.shade : dry ? p.paver : p.walk
  const side = foot(mix(color, p.seam, 0.318))
  const back = foot(mix(color, p.shade, 0.529))
  // Form the flexible joints in the casting itself. Only change
  // sections on the straight run. Both ramp endpoints and the flush
  // opening for the detector cabinet retain their surveyed elevation.
  const rubber = metal.elastic(p.seam)
  const clamp = metal.satin(mix(p.shade, p.paver, .57))
  const seat = ice ? .137 : dry ? .091 : .068
  const ferrule = [back, clamp, clamp, back]
  const gasket = [rubber, rubber, rubber, rubber]
  let previous = path[0][1]
  let a = profile(...path[0])
  const press = (x: number, y: number, stock: Coating[]) => {
    const b = profile(x, y)
    if (y || previous) {
      for (let i = 0; i < 4; i++) {
        const q = [a[i], b[i], b[i + 1], a[i + 1]]
        if (y !== previous && i !== 2) {
          g.g.face([q[0], q[1], q[2]], stock[i], toward[i])
          g.g.face([q[0], q[2], q[3]], stock[i], toward[i])
        } else g.g.face(q, stock[i], toward[i])
      }
    }
    previous = y
    a = b
  }
  for (let j = 1; j < path.length; j++) {
    const [x, y] = path[j]
    const n = (j * 7 + 3 * phase + 9 + 4 * dx - dz) % 13
    const reflector = j === 3 || (j > 7 && n === 4)
    const rail = reflector
      ? metal.stripe(mix(p.trim, p.paint, 0.26))
      : foot(mix(color, p.paver, 0.12 + 0.039 * n))
    const lip = reflector
      ? metal.stripe(p.caution)
      : foot(mix(ice ? p.paint : color, p.trim, 0.054 + n * 0.021))
    const surface = [side, lip, rail, back]
    const span = x - path[j - 1][0]
    if (y === lift && previous === lift && span > 5.24 && x < 48) {
      const joint = x - span * (.48 + .031 * (phase % 3))
      // The frost run has a protective cap over the trace. The quarry
      // has a wider clean-out channel. The rain joint drains at the toe.
      const low = lift - (dry ? .019 : ice ? .009 : .013)
      press(joint - seat, lift, surface)
      press(joint - .02, low, ferrule)
      press(joint + .02, low, gasket)
      press(joint + seat, lift, ferrule)
    }
    press(x, y, surface)
  }
}

/** The crown of each pavement is independent from its wearing course.
 * Dark oblique joints run from the drain to the occupied strip. Keep these
 * cuts below the access covers, stripes and door thresholds laid later. */
export function apronJoints(d: Lines, p: Paint, street: number, end: number, phase: number) {
  const width = street - gutter
  if (width < 1.67) return
  const cut = mix(p.walk, p.seam, 0.644)
  const ice = p === palette('ice'),
    dry = p === palette('badlands')
  const pitch = ice ? 4.92 : dry ? 6.79 : 5.614
  // Collector beside the cast kerb. The opening is a true inlaid
  // recess. No part of this cut projects into a ramp or a queue lane.
  const start = across + 1.84
  const length = ice ? 1.66 : dry ? 2.14 : 1.98
  if (end > start + length + 1.8) {
    const run = start + length
    const z = gutter + .243
    d.stroke([start, z], [run, z], .416, p.seam, finish.drainage)
    d.stroke([start + .053, z], [run - .053, z], .338, p.shade, finish.extrusion)
    const slots = ice ? 2 : dry ? 3 : 6
    const step = (length - .24) / slots
    for (let i = 0; i < slots; i++) {
      const x = start + .12 + (i + .5) * step
      if (ice) d.stroke([x - .42 * step, z], [x + .42 * step, z], .091, p.trim, finish.extrusion)
      else if (dry) d.stroke([x - .425 * step, z], [x + .425 * step, z], .248, p.seam, finish.drainage)
      else d.stroke([x, z - .126], [x, z + .126], .092, p.seam, finish.drainage)
    }
  }
  const side = gutter + width * 0.57
  const limit = Math.min(end - 1.55, 32)
  for (let j = 0, x = across + 1.88 + phase * 0.74; x < limit; j++, x += pitch) {
    const bend = dry ? (j % 2 ? -0.36 : 0.36) : ice ? 0 : 0.203
    d.stroke(
      [x, gutter],
      [x + bend, side],
      ice ? 0.056 : 0.036,
      cut,
      ice ? finish.extrusion : finish.nonslip,
    )
    if (x + pitch * 0.5 < limit) {
      const u = x + pitch * 0.5
      d.stroke([u, side], [u - bend * 0.5, street - 0.17], 0.038, cut, finish.nonslip)
    }
  }
  d.stroke([across, side], [end, side], 0.057, mix(p.seam, p.walk, 0.47), finish.drainage)
}
