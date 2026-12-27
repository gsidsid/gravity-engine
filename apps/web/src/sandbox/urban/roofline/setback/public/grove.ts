import type { Terrace } from '../lot'
import { along, type V } from '../../../../vessel/geometry'
import { metal } from '../../../../port/metalwork'
import { Z } from '../../../commons/district'
import { leaf } from '../living/foliage'
import { amber, brass, slate, vertical } from './fittings'

const earth = metal.grit(0x382c24)
const bark = metal.grit(0x544538)
const twig = metal.grit(0x665639)
const laurel = [0x375837, 0x4f7139, 0x68883f, 0x85a357, 0x99ae5a].map(metal.grit)
const olive = [0x4f5734, 0x666f40, 0x7c884e, 0x97a66b, 0xabb673].map(metal.grit)
const juniper = [0x2c5244, 0x406347, 0x507b5a, 0x6e936d, 0x83aa78].map(metal.grit)

export function foliage(s: Terrace) {
  return s.d.ice ? juniper : s.d.dry ? olive : laurel
}

// The ends of each tapered segment are buried in the parent branch
// and in a fork. Keep the silhouette round without hidden end caps.
function stem(s: Terrace, a: V, b: V, r: number, tip: number, n: number) {
  const length = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
  s.d.t.turn(
    r > 0.04 ? bark : twig,
    a,
    [
      [0, r],
      [length, tip],
    ],
    n,
    along(a, b),
  )
}

export function internode(a: V, b: V, f: number): V {
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]
}

// Ground rosettes. Older outside blades spread and droop below the
// central spear. Smaller ones also grow in the specimen cups and café.
export function spray(s: Terrace, at: V, radius: number, rise: number, phase: number, count = 8) {
  const palette = foliage(s)
  for (let j = 0; j < count; ++j) {
    const f = j / count
    const theta = phase + j * 2.39996
    const reach = radius * (0.87 + 0.102 * Math.cos(theta * 3.7) - f * 0.479)
    const span = reach * (s.d.dry ? 0.149 : 0.221)
    leaf(
      s.d,
      at,
      theta,
      reach,
      rise * (0.142 + f * 0.677),
      span,
      rise * (0.386 - 0.197 * f),
      palette[1 + Math.floor(f * 3)],
      count > 5 ? (j === 0 ? 2 : 1) : 0,
    )
  }
}

// A pair of side shoots leaves each branch at the knee. Leaves alternate
// along each shoot. The small silver olive is trained outwards. Juniper
// holds its short sprays close to the leader, angled into the branches.
function branch(s: Terrace, knee: V, tip: V, theta: number, scale: number, young: boolean) {
  const { d } = s
  const palette = foliage(s)
  stem(s, knee, tip, 0.019, 0.004, 3)
  // The larger shoulders sit on the outside of each shoot, alternating
  // with the shorter leaves. Keep the extra contour on these and on
  // the lower tips visible to a seated visitor.
  const outer = Math.cos(theta * 1.37) > 0 ? 1 : 0
  for (let i = 0; i < 8; i++) {
    const f = (i + 1) / 8
    const dir = (i % 2 === 0 ? 1 : -1) * (1.24 - f * 0.975)
    const a = theta + dir + Math.sin(theta * 2.14 + i * 1.543) * 0.217
    const broad = i === outer + 2 || i === outer + 4
    const len = scale * ((broad ? 0.269 : 0.18) + 0.032 * Math.sin(i * 2.81 + theta))
    const reach = len * (d.ice ? 0.733 : 1)
    const extent = len * (d.ice ? 0.216 : d.dry ? 0.174 : 0.304)
    const lift = (d.ice ? 0.033 : -0.096) + 0.214 * f + 0.077 * Math.cos(a * 4.613)
    const shade = palette[(young ? 1 : 0) + (i > 5 ? 2 : 0) + (i % 2)]
    leaf(
      d,
      internode(knee, tip, f),
      a,
      reach,
      lift,
      extent,
      0.046 + len * 0.211,
      shade,
      broad || (i === 7 && !young) ? 1 : 0,
    )
  }
}

