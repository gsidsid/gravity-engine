import { type Works, coat } from '../port/kit'
import { type Pose } from '../port/fabrication'
import { type V, Y, Z } from '../vessel/geometry'
import { octagon, type Plan } from './inlay'
import { bed, folds, type Section } from './section'
import { stock, clad, finish } from './stock'

export type Envelope = {
  id: number
  x: number
  z: number
  u: number
  v: number
  bevel: number
  rise: number
  radius: number
}

// The inset of each straight run shortens both adjoining corners. This
// is the mitre of a 45 degree edge, measured normal to the survey plane.
const slope = Math.SQRT2 - 1
export function fieldEdge({ u, v, bevel }: Envelope) {
  const d = bed.depth
  return octagon(0, 0, u - d, v - d, bevel - d * (1 - slope))
}

type Run = {
  center: Plan
  normal: Plan
  half: number
  turn: number
  stations: number[]
  south: boolean
}
function edge(start: Plan, end: Plan, index: number): Run {
  const [x, z] = start,
    [a, b] = end
  const length = Math.hypot(x - a, z - b)
  const side: Plan = [(b - z) / length, (x - a) / length]
  const center: Plan = [(x + a) * 0.5, (z + b) * 0.5]
  const half = length * 0.5
  const south = index === 4
  const stations: number[] = []
  // The truck entrance takes two lamp cartridges and a 32-metre clear
  // portal. Arrival and cargo flanks carry a bearing at every other span.
  // Diagonals have one beacon on the line bisecting the clipped corner.
  const reach = half - bed.depth * slope - bed.width * 0.5 - 0.22
  if (index % 2) stations.push(0)
  else {
    if (south) stations.push(-8, 8)
    const first = south ? 24 : 16
    for (let t = first; t <= reach; t += 2 * bed.width) stations.push(-t, t)
  }
  stations.sort((a, b) => a - b)
  return {
    center,
    normal: side,
    half,
    turn: (Math.atan2(side[0], side[1]) * 2) / Math.PI,
    stations,
    south,
  }
}

function local({ center: [x, z], normal: [a, b] }: Run, u: number, d: number, y: number): V {
  return [x + u * b - d * a, y, z - u * a - d * b]
}

export function support(plan: Envelope) {
  const corners = octagon(0, 0, plan.u, plan.v, plan.bevel)
  const edges = corners.map((p, j) => edge(p, corners[(j + 1) % 8], j))
  const spans: Pose[] = [],
    piers: Pose[] = [],
    intakes: Pose[] = [],
    drains: Pose[] = []
  for (const [index, run] of edges.entries()) {
    const cartridge = (u: number, d: number, y: number): Pose => {
      const [x, , z] = local(run, u, d, 0)
      return [x + plan.x, y, z + plan.z, run.turn]
    }
    // Air exchange pairs serve the gate and heavy-lift compressors. The
    // four bevels admit outside air at the sheltered side of each bearing.
    const banks = run.south ? [-40, 40] : index % 2 ? [12.68] : plan.id === 2 ? [0] : []
    for (const u of banks) intakes.push(cartridge(u, 2.94, 1.837))
    for (const [from, to] of gaps(run)) {
      const setback = (bed.gutter + 0.216) * slope + 0.002
      const left = from === -run.half ? from + setback : from
      const right = to === run.half ? to - setback : to
      const count = Math.max(1, Math.round((right - left) / 8))
      const pitch = (right - left) / count
      for (let j = 0; j < count; j++) {
        const placement = cartridge(left + (j + 0.5) * pitch, bed.gutter, plan.rise)
        placement[4] = pitch / 8
        drains.push(placement)
      }
    }
    for (const t of run.stations) {
      const [x, , z] = local(run, t, 0, 0)
      spans.push([x + plan.x, plan.rise, z + plan.z, run.turn])
      if (!run.south || Math.abs(t) > 16) piers.push([x + plan.x, 0, z + plan.z, run.turn])
    }
  }
  return { edges, spans, piers, intakes, drains }
}

