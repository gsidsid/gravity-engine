import type { Yard } from '../../port/fabrication'
import type { Works } from '../../port/kit'
import { metal, milled, formedTube } from '../../port/metalwork'
import { type V, type Coating, Y } from '../../vessel/geometry'
import {
  mounts,
  cast,
  stack,
  strip,
  skin,
  railings,
  signs,
  finish as m,
  placement,
  type Mount,
} from './section'
import {
  type Court,
  type DriveNode,
  type StationAccess,
  driveHeight,
  cornerX,
  cornerZ,
  radius,
  roadCenter,
  laneHalf,
  street,
  nose,
  parking,
  shuttleBay,
  transferStop,
  taxiStalls,
} from './access'
import { text } from './booth'
import { parkedCab } from '../../citykit/mobility/motor/parked'

const pavement = metal.grit(0x485159)
const asphalt = metal.grit(0x343b41)
const verge = metal.grit(0xa99d85)
const porcelain = metal.ceramic(0xe7e2d7)
const midnight = metal.carbon(0x1a262e)
const teat = metal.optic(0xc7efe4)

type Profile = (offset: number, y: number) => V[]
function loop(far: boolean): Profile {
  return (offset, y) => {
    const p: V[] = []
    const n = far ? 3 : 13
    for (let i = 0; i < 4; i++) {
      const x = i === 0 || i === 3 ? cornerX : -cornerX
      const z = roadCenter + (i < 2 ? cornerZ : -cornerZ)
      for (let k = 0; k <= n; k++) {
        const a = ((i + k / n) * Math.PI) / 2
        p.push([x + (radius + offset) * Math.cos(a), y, z + (radius + offset) * Math.sin(a)])
      }
    }
    return p
  }
}

// Offset all pavements from the same curved curb. The marking is narrow
// even at the tangent points. Open the corner at a real driveway only.
function plaza(w: Works, branch: number, far: boolean) {
  const g = w.g,
    profile = loop(far)
  const bottom = profile(laneHalf, -1.26),
    edge = profile(laneHalf, 0)
  function join(a: V[], b: V[], coat: Coating, wall = false, gate = false) {
    for (let j = 0; j < a.length; j++) {
      const k = (j + 1) % a.length,
        x = (a[j][0] + a[k][0]) * 0.5,
        z = (a[j][2] + a[k][2]) * 0.5
      const out: V = wall ? [x, 0, z - roadCenter] : Y
      if (
        gate &&
        branch !== 2 &&
        (branch === 0 ? z > 51.5 && Math.abs(x) < 1 : x * branch > 35 && Math.abs(z - roadCenter) < 1)
      ) {
        const d = Math.hypot(a[j][0] - a[k][0], a[j][2] - a[k][2])
        for (const [u, v] of [
          [0, 0.5 - (street + 0.3) / d],
          [0.5 + (street + 0.3) / d, 1],
        ]) {
          const point = (row: V[], t: number): V => [
            row[j][0] + t * (row[k][0] - row[j][0]),
            row[j][1],
            row[j][2] + t * (row[k][2] - row[j][2]),
          ]
          g.face([point(a, u), point(a, v), point(b, v), point(b, u)], coat, out)
        }
      } else g.face([a[j], a[k], b[k], b[j]], coat, out)
    }
  }
  const ribbon = (offset: number, y: number, width: number, coat: Coating, gate = false) =>
    join(profile(offset - width / 2, y), profile(offset + width / 2, y), coat, false, gate)
  g.face(bottom, m.jet, [0, -1, 0])
  join(bottom, edge, m.iron, true)
  join(profile(-laneHalf, 0), edge, asphalt)
  g.face(profile(-laneHalf, 0), pavement, Y)
  ribbon(laneHalf - 0.31, 0.014, 0.139, porcelain, true)
  ribbon(-laneHalf + 0.31, 0.014, 0.136, m.amber)
  // Alternating broad spaces outboard of a public island. Wheel stops and
  // charger conduits face inwards so arriving taxis can turn uninterrupted.
  cast(w, verge, [0, 0.073, roadCenter], 26.55, 0.161, 7.34, 2.12)
  for (const x of [-19, -8, 8, 19]) {
    cast(w, m.iron, [x, 0.243, roadCenter], 3.982, 0.201, 3.48, 0.88)
    cast(w, m.linen, [x, 0.429, roadCenter], 4.137, 0.191, 3.62, 0.981)
  }
  for (const s of signs) {
    const z = roadCenter + s * 11.781
    for (const t of signs) {
      for (let i = 0; i < 6; i++) {
        const x = t * (4.137 + i * 4.278)
        strip(w, porcelain, x, 0.015, z, 0.118, 8.08)
        if (i === 5 || far) continue
        g.box(m.iron, [x + t * 2.139, 0.094, roadCenter + s * 8.134], [2.438, 0.196, 0.272])
        strip(w, m.amber, x + t * 2.139, 0.195, roadCenter + s * 8.134, 1.316, 0.192)
      }
    }
  }
  if (far) return
  join(profile(laneHalf + 0.014, -0.223), profile(laneHalf + 0.014, -0.433), m.brass, true)
  join(profile(laneHalf + 0.014, -0.717), profile(laneHalf + 0.014, -0.794), m.opal, true)
  ribbon(laneHalf - 0.69, 0.017, 0.062, m.brass, true)
  // Crossings link station doors, the central waiting island and each
  // side frontage. No markings lead into a vehicle barrier.
  for (const side of signs) {
    for (let i = -4; i <= 4; i++) {
      const dz = roadCenter + side * 20 + i * 0.738
      if (side !== 1 || branch !== 0) strip(w, m.ivory, 0, 0.023, dz, 4.02, 0.362)
      if (side !== branch) strip(w, m.ivory, side * 36 + i * 0.738, 0.023, roadCenter, 0.376, 4.131)
    }
    for (const t of signs) {
      const x = side * 17.66,
        z = roadCenter + t * 20,
        d = -t
      strip(w, porcelain, x, 0.019, z, 3.614, 0.178)
      for (const q of signs)
        g.face(
          [
            [x + d * 0.643, 0.02, z + 0.688 * q],
            [x + d * 1.933, 0.02, z],
            [x + d * 0.823, 0.02, z],
          ],
          porcelain,
          Y,
        )
    }
  }
  for (let i = -6; i <= 6; i++) strip(w, m.amber, i * 0.994, 0.016, roadCenter - 23.252, 0.627, 0.171)
  if (branch === 2) {
    // The innermost rails sit flush so the shuttle can withdraw from
    // its charging stand in either direction.
    const z = roadCenter + parking
    strip(w, midnight, shuttleBay, 0.019, z, 1.77, 3.47)
    for (const side of signs) {
      strip(w, m.brass, shuttleBay + side * 0.742, 0.026, z, 0.083, 3.018)
      strip(w, m.amber, shuttleBay + side * 1.78, 0.018, z, 0.172, 6.417)
      for (let j = -4; j <= 4; j++)
        strip(w, m.iron, shuttleBay + side * 0.339, 0.026, z + j * 0.328, 0.512, 0.239)
      strip(w, m.green, shuttleBay + side * 1.784, 0.026, z + 3.342, 0.119, 0.191)
    }
  }
}

