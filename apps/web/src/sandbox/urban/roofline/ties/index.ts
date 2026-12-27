import { type Coating, Y } from '../../../vessel/geometry'
import { type House, seal, bronze, zinc } from '../../commons/district'
import { frame, clear, oriented, type Frame } from './survey'
import { rim, sill, shoulder, floor } from './cover'
import { type Kind, lantern } from './lantern'
import { extraction } from './extraction'

// Each passage is signed on the street drawing. The four limits are
// fractions along the EXPOSED beams and across the bridge. They are
// deliberately asymmetric to leave the service run beside the doors.
// The plus sign turns a small roof light across the passage.
type Bay = [
  kind: Kind | 'fan',
  left: number,
  right: number,
  front: number,
  rear: number,
  turn?: '+',
]
const crossings: Record<number, Bay[]> = {
  // Willow Mews, Rill House, Spinners, Alder and Hearthside.
  5: [['aisle', 0.063, 0.921, 0.208, 0.723]],
  25: [
    ['scoop', 0.048, 0.372, 0.187, 0.849],
    ['ridge', 0.437, 0.923, 0.331, 0.849],
  ],
  36: [
    ['pitch', 0.068, 0.311, 0.228, 0.831, '+'],
    ['aisle', 0.363, 0.938, 0.228, 0.671],
  ],
  45: [
    ['shade', 0.072, 0.855, 0.18, 0.492],
    ['pitch', 0.293, 0.919, 0.554, 0.866],
  ],
  56: [
    ['heat', 0.088, 0.688, 0.19, 0.792],
    ['fan', 0.723, 0.938, 0.211, 0.669],
  ],
  // Watermill discharge and the foundry heat-recovery court.
  66: [
    ['pitch', 0.062, 0.437, 0.172, 0.925, '+'],
    ['scoop', 0.483, 0.922, 0.181, 0.645],
  ],
  75: [
    ['heat', 0.074, 0.906, 0.158, 0.444],
    ['scoop', 0.203, 0.723, 0.519, 0.871],
    ['fan', 0.75, 0.91, 0.517, 0.883],
  ],
  // Maidens Hall, Fulmar House and the short carrels over Boatmans.
  122: [
    ['aisle', 0.041, 0.377, 0.193, 0.827],
    ['ridge', 0.422, 0.693, 0.281, 0.722],
    ['shade', 0.732, 0.97, 0.219, 0.916],
  ],
  165: [['shade', 0.103, 0.871, 0.27, 0.854]],
  175: [['pitch', 0.128, 0.829, 0.169, 0.931, '+']],
  // Reef and Tack cloth inspection, Proof House, Armature and Breakwater.
  212: [
    ['pitch', 0.061, 0.457, 0.219, 0.79],
    ['scoop', 0.527, 0.939, 0.169, 0.859],
  ],
  252: [
    ['scoop', 0.059, 0.673, 0.228, 0.561],
    ['heat', 0.179, 0.905, 0.639, 0.917],
    ['fan', 0.72, 0.913, 0.161, 0.559],
  ],
  265: [['fan', 0.213, 0.783, 0.206, 0.861]],
  275: [
    ['heat', 0.064, 0.515, 0.158, 0.746, '+'],
    ['scoop', 0.553, 0.942, 0.176, 0.859],
  ],
  // Bathhouse and rehearsal links. Each chamber in the baths has
  // a different function. The short one carries the moisture relief.
  304: [
    ['ridge', 0.037, 0.579, 0.186, 0.76],
    ['scoop', 0.632, 0.921, 0.278, 0.869],
  ],
  305: [['heat', 0.119, 0.812, 0.186, 0.886, '+']],
  315: [['aisle', 0.189, 0.943, 0.213, 0.883, '+']],
  // Clinic, college, records department and rooftop conservatories.
  325: [['scoop', 0.103, 0.801, 0.16, 0.813, '+']],
  335: [['pitch', 0.133, 0.863, 0.231, 0.779]],
  336: [['shade', 0.159, 0.869, 0.179, 0.916, '+']],
  346: [['ridge', 0.122, 0.738, 0.256, 0.827, '+']],
  356: [
    ['aisle', 0.073, 0.452, 0.197, 0.898, '+'],
    ['pitch', 0.516, 0.93, 0.173, 0.78],
  ],
  357: [['ridge', 0.113, 0.917, 0.168, 0.893]],
  365: [
    ['fan', 0.108, 0.458, 0.218, 0.763],
    ['shade', 0.533, 0.93, 0.158, 0.934, '+'],
  ],
  366: [['heat', 0.179, 0.772, 0.228, 0.739]],
  375: [
    ['scoop', 0.077, 0.416, 0.197, 0.878, '+'],
    ['shade', 0.498, 0.873, 0.176, 0.788, '+'],
  ],
}