// A pot with a recessed soil well and a shielded ring below its lip.
// The tree is trained to the available crown radius. Keep both the
// spread and the axis of the real crown when simplifying the branches.
export function tree(s: Terrace, x: number, z: number, radius: number, phase = 0) {
  const { d } = s,
    { t, mid, fine, ice, dry } = d
  const green = foliage(s)
  const h = (ice ? 2.38 : dry ? 1.94 : 2.228) + 0.168 * Math.cos(phase)
  const w = Math.min(0.646, radius * 0.523)
  if (!mid) {
    d.flat(slate, x, 0.497, z, w * 1.62, 0.994)
    d.flat(bark, x, 1.175, z, 0.14, 0.883)
    t.face(
      [
        [x - radius, h, z],
        [x, h + 1.065, z],
        [x + radius, h, z],
        [x, h - 0.571, z],
      ],
      green[2],
      Z,
    )
    return
  }
  const lean = Math.sin(phase) * 0.133 * radius
  const fork: V = [x + lean, 1.31, z + 0.073]
  const crown: V = [x - lean, h + (ice ? 0.604 : 0.488), z]
  stem(s, [x, 0.673, z], fork, 0.089, 0.057, fine ? 7 : 4)
  stem(s, fork, crown, 0.062, 0.012, fine ? 6 : 3)
  if (!fine) {
    t.turn(
      d.clay,
      [x, 0, z],
      [
        [0, w * 0.694],
        [0.759, w],
        [0.759, 0],
      ],
      6,
      vertical,
    )
    for (let i = 0; i < 3; i++) {
      const a = phase + 2.0944 * i
      const end: V = [
        x + radius * 0.396 * Math.cos(a),
        h - 0.304 + 0.23 * i,
        z + radius * 0.396 * Math.sin(a),
      ]
      stem(s, fork, end, 0.041, 0.013, 3)
      for (let j = -1; j <= 1; j++)
        leaf(
          d,
          end,
          a + j * 1.239,
          radius * (ice ? 0.402 : 0.549),
          0.122 + j * 0.259,
          radius * 0.289,
          0.317,
          green[2 + (i % 2)],
          0,
        )
      leaf(d, crown, a, radius * 0.478, -0.276, radius * 0.303, 0.353, green[3], 0)
    }
    return
  }
  const root: V = [x, 0, z]
  t.turn(
    d.clay,
    root,
    [
      [0, w * 0.694],
      [0.118, w * 0.727],
      [0.547, w * 0.959],
      [0.692, w],
      [0.757, w * 0.947],
      [0.76, w * 0.87],
      [0.682, w * 0.848],
    ],
    12,
    vertical,
  )
  t.turn(
    earth,
    root,
    [
      [0.694, w * 0.873],
      [0.694, 0],
    ],
    12,
    vertical,
  )
  t.turn(
    brass,
    root,
    [
      [0.651, w + 0.012],
      [0.693, w + 0.012],
      [0.693, w * 0.983],
    ],
    12,
    vertical,
  )
  t.turn(
    amber,
    root,
    [
      [0.647, w * 0.986],
      [0.651, w + 0.012],
    ],
    12,
    vertical,
  )
  for (let j = 0; j < 8; j++) {
    const f = j / 8
    const a = phase + j * 2.39996
    const reach = radius * (ice ? 0.577 - 0.295 * f : 0.668 - 0.153 * f)
    const y = h - 0.333 + 0.772 * f + 0.083 * Math.sin(2.62 * a)
    const limb = internode(fork, crown, 0.059 + 0.615 * f)
    const knee: V = [x + 0.559 * reach * Math.cos(a), y - 0.136, z + 0.559 * reach * Math.sin(a)]
    stem(s, limb, knee, 0.04 - f * 0.021, 0.019, 4)
    for (const k of [-1, 1]) {
      const b = a + k * (0.295 + 0.077 * Math.sin(a * 1.472))
      const tip: V = [x + reach * Math.cos(b), y + k * 0.123, z + reach * Math.sin(b)]
      branch(s, knee, tip, a + k * 0.632, radius, j >= 4)
    }
  }
  spray(s, crown, 0.298 * radius, ice ? 0.416 : 0.299, phase, 7)
  for (let j = 0; j < 4; j++) {
    const a = phase + (Math.PI * j) / 2
    spray(s, [x + w * 0.614 * Math.cos(a), 0.689, z + w * 0.614 * Math.sin(a)], w * 0.412, 0.236, a, 4)
  }
}