function shelter(w: Works, fine: boolean) {
  const g = w.g
  // The canopy covers the pedestrian throat, leaving the lane and both
  // car door envelopes free. No poles in front of the stair opening.
  skin(
    w,
    m.talc,
    m.jet,
    -14.21,
    14.21,
    [
      [3.506, 3.811],
      [3.79, 5.179],
      [3.793, 6.684],
      [3.582, 8.027],
    ],
    0.236,
  )
  g.box(m.reed, [0, 3.381, 7.851], [28.437, 0.343, 0.364])
  g.box(m.opal, [0, 3.222, 7.991], [27.949, 0.084, 0.164])
  for (const x of [-12.387, -8.746, 8.746, 12.387]) {
    cast(w, m.graphite, [x, 0.094, 6.311], 0.361, 0.203, 0.372, 0.148)
    g.beam(m.iron, [x, 0.114, 6.311], [x, 2.789, 6.171], 0.233, 0.253)
    g.beam(m.iron, [x, 2.279, 6.18], [x, 3.414, 7.791], 0.149, 0.173)
    g.beam(m.iron, [x, 2.279, 6.18], [x, 3.445, 4.366], 0.149, 0.173)
    g.box(m.brass, [x, 1.243, 6.302], [0.262, 0.254, 0.254])
    if (fine)
      for (const s of signs)
        g.pipe(m.zinc, [x + s * 0.14, 0.326, 6.311], [x + s * 0.14, 2.31, 6.177], 0.034, 10)
  }
  for (const side of signs) {
    // The raised waiting area replaces the old coplanar end of the
    // pavement. A narrow lit lip brings the stop to the door threshold.
    cast(w, verge, [side * 10.666, -0.257, 5.976], 3.734, 0.712, 2.389, 0.377)
    cast(w, m.iron, [side * 10.631, 0.078, nose + 0.126], 2.968, 0.137, 0.095, 0.059)
    strip(w, m.opal, side * 10.631, 0.152, nose + 0.124, 1.748, 0.063)
    cast(w, m.iron, [side * 10.631, 0.259, 5.26], 1.381, 0.498, 0.31, 0.064)
    cast(w, m.linen, [side * 10.631, 0.526, 5.26], 1.444, 0.104, 0.352, 0.083)
    const x = side * 10.617
    g.box(midnight, [x, 2.63, 7.574], [3.378, 0.78, 0.141], fine ? 0.051 : 0)
    text(w, side > 0 ? 'B2' : 'A1', [x, 2.646, 7.668], 0.421, m.opal)
    for (const t of signs) g.box(m.iron, [x + t * 1.21, 3.121, 7.563], [0.074, 0.422, 0.076])
    if (fine)
      for (let j = 0; j <= 10; j++)
        g.box(m.brass, [x - 1.281 + j * 0.256, 0.594, 5.26], [0.222, 0.044, 0.679], 0.007)
  }
  for (const x of [-10.64, -4.921, 0, 4.921, 10.64]) {
    g.box(m.opal, [x, 3.489, 5.812], [2.984, 0.156, 0.214])
    w.lamp([x, 3.227, 5.815], 0xffd9af, 2.89, -0.632)
  }
}