// Cut each opening out of the substrate. Empty bands keep a single
// finish and no exposed joints. Two rails may share their station.
function bed(b: House, c: Frame, rows: Bay[]) {
  const { t, p } = b.d
  const ends = [...new Set([0, 1, ...rows.flatMap(([, u, v]) => [u, v])])].sort((x, y) => x - y)
  const face = (a: number, k: number, x: number, y: number) => {
    if (y > x) t.face(c.quad(a, k, x, y), p.flank, Y)
  }
  for (let j = 1; j < ends.length; j++) {
    const a = ends[j - 1],
      k = ends[j]
    let z = 0
    const slots = rows.filter(([, l, r]) => a >= l && k <= r).sort((a, b) => a[3] - b[3])
    for (const [, , , v, h] of slots) {
      face(a, k, z, v)
      z = h
    }
    face(a, k, z, 1)
  }
}

// The worker faces the array from a clear dry strip at its front.
// A covered inspection hatch has one pressure tab and two hinge shoes.
function service(b: House, c: Frame) {
  const { d } = b
  const { t, p } = d
  const width = Math.min(c.width * 0.419, 4.982)
  const u = (width * 0.5) / c.width
  const mid = 0.322
  const m: Coating = d.dry ? bronze : zinc
  const v = 0.067
  t.beam(d.iron, c.at(mid - u, v, 0.023), c.at(mid + u, v, 0.023), 0.086, 0.446)
  t.beam(m, c.at(mid - u + 0.003, v, 0.074), c.at(mid + u - 0.003, v, 0.074), 0.062, 0.391)
  for (const f of [0.126, 0.837]) {
    const x = mid - u + 2 * u * f
    t.beam(p.frame, c.at(x - 0.006, v, 0.091), c.at(x + 0.006, v, 0.091), 0.114, 0.466)
  }
  const a = 0.661
  const w = 0.57 / c.width
  const z = 0.224 / c.depth
  t.beam(seal, c.at(a - w, v, 0.045), c.at(a + w, v, 0.045), 0.106, 0.482)
  t.beam(p.frame, c.at(a - w, v, 0.107), c.at(a + w, v, 0.107), 0.047, 0.397)
  for (const f of [-0.734, 0.734]) {
    const u = a + w * f
    t.pipe(m, c.at(u, v - z, 0.124), c.at(u, v - z * 0.27, 0.124), 0.055, 7)
  }
  const p0 = c.at(a, v + z * 0.234, 0.136)
  t.pipe(d.accent, p0, [p0[0], p0[1] + 0.042, p0[2]], 0.091, 8)
}

// The eave closes the walls at the original signed bridge height.
// The lowest return is 565 mm below it. All bridges retain at least
// 197 mm of opaque lintel above the nearest window rebate.
export function crossingRoof(b: House) {
  const { d, top } = b
  const { t, p } = d
  if (!d.mid) {
    t.face(b.points(top), p.flank, Y)
    return
  }
  const eave = rim(d, oriented(b.outline), top)
  const y = top + floor
  const q = clear(b, eave)
  const rows = crossings[100 * d.edition + 10 * d.role + b.index]
  if (!q || !rows) {
    t.face(
      eave.map(([x, z]) => [x, y, z]),
      p.flank,
      Y,
    )
    return
  }
  shoulder(d, eave, q, y)
  const c = frame(q, y)
  bed(b, c, rows)
  for (const [use, u, v, k, z, turn] of rows) {
    const opening = c.quad(u, v, k, z).map(([x, , z]): [number, number] => [x, z])
    if (turn) opening.push(opening.shift()!)
    const w = sill(d, opening, y)
    if (use === 'fan') extraction(d, w)
    else lantern(d, w, use)
  }
  if (d.fine) service(b, c)
}