function gaps(run: Run) {
  const parts: Plan[] = []
  let l = -run.half
  for (const t of run.stations) {
    const r = t - bed.width * 0.5
    if (r - l > 0.02) parts.push([l, r])
    l = t + bed.width * 0.5
  }
  if (run.half - l > 0.02) parts.push([l, run.half])
  return parts
}

// A cut at ±half is mitred. Other ends are square to meet the manufactured
// sixteen metre cartridge without spanning its real openings.
function face(
  g: Works,
  run: Run,
  l: number,
  r: number,
  origin: number,
  p: Section,
  q: Section,
  color: number,
  n: V = Z,
) {
  const at = (u: number, [d, h]: Section) =>
    local(run, u === run.half ? u - d * slope : u === -run.half ? u + d * slope : u, d, h + origin)
  const points = [at(l, p), at(r, p), at(r, q), at(l, q)]
  const out: V = [n[2] * run.normal[0], n[1], n[2] * run.normal[1]]
  g.g.face(points, coat(color), out)
}

function closure(g: Works, run: Run, rise: number, l: number, r: number) {
  if (r - l < 0.02) return
  let p: Section = [bed.depth, -1.86]
  const span = (color: number, q: Section, n: V = Y) => {
    face(g, run, l, r, rise, p, q, color, n)
    p = q
  }
  clad(g, finish.extrusion, () => folds((color, q, n = Z) => span(color, q, n)))
  clad(g, finish.plate, () => span(stock.alloy, [bed.lamp + 0.61, 0]))
  clad(g, finish.paint, () => span(stock.quartz, [bed.tie - 0.49, 0]))
  clad(g, finish.plate, () => span(stock.ceramic, [bed.gutter - 0.32, 0]))
  clad(g, finish.extrusion, () => {
    span(stock.satin, [bed.gutter - 0.249, -0.007])
    span(stock.alloy, [bed.gutter - 0.216, -0.043])
    span(stock.ebonite, [bed.gutter - 0.216, -0.118], [0, 0, -1])
    span(stock.gap, [bed.gutter + 0.216, -0.118])
    span(stock.ebonite, [bed.gutter + 0.216, -0.043], Z)
    span(stock.alloy, [bed.gutter + 0.249, -0.007])
    span(stock.satin, [bed.gutter + 0.32, 0])
  })
  clad(g, finish.plate, () => span(stock.ceramic, [bed.depth, 0]))
}

function footing(g: Works, run: Run, rise: number, l: number, r: number) {
  let p: Section = [0.001, -0.196]
  const section = (color: number, q: Section, n: V = Z) => {
    face(g, run, l, r, 0, p, q, color, n)
    p = q
  }
  // Cast toe, splash strip, inclined retaining wall, isolated upper slab.
  // The hidden return behind the vehicle bay is handled in the door frame.
  clad(g, finish.plate, () => {
    section(stock.mineral, [0.001, 0.196])
    section(stock.cement, [0.347, 0.349])
    section(stock.mineral, [1.184, 0.349], Y)
    section(stock.cement, [1.847, 0.608])
    section(stock.mineral, [2.569, 1.629])
    section(stock.satin, [2.689, 1.776])
    section(stock.ebonite, [2.941, 1.776], Y)
    section(stock.deep, [2.941, rise - 2.493])
    section(stock.alloy, [2.687, rise - 2.347])
    section(stock.shell, [2.687, rise - 1.965])
    section(stock.satin, [2.557, rise - 1.86])
  })
}
export function rim(g: Works, plan: Envelope, edges: Run[]) {
  for (const run of edges) {
    for (const [l, r] of gaps(run)) closure(g, run, plan.rise, l, r)
    if (run.south) {
      footing(g, run, plan.rise, -run.half, -16)
      footing(g, run, plan.rise, 16, run.half)
      for (const s of [-1, 1]) {
        const x = 16 * s
        // Enclosed side return next to the approach lane. The foremost
        // end is hidden in the chamfered sill, leaving room for vehicles.
        g.box(
          stock.alloy,
          [x, plan.rise * 0.5 - 1, plan.v - 3.47],
          [0.282, plan.rise - 1.72, 5.732],
          0.061,
        )
      }
    } else footing(g, run, plan.rise, -run.half, run.half)
  }
}