function utility(w: Works, close: boolean) {
  const g = w.g
  cast(w, m.jet, [0, 0.213, 0], 0.414, 0.143, 0.272, 0.062)
  stack(
    w,
    m.iron,
    [0, 0, 0],
    [0.239, 0.326, 0.228, 0.047],
    [1.423, 0.344, 0.194, 0.051],
    [1.827, 0.416, 0.271, 0.077],
  )
  cast(w, m.ivory, [0, 1.922, 0], 0.448, 0.261, 0.305, 0.088)
  if (close) {
    milled(g, m.graphite, [0, 1.411, 0.239], 0.554, 0.546, 0.108, 0.077, 0.018)
    formedTube(
      g,
      m.graphite,
      [
        [0.316, 1.437, 0.22],
        [0.53, 1.396, 0.41],
        [0.592, 0.397, 0.384],
        [0.21, 0.411, 0.407],
        [0.173, 0.96, 0.211],
      ],
      0.042,
      0.154,
      10,
    )
    for (let j = 0; j < 4; j++) g.box(m.zinc, [-0.132, 0.577 + 0.063 * j, 0.227], [0.256, 0.036, 0.043])
  }
  g.box(teat, [0, 1.557, 0.297], [0.302, 0.079, 0.038])
  g.box(m.honey, [0, 2.032, 0.211], [0.655, 0.135, 0.201])
}

function deck(mount: Mount, court: Court) {
  const { part, pose, site, far } = mount
  const { branch } = court
  part('arrivals ' + (far ? 'far' : branch), (w) => plaza(w, far ? 2 : branch, far), [pose()])
  part(
    'platform shafts',
    (w) => {
      stack(
        w,
        m.iron,
        [0, 0, 0],
        [-1, 1.173, 1.225, 0.156],
        [-0.19, 0.816, 0.914, 0.141],
        [0, 1.417, 1.63, 0.162],
      )
    },
    court.posts.map(([x, z, height]) => pose(x, -0.984, z, 0, Math.max(0.184, height - 0.984))),
  )
  const delta = site.base - court.site.base
  const gate = pose(0, -delta, 0)
  if (delta < 0.02) {
    part(
      'promenade bridge',
      (w) => {
        cast(w, verge, [0, -0.344, nose / 2], 7.047, 0.688, nose / 2, 0.042)
        if (!far) {
          for (const s of signs) {
            strip(w, m.brass, s * 6.142, 0.012, nose / 2, 0.091, nose)
            strip(w, m.iron, s * 6.41, 0.012, nose / 2, 0.178, nose)
          }
          strip(w, m.amber, 0, 0.017, nose - 0.421, 14.037, 0.192)
        }
      },
      [gate],
    )
  } else {
    part(
      'terrace stair ' + delta,
      (w) => {
        skin(
          w,
          m.iron,
          m.jet,
          -7.047,
          7.047,
          [
            [0, 0],
            [delta, nose],
          ],
          0.785,
        )
        if (far) return
        const n = Math.ceil(delta / 0.172)
        for (let j = 1; j <= n; j++) {
          const y = (delta * j) / n,
            v = (nose * (j - 1)) / n
          strip(w, verge, 0, y, v + nose / (2 * n), 14.094, nose / n)
          w.g.face(
            [
              [-7.047, y, v],
              [7.047, y, v],
              [7.047, y - delta / n, v],
              [-7.047, y - delta / n, v],
            ],
            m.stone,
            [0, 0, -1],
          )
          strip(w, m.zinc, 0, y + 0.009, v + 0.057, 14.024, 0.093)
        }
        for (const x of [-6.899, -0.621, 0.621, 6.899]) railings(w, [x, 0, 0], [x, delta, nose], true)
      },
      [gate],
    )
  }
  if (far) return
  part(
    'taxi shelter',
    (w) => shelter(w, false),
    [pose()],
    (w) => shelter(w, true),
    52,
  )
  part(
    'charge posts',
    (w) => utility(w, false),
    signs.flatMap((s) =>
      [-21.258, -12.702, 8.424, 21.258].map((x) => pose(x, 0, roadCenter + s * 6.762, s === 1 ? 0 : Math.PI)),
    ),
    (w) => utility(w, true),
    34,
  )
  const bays = taxiStalls(site.seed)
  for (const t of [0, 1]) {
    const poses = bays.filter((q) => q.variant === t).map(({ x, z, turn }) => pose(x, 0, z, turn))
    part(
      'local shuttle ' + t,
      (w) => parkedCab(w, t, false),
      poses,
      (w) => parkedCab(w, t, true),
      42,
    )
  }
}

// Keep the transfer inside the surveyed road envelope. The boarding
// strip follows both shoulders of the grade change to meet the sidewalk
// at the junction. The return trip leaves from this same stop.
function boardingCurb(w: Works, path: DriveNode[]) {
  const end = path.at(-1)!.d
  const stop = end - transferStop
  const at = (distance: number, k: number, h: number): V => {
    let i = path.length - 2
    while (i > 0 && path[i].d > distance) i--
    const a = path[i],
      b = path[i + 1]
    const t = (distance - a.d) / (b.d - a.d)
    const x = (p: DriveNode) => p.x - p.s * k
    const z = (p: DriveNode) => p.z + p.c * k
    return [
      x(a) * (1 - t) + x(b) * t,
      driveHeight(a, k) * (1 - t) + driveHeight(b, k) * t + h,
      z(a) * (1 - t) + z(b) * t,
    ]
  }
  const g = w.g
  const first = stop - 6.37,
    last = end - 0.163
  const joints = [
    first,
    first + 1.86,
    last - 2.4,
    last,
    ...path.map((p) => p.d).filter((d) => d > first && d < last),
  ]
  joints.sort((a, b) => a - b)
  const height = (d: number) => 0.023 + 0.139 * Math.min(1, (d - first) / 1.86, (last - d) / 2.4)
  const edge = -3.028,
    back = -4.06
  for (let i = 1; i < joints.length; i++) {
    const a = joints[i - 1],
      b = joints[i],
      h = height(a),
      k = height(b)
    if (b - a < 0.0001) continue
    g.face([at(a, edge, h), at(b, edge, k), at(b, back, k), at(a, back, h)], verge, Y)
    for (const side of signs) {
      const r = side === 1 ? edge : back
      const A = at(a, r, h),
        B = at(b, r, k)
      g.face([A, B, at(b, r, -0.02), at(a, r, -0.02)], m.iron, [
        side * (A[2] - B[2]),
        0,
        side * (B[0] - A[0]),
      ])
    }
    if (a < stop + 3.7) {
      const near = edge - 0.096
      g.face(
        [
          at(a, near, h + 0.007),
          at(b, near, k + 0.007),
          at(b, near - 0.102, k + 0.007),
          at(a, near - 0.102, h + 0.007),
        ],
        m.amber,
        Y,
      )
    }
  }
  // The lit flag stands behind the door travel, beyond the end of
  // the car. Its grounded shank avoids both the waiting area and rail.
  const post = (k: number, h: number) => at(stop + 3.63, k, h)
  g.pipe(m.iron, post(-3.841, 0.14), post(-3.841, 0.381), 0.143, 10)
  g.pipe(m.zinc, post(-3.841, 0.357), post(-3.841, 2.91), 0.056, 10)
  g.beam(midnight, post(-3.852, 2.667), post(-3.164, 2.667), 0.475, 0.192)
  g.beam(m.green, post(-3.893, 2.918), post(-3.151, 2.918), 0.064, 0.197)
  g.beam(m.opal, post(-3.779, 2.419), post(-3.193, 2.419), 0.097, 0.057)
  w.lamp(post(-3.564, 2.374), 0xffd6a1, 1.93, -0.619)
  const bar = stop + 2.901
  g.face(
    [
      at(bar, -2.818, 0.019),
      at(bar + 0.24, -2.818, 0.019),
      at(bar + 0.24, -0.317, 0.019),
      at(bar, -0.317, 0.019),
    ],
    porcelain,
    Y,
  )
}

// All road strips use the continuous tangent normal from the signed path.
// Edge supports land below the surveyed grade, with no moving cars or
// fixtures crossing the pre-existing traffic lanes at the junction.
function approach(w: Works, path: DriveNode[], distant: boolean) {
  boardingCurb(w, path)
  const point = (p: DriveNode, k: number, h = 0): V => [p.x - p.s * k, driveHeight(p, k) + h, p.z + p.c * k]
  const g = w.g
  let post = 12,
    light = 35
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      b = path[i]
    // The station swaps as a whole at 600 m. A pilot can still be
    // beside the outer portion of a long drive at that distance.
    const far = distant && b.d < 420
    const band = (m: Coating, start: number, finish: number, h: number, k = h, normal: V = Y) => {
      g.face([point(a, start, h), point(b, start, h), point(b, finish, k), point(a, finish, k)], m, normal)
    }
    const cuts = a.bank || b.bank ? [-street, 0, street] : [-street, street]
    for (let j = 1; j < cuts.length; j++) {
      band(asphalt, cuts[j - 1], cuts[j], 0)
      band(m.iron, cuts[j - 1], cuts[j], -0.74, -0.74, [0, -1, 0])
    }
    for (const sign of signs) {
      const k = sign * street
      band(m.iron, k, k, -0.74, 0, [-sign * a.s, 0, sign * a.c])
      if (far) continue
      band(m.ivory, k * 0.894, k * 0.923, 0.012)
      band(m.iron, k * 0.979, k, 0.162)
      band(m.iron, k * 0.979, k * 0.979, 0.162, 0, [sign * a.s, 0, -sign * a.c])
      if (b.y - b.ground > 1.82 && i > 1 && i < path.length - 1) {
        g.beam(m.iron, point(a, k * 0.975, 0.714), point(b, k * 0.975, 0.714), 0.119, 0.095)
        g.beam(m.iron, point(a, k * 0.975, 0.117), point(a, k * 0.975, 0.717), 0.084)
      }
    }
    const toStop = path.at(-1)!.d - transferStop - b.d
    // Shared transfer throat. Break the lane divider where the sole
    // outbound shuttle moves across for its stop.
    if (!far && (toStop > 31 || (toStop > 4 && i % 2 === 1))) {
      band(m.amber, -0.128, -0.037, 0.017)
      band(m.amber, 0.037, 0.128, 0.017)
    }
    if (b.d >= post && i < path.length - 1) {
      post = b.d + 18
      if (b.y - b.ground > 0.39) {
        cast(
          w,
          m.iron,
          [b.x, b.ground + (b.y - b.ground) / 2 - 0.633, b.z],
          0.897,
          b.y - b.ground + 0.376,
          1.047,
          0.213,
        )
        g.beam(m.iron, point(b, -3.781, -0.764), point(b, 3.781, -0.764), 0.712, 1.42)
      }
    }
    if (b.d >= light && i < path.length - 2) {
      light = b.d + 35
      if (far) continue
      const edge = street * 0.966
      g.beam(m.iron, point(b, edge, 0.025), point(b, edge, 4.783), 0.118, 0.118)
      g.beam(m.zinc, point(b, edge, 4.692), point(b, edge - 1.372, 5.393), 0.125, 0.143)
      g.beam(m.opal, point(b, edge - 1.273, 5.369), point(b, edge - 2.134, 5.369), 0.144, 0.244)
      w.lamp(point(b, edge - 1.761, 5.197), 0xffdda1, 3.744, -0.521)
    }
  }
}

export function stationAccess(yard: Yard, access: StationAccess, level: 'near' | 'far') {
  for (const court of access.courts) deck(mounts(yard, court.frame, level), court)
  if (access.paths.length) {
    const start = access.paths[0][0]
    const tag = 'Concourse • ' + level + ' • roads ' + start.x + ' ' + start.z
    const origin = { ...access.courts[0].frame, x: 0, z: 0, base: 0, turn: 0 }
    yard.order(
      tag,
      (w) => {
        for (const path of access.paths) approach(w, path, level === 'far')
      },
      placement(origin),
    )
  }
}
