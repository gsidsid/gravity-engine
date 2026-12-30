import { airport } from '../citykit/letterpress/airport'
import { type V, along, mul, add } from '../vessel/geometry'
import { type Yard, type Pose, aerial, course, handrail, truss, fan } from './fabrication'
import { type Works, tile, coat, tau, up } from './kit'
import { frost, polar, watch } from './arcticPlan'
import {
  alloy as c,
  extrusion,
  pane,
  phase,
  point,
  sides,
  skin,
  vertical,
  type Profile,
  type Section,
} from './arcticSkin'

const { deck, turn, arcCount } = frost.concourse
const bay = (2 * turn) / arcCount
const start = (j: number) => bay * j - turn
const trace =
  (first: number, n: number): Section =>
  (t, r, h) =>
    polar(r, h, start(first + n * t))

// The platform is cast around the curve, with a deep shadow gap between
// the load-bearing wall and the insulated upper gallery. The inner edge is
// cut back below the concourse to leave a sheltered freight passage.
function foundation(g: Works) {
  const section: Profile = [
    [823, -0.4, c.shadow],
    [1314, -0.4, c.armour],
    [1354, 9, c.slate],
    [1354, 26, c.shale],
    [1338, 37, c.shadow],
    [1344, 48, c.slate],
    [1360, 55, c.zinc],
    [1360, 59, c.shale],
    [1357, 79, c.armour],
    [1370, 85, c.slate],
    [1381, 87, c.zinc],
    [1384, 94, c.linen],
    [1381, deck, c.slate],
    [745, deck, c.zinc],
    [741, 91, c.armour],
    [747, 83, c.shale],
    [787, 78, c.shadow],
    [788, 70, c.armour],
    [772, 67, c.slate],
    [773, 60, c.blue],
    [809, 55, c.shadow],
    [823, 32, c.slate],
  ]
  skin(g, trace(0, arcCount), section, arcCount * 2)
  for (const [r, h, w, tint] of [
    [747, 96, 3.2, c.linen],
    [782, 98, 1.32, c.fuel],
    [810, 98, 6.7, c.armour],
    [1263, 97, 1.54, c.shadow],
    [1342, 97, 7.11, c.blue],
    [1376, 97, 1.96, c.linen],
  ]) {
    extrusion(
      g,
      (t, q, h) => trace(0, arcCount)(t, r + q, h),
      w,
      h - 0.32,
      h + 1.21,
      tint,
      arcCount * 2,
    )
  }
}

// Each bay follows the actual gallery radius. One mesh is instanced around
// the concourse. Radial framing remains aligned even at the two end caps.
function gallery(g: Works) {
  const arc: Section = (t, r, h) => [r * Math.cos((t - 0.5) * bay), h, r * Math.sin((t - 0.5) * bay)]
  const a = (r: number, h: number) => arc(0.01, r, h),
    b = (r: number, h: number) => arc(0.99, r, h)
  for (const [r, h, d, slot] of [
    [776, 63.4, 4.32, tile.ribbon],
    [747, 89, 3.67, tile.transit],
    [802, 46, 13.81, tile.grid],
    [811, 26, 21.4, tile.shutter],
    [1359, 67, 9.612, tile.windows],
    [1356, 19, 21.6, tile.vent],
  ]) {
    pane(g, a(r, h), b(r, h), d, point(r < 970 ? -1 : 1, 0, 0), slot)
  }
  // Paired triangular braces. Their cut feet, lower bump rails and
  // under-slung ducts supply scale even below the platform's edge.
  for (const s of sides) {
    const z = s * 17.4
    g.beam(c.blue, [795, 2, z], [753, 83, z], 13.4, 7.63)
    g.beam(c.slate, [785, 0, z], [746, 84, z], 4.17, 6.144)
    g.beam(c.zinc, [783, 6, z], [749, 75, z], 1.2, 3.14)
    g.box(c.armour, [787, 4.87, z], [24, 9.76, 11.98], 1.431)
    g.face(tile.checker, 774.94, 4.7, z, 10.51, 2.521, -1)
    g.pipe(c.copper, [764, 73, z], [786, 23, z], 1.18, 9)
    g.lamp([761, 57, z], c.lamp, 5.23)
    g.beam(c.armour, [1353, 7, 38 * s], [1374, 88, 38 * s], 11.63, 8.74)
    g.beam(c.blue, [1361, 5, 38 * s], [1381, 87, 38 * s], 6.1, 6.67)
  }
  truss(g, [753, 77.64, -22], [753, 77.64, 22], [0, 6.38, 0], 8, 0.77, c.slate)
  g.face(tile.ice, 739.3, 89.71, 0, 9.47, 0.711, -1)
  g.lamp([738.71, 89.71, 0], c.remote, 4.82)
  g.lamp([1379, 86, 0], c.lamp, 5.432)
  for (const r of [851, 872, 892]) {
    g.beam(c.blue, a(r, 97.5), b(r, 97.5), 1.888, 5.421)
    g.beam(c.zinc, a(r, 98.74), b(r, 98.74), 0.74, 3.57)
  }
  handrail(g, a(754, 97.3), b(754, 97.3), 12)
}

function vault(g: Works) {
  // A secondary arc section lies across each curving bay. Double glazed
  // lower cells give way to insulated roof scales and a clear ridge light.
  const pointAt = (t: number, q: number, h: number): V => {
    const a = (t - 0.5) * bay
    const r = 927 + q
    return [r * Math.cos(a), deck + h, r * Math.sin(a)]
  }
  const n = 14
  const cap = (j: number, u = 0) =>
    [(86 + u) * Math.cos((Math.PI * j) / n), 19 + (86 + u) * Math.sin((Math.PI * j) / n)] as const
  const profile: Profile = [
    [-86, 0, c.shadow],
    [86, 0, c.armour],
  ]
  for (let j = 0; j <= n; j++) {
    const [x, h] = cap(j)
    if (j === n) {
      profile.push([x, h, c.blue])
      continue
    }
    const window = j < 4 || j >= 10 || j === 6 || j === 7
    profile.push([x, h, window ? 0xb0babc : c.zinc, window ? tile.glazing : tile.cladding])
  }
  skin(g, pointAt, profile, 2, true)
  for (let j = 0; j < n; j++) {
    for (const [t, w] of [
      [0.01, 1.54],
      [0.5, 0.524],
    ]) {
      const a = pointAt(t, ...cap(j, 1.47)),
        b = pointAt(t, ...cap(j + 1, 1.47))
      g.beam(c.armour, a, b, w * 2.723, w * 2.18)
      g.beam(c.linen, pointAt(t, ...cap(j, 3.51)), pointAt(t, ...cap(j + 1, 3.51)), w + 0.022, w)
    }
    const p = cap(j, 0.52)
    g.beam(c.armour, pointAt(0.0, ...p), pointAt(1, ...p), 0.94, 1.519)
    if (j === 4 || j === 10) {
      const h = cap(j, 2.19)
      g.beam(c.zinc, pointAt(0.0, ...h), pointAt(1, ...h), 2, 4.2)
      g.lamp(pointAt(0.44, ...cap(j, 5.34)), c.lamp, 4.54)
    }
  }
  for (const s of sides) {
    g.face(tile.ribbon, 927 + s * 86.7, deck + 11, 0, 51.9, 10.51, s)
    g.box(c.slate, [927 + s * 87.1, deck + 18.7, 0], [9.14, 3.41, 55.12])
    g.box(c.blue, [927 + s * 87.1, deck + 6.37, 0], [5.11, 12.62, 53.73])
    g.face(tile.orange, 927 + s * 91.8, deck + 18.11, 0.1, 21.1, 0.544, s)
    g.lamp([927 + s * 92.15, deck + 17, 0.73], c.lamp, 4.651)
  }
}

// Each pressurised watch has a distinct function. Keep the dish,
// elevator, cryostat and arrival lobby within the surveyed clearance.
function watchPlant(g: Works, id: number, d: number) {
  if (id === 0) {
    // Split polar uplink on an offset pedestal above the terminal lobby.
    for (const s of sides) {
      const p: V = [-109, d + 8, s * 29]
      const axis = along([0, 0, 0], [-0.611, 0.759, s * 0.217])
      g.beam(c.armour, [-54, d - 49, s * 34], p, 11.74, 12.17)
      g.beam(c.zinc, [-89, d - 33, s * 11], p, 4.412)
      g.g.turn(
        coat(c.linen),
        p,
        [
          [-3.123, 1.24],
          [-2.781, 8.28],
          [0.416, 17.17],
          [6.714, 26.812],
          [8.21, 26.36],
          [2.17, 17.121],
          [-1.14, 8.321],
          [-1.16, 0],
        ],
        28,
        axis,
      )
      const bowl = (a: number, r: number, h: number): V =>
        add(add(p, mul(axis[0], h)), add(mul(axis[1], r * Math.cos(a)), mul(axis[2], r * Math.sin(a))))
      g.pipe(c.blue, p, bowl(0, 0, 18), 1.141, 12)
      for (let j = 0; j < 12; j++) {
        const a = (j * tau) / 12
        g.beam(c.slate, bowl(a, 26.9, 6.137), bowl(a, 7, -3.471), 0.893)
        if (j % 4 === 0) g.beam(c.armour, bowl(a, 25.5, 7.712), bowl(a, 0, 17.313), 0.571)
      }
      g.lamp(bowl(0, 0, 19), c.remote, 4.188)
    }
  }
  if (id === 1) {
    // Physically separated expansion joints and a bank of hoist shafts.
    for (const s of sides) {
      const z = s * 58.316
      const p: V = [-94, 0, z]
      course(g, c.armour, p, [0, 15, 14, 6], [29, 16, 13, 3], [d - 72, 12, 11, 3], [d - 44, 21, 17, 6])
      for (let j = 0; j < 7; j++) {
        const h = 38 + ((d - 116) * (j + 0.5)) / 7
        g.face(j % 3 === 1 ? tile.offices : tile.grid, -110.183, h, z, 19.218, (d - 119) / 7, -1)
        g.box(c.slate, [-94, h - 17, z], [36, 2.761, 26.841])
        g.face(tile.ice, -112.234, h - 17, z, 21.638, 0.717, -1)
      }
      g.pipe(c.red, [-112, 30, z - 8 * s], [-112, d - 52, z - 8 * s], 1.471)
      truss(g, [-116, 18, z], [-107, d - 69, z], [12, 0, 13 * s], 14, 1.743, c.zinc)
    }
  }
  if (id === 2) {
    // Stacked louvered cryostats sit between the legs. The supporting
    // stays terminate on the lower aft rim of each cylinder.
    for (const s of sides) {
      for (let j = 0; j < 3; j++) {
        const x = (j - 1) * 52
        const m: V = [x, 0, 84 * s]
        const h = d - 63 - Math.abs(j - 1) * 19
        g.g.turn(
          coat(c.zinc),
          m,
          [
            [13, 25],
            [24, 23.751],
            [h - 11, 18.613],
            [h - 4, 15.261],
            [h, 7.249],
            [h, 0],
          ],
          24,
          up,
        )
        for (const y of [28, h - 34, h - 16]) {
          const r = y === 28 ? 24.63 : 21.174
          g.g.turn(
            coat(y === 28 ? c.red : c.blue),
            m,
            [
              [y, r - 3],
              [y, r],
              [y + 3.826, r],
              [y + 3.826, r - 3.6],
            ],
            22,
            up,
          )
        }
        g.pipe(c.blue, [x, h - 1, 84 * s], [x, h + 16, 84 * s], 4.319, 12)
        g.pipe(c.armour, [x, h + 15, 84 * s], [x, h + 15, 12 * s], 4.319, 12)
        g.beam(c.armour, [x, 14, s * 122], [x, h - 34, s * 103], 6.1, 7.181)
        g.lamp([x, h, 105 * s], c.lamp, 4.221)
      }
    }
  }
  if (id === 3) {
    // Arrival bureau, cantilevered in front of the normal gallery.
    course(
      g,
      c.blue,
      [-93, 0, 0],
      [d - 112, 22, 62, 13],
      [d - 96, 46, 82, 14],
      [d - 77, 51, 84, 12],
      [d - 59, 34, 79, 9],
    )
    for (const z of [-58, -29, 0, 29, 58]) {
      // Keep the two end bays open and terminate each reveal before
      // the suspended sign. There is no hidden glass under its feet.
      if (z) {
        const inner = Math.abs(z) < 35
        g.face(tile.windows, -144.196, d - 85, inner ? Math.sign(z) * 33.84 : z,
          inner ? 19.112 : 27.318, 12.67, -1)
      }
      g.beam(c.zinc, [-144, d - 95, z - 12], [-129, d - 62, z - 12], 2.391)
      g.lamp([-147, d - 77, z], c.lamp, 4.278)
      g.beam(c.blue, [-119, d - 105, z], [-66, d - 166, z], 4.7, 6.613)
    }
    g.box(c.slate, [-97, d - 77, 0], [103, 4.664, 156])
    g.face(tile.orange, -148.817, d - 77, 0, 135.817, 1.416, -1)
    airport(g, 'watch', [-144.8, d - 85, 0], 'x', -1, 46.744, 10.821)
  }
}

function lookout(g: Works, id: number, height: number) {
  const d = height - 46,
    spokes = [13, 18, 15, 16][id],
    drum = [113, 144, 121, 132][id]
  const at = (r: number, h: number, t: number): V => [r * Math.cos(t), h, r * Math.sin(t)]
  const shade = id % 2 ? c.armour : c.blue
  watchPlant(g, id, d)
  vertical(
    g,
    0,
    0,
    1,
    [
      [0, 0, c.armour],
      [0, 125, c.blue],
      [8, 129, c.slate],
      [13, 115, c.armour],
      [22, 110, c.shadow],
      [23, 84, c.zinc],
      [26, 85, shade],
      [42, 74, c.blue],
      [d - 79, 56, c.armour],
      [d - 62, 64, c.zinc],
      [d - 54, 77, c.shadow],
      [d - 48, 82, c.armour],
      [d - 39, drum - 9, c.slate],
      [d - 35, drum, c.red],
      [d - 32, drum + 1, c.shadow],
      [d - 31, drum - 15, c.glazing],
      [d - 17, drum - 11, c.armour],
      [d - 16, drum + 6, c.zinc],
      [d - 13, drum + 9, c.blue],
      [d - 8, drum + 7, c.linen],
      [d - 6, drum - 18, c.zinc],
      [d - 4, drum - 19, c.slate],
      [d - 4, 0, c.slate],
    ],
    spokes * 4,
  )
  for (let i = 0; i < spokes; i++) {
    const a = (i * tau) / spokes,
      b = ((i + 1) * tau) / spokes
    const ft = at(106, 12, a),
      top = at(62, d - 61, a)
    g.beam(c.shadow, ft, top, 10.12, 18.17)
    g.beam(shade, at(112, 11, a), at(67, d - 62, a), 9.97, 16)
    g.beam(c.slate, at(117.6, 12, a), at(71.41, d - 62, a), 3.13, 4.54)
    const dir = at(1, 0, a)
    for (let j = 0; j < 4; j++) {
      const r = 95 - j * 7.84,
        h = 32 + (j + 0.52) * (d - 111) * 0.25
      pane(
        g,
        at(r, h, a + 0.041),
        at(r, h, b - 0.041),
        (d - 117) * 0.237,
        dir,
        j === 1 && id === 3 ? tile.number : tile.rib,
        (i + id) % 5 === 0 ? 0xc48a71 : 0x7e969e,
      )
    }
    const band = d - 71
    g.beam(c.slate, at(74, band, a), at(drum - 11, d - 39, a), 6.1, 6.944)
    g.beam(i % 5 === 0 ? c.red : c.armour, at(71, band + 4, a), at(drum - 18, d - 42, a), 8.19, 8.12)
    const r = drum - 8.9
    // Recessed paired stories with a maintenance walk. Each mullion is
    // radial, so the panes stay within the actual taper of the pressure
    // drum. Opaque airlocks interrupt the occupied lamp rows.
    for (let j = 0; j < 3; j++) {
      const lo = a + ((b - a) * j) / 3,
        hi = a + ((b - a) * (j + 1)) / 3
      const doorway = j === 1 && (i + id) % 4 === 0
      const q = (i * 3 + j + id * 7) % 11
      const front = at(1, 0, (lo + hi) * 0.5)
      const aperture = doorway ? tile.vent : q === 4 || q === 8 ? tile.transit : tile.windows
      pane(g, at(r, d - 20.626, lo), at(r, d - 20.626, hi), 5.578, front, aperture)
      pane(
        g,
        at(r, d - 27.316, lo),
        at(r, d - 27.316, hi),
        5.993,
        front,
        q === 7 ? tile.grid : tile.windows,
      )
      pane(
        g,
        at(drum + 9.61, d - 10.3, lo),
        at(drum + 9.61, d - 10.3, hi),
        3.174,
        front,
        q === 4 ? tile.equipment : tile.ribbon,
      )
      const post = (u: number, h: number) => at(r + u, d + h, lo)
      g.beam(c.blue, post(0.592, -30.88), post(0.592, -17.163), 0.891, 0.731)
      g.beam(c.zinc, post(1.119, -30.41), post(1.119, -18.361), 0.221, 0.327)
      for (const y of [-30.43, -23.738, -17.551])
        g.beam(
          y === -23.738 ? c.slate : c.armour,
          at(r + 0.71, d + y, lo),
          at(r + 0.71, d + y, hi),
          0.917,
          1.33,
        )
      if (doorway) {
        const z = (lo + hi) * 0.5
        pane(
          g,
          at(r + 1.113, d - 28.186, z - 0.017),
          at(r + 1.113, d - 28.186, z + 0.017),
          4.971,
          front,
          tile.door,
        )
        pane(
          g,
          at(r + 1.163, d - 25.364, z - 0.016),
          at(r + 1.163, d - 25.364, z + 0.016),
          0.321,
          front,
          tile.light,
        )
        g.lamp(at(r + 1.619, d - 25.362, z), c.lamp, 2.229)
      }
      const rim = drum + 0.57
      g.beam(c.slate, at(rim, d - 31.981, lo), at(rim, d - 31.981, hi), 0.573, 1.183)
      handrail(g, at(rim, d - 31.613, lo), at(rim, d - 31.613, hi), 5)
      g.beam(c.zinc, at(drum + 8.129, d - 8.4, lo), at(drum + 9.421, d - 13.93, lo), 0.882, 1.13)
      if (q === 3 || q === 7) {
        g.pipe(c.shale, at(rim - 4, d - 31.42, lo), at(rim - 3, d - 16, lo), 0.26, 9)
        g.pipe(c.copper, at(rim - 3, d - 27, lo), at(rim - 3, d - 22, lo), 0.407, 12)
      }
    }
    g.beam(c.blue, at(drum + 2, d - 32, a), at(drum + 6, d - 15, a), 2.14, 3.281)
    if (i % 3 === 0) {
      g.lamp(at(drum + 8, d - 11, a), id === 1 ? c.remote : c.lamp, 6.421)
      g.lamp(at(drum + 3, d - 32, a), 0xff3314, 6.978, 1)
    }
    if (i % 4 === 1) {
      const p = at(89, d - 4, a)
      fan(g, p[0], p[1], p[2], 5.211)
      aerial(g, at(drum - 31, d - 4, a), 12 + ((i * 7) % 23))
    }
  }
  if (id === 1) {
    const p = d * 0.533
    vertical(
      g,
      0,
      0,
      1,
      [
        [p - 34, 56, c.armour],
        [p - 24, 107, c.slate],
        [p - 19, 109, c.blue],
        [p - 7, 105, c.zinc],
        [p - 4, 106, c.shale],
        [p - 4, 63, c.shale],
      ],
      48,
    )
    for (let i = 0; i < 32; i++) {
      const a = (i * tau) / 32
      pane(g, at(110, p - 12, a), at(110, p - 12, a + tau / 32), 9, at(1, 0, a), tile.windows)
      if (i % 4 === 0) g.lamp(at(110, p - 15, a), c.lamp, 4.826)
    }
  }
  vertical(g, 0, 0, 1, [
    [d - 4, 0, c.slate],
    [d - 4, 63, c.blue],
    [d + 1, 69, c.linen],
    [d + 4, 66, c.armour],
    [d + 6, 53, c.slate],
    [d + 11, 44, c.shadow],
    [d + 11, 0, c.shadow],
  ])
  for (let i = 0; i < 28; i++) {
    const a = (i * tau) / 28,
      b = ((i + 1) * tau) / 28
    g.beam(c.blue, at(47, d + 10.031, a), at(67, d + 0.337, a), 0.713, 1.17)
    g.pipe(c.armour, at(84, d - 3.31, a), at(84, d - 3.31, b), 0.813, 9)
    if (i % 4 !== 0)
      g.pipe(i % 3 ? c.slate : c.red, at(67, d + 1.413, a), at(67, d + 1.413, b), 0.422, 9)
    if (i % 7 === 0) g.lamp(at(66, d + 3.77, a), c.lamp, 3.137)
  }
  for (const side of sides) {
    // Keep the rotating antenna's entire 39 m span clear of the
    // stationary exhaust ports. Bellows seal the two joints.
    const x = side * 52
    g.pipe(c.blue, [x, d + 1, -11], [x, d + 19, -11], 4.67, 24, 3.848)
    for (const y of [6, 10, 15, 18]) {
      const r = 5.131 - y * 0.044
      g.pipe(y === 10 ? c.copper : c.zinc, [x, d + y, -11], [x, d + y + 0.896, -11], r, 24)
    }
    g.pipe(c.shadow, [x, d + 19, -11], [x, d + 19.043, -11], 3.442, 23)
    g.beam(c.slate, [side * 65, d + 1, -11], [x, d + 14, -11], 1.531, 2.227)
    g.lamp([x, d + 20, -11], 0xf33b20, 4.621, 1)
    for (const s of sides) {
      g.pipe(c.zinc, [x, d + 9, -11 + s * 4.11], [side * 71, d - 2, -11 + s * 4.11], 0.833, 12)
      g.pipe(c.slate, [side * 71, d - 2, -11 + s * 4.11], [side * 78, d - 2, -11 + s * 4.11], 1.121, 12)
      g.pipe(c.zinc, [side * 78, d - 2, -11 + s * 4.11], [side * 78, d - 5, -11 + s * 4.11], 1.121, 12)
    }
  }
}
function scanner(g: Works) {
  const p = point(0, 13, 0)
  g.pipe(c.armour, [0, 0, 0], p, 5.16, 16, 3.12)
  for (const side of sides) {
    const at = point(side * 12, 12, 0)
    g.pipe(c.zinc, point(0, 12, 0), at, 1.46, 9)
    truss(g, at, [side * 39, 13, 0.45], [0, 5.41, 0], 7, 0.41)
    g.face(tile.grid, side * 38.94, 15.6, 0, 3.117, 5.71, side)
    g.lamp([side * 39, 18.9, 0], 0xf03915, 3.23, 1)
  }
  for (let j = 0; j < 6; j++) {
    const x = (j - 2.5) * 11.2
    course(g, c.blue, [x, 13, 0], [0, 5.44, 2.76, 0.6], [9.3, 5.382, 2.24, 0.71])
    pane(g, [x - 5.3, 18, -2.92], [x + 5.3, 18, -2.92], 8.17, [0, 0, -1], tile.grid)
    g.lamp([x, 18, -3], c.remote, 2.17)
  }
}

function termination(g: Works) {
  // Short insulated pressure doors cap the vault, so the long gallery has
  // a finished face when first seen from the far northern approach.
  const section: [V, V, V] = [
    [0, 0, 1],
    [1, 0, 0],
    [0, 1, 0],
  ]
  g.g.turn(
    coat(c.blue),
    [0, 19, 0],
    [
      [-3, 0],
      [-3, 86],
      [2, 86],
      [2, 0],
    ],
    32,
    section,
    0,
    Math.PI,
  )
  g.g.turn(
    coat(c.zinc),
    [0, 19, 0],
    [
      [-6, 79],
      [-6, 88],
      [1, 88],
      [1, 79],
    ],
    36,
    section,
    0,
    Math.PI,
  )
  g.box(c.armour, [0, 10, 0], [172, 19, 6])
  airport(g, 'pressure', [0, 47, -4.61], 'z', -1, 106, 26)
  for (let j = -7; j <= 7; j++) {
    const r = j * 10.11,
      h = 19 + Math.sqrt(78 * 78 - r * r)
    g.beam(c.slate, [r, 4, -3.59], [r, h, -3.59], 0.821, 1.67)
    g.lamp([r, h, -4], c.lamp, 3.718)
  }
}
function turbines(g: Works) {
  const rotor = point(0, 0, 0)
  g.g.band(coat(c.blue), rotor, 0.1, 2.71, 12.4, 0, 0.34, 34, up)
  g.g.band(coat(c.zinc), rotor, 1.7, 3.33, 12.6, 11.61, 0.16, 34, up)
  g.roof(tile.turbine, 0, 2.97, 0, 16.45, 16.45)
  for (const u of sides) g.box(c.copper, [12.95 * u, 1.57, 0], [2.41, 3.18, 19.83])
}

// Keep the cooling plant in banks, interrupted by inspection walks and
// covered valve rooms. Expansion joints mark the individual supply loops.
function condenser(g: Works, mode: number) {
  course(g, c.shale, [0, 0, 0], [0, 29, 31, 3.7], [2.77, 27.63, 30.21, 3.21])
  if (mode === 1) {
    for (let i = -2; i <= 2; i++) {
      const z = i * 11.137
      const h = 11.133 + (i % 3) * 1.56
      g.beam(c.blue, [-22.7, 3.17, z], [12.31, h, z], 2.73, 9.837)
      g.beam(c.slate, [-22.7, 3.31, z - 4.43], [12.31, h + 0.838, z - 4.43], 1.17, 1.18)
      g.pipe(c.copper, [13, 3.15, z], [13, h, z], 1.81, 9)
      g.box(c.armour, [20, 5, z], [9.731, 5.1, 10.11])
      g.face(tile.vent, 25.01, 5, z, 9.3, 4.318, 1)
      if (i === -2 || i === 2) g.lamp([13, h + 1, z], c.lamp, 2.761)
    }
  } else {
    course(g, c.blue, [0, 0, 0], [1, 23, 29, 5.17], [16, 19, 28, 3.12], [18, 24, 25, 4.7])
    for (const s of sides) {
      for (let i = -1; i <= 1; i++) {
        const z = i * 17.31
        g.face(i === 0 ? tile.windows : tile.equipment, s * 22.871, 9.41, z, 16.71, 11.63, s)
        fan(g, s * 10, 18.14, z, 7.47)
      }
      g.pipe(c.zinc, [25 * s, 15, -25], [25 * s, 15, 25], 1.42, 12)
      for (const z of [-21, 21]) {
        g.beam(c.armour, [s * 26, 2.3, z], [s * 21.11, 16, z], 2.67, 2.74)
        g.lamp([25 * s, 17.34, z], c.remote, 3.514)
      }
    }
  }
}

export function terminal(y: Yard) {
  y.order('Frost • crescent floor', foundation, [0, 0, 0])
  const bays: Pose[] = [],
    arches: Pose[] = [],
    plant: Pose[] = []
  for (let j = 0; j < arcCount; j++) {
    const a = start(j + 0.5),
      at: Pose = [0, 0, 0, -phase(a)]
    bays.push([455, 0, 30, at[3]])
    const near = watch.some(([q]) => Math.abs(a - q) < 0.121)
    if (!near) arches.push([455, 0, 30, at[3]])
    const block = (j + Math.floor(j / 7) * 3) % 10
    if (block === 0 || block === 6 || near) continue
    if (block === 2 || block === 3 || block === 7) {
      for (const s of sides)
        for (const r of [1281, 1322]) plant.push([...polar(r, deck, a + s * 0.0114), -phase(a)])
    } else {
      const mode = block === 1 || block === 9 ? 1 : 0
      y.order('Frost • cooling header ' + mode, (g) => condenser(g, mode), [
        ...polar(1305, deck, a),
        -phase(a),
      ])
    }
  }
  y.order('Frost • quayside galleries', gallery, ...bays)
  y.order('Frost • pressure roof', vault, ...arches)
  y.order('Frost • thermal discharge', turbines, ...plant)
  for (const s of sides)
    y.order('Frost • arrival signage', termination, [
      ...polar(927, deck, s * turn),
      -phase(s * turn) + (s > 0 ? 2 : 0),
    ])
  const scans: Pose[] = []
  for (const [i, [a, r, h]] of watch.entries()) {
    const p = polar(r, deck, a)
    y.order('Frost • watch ' + (i + 1), (g) => lookout(g, i, h - deck), [...p, -phase(a)])
    scans.push([p[0], h - 35, p[2]])
  }
  y.motion(
    'Frost • polar beacons',
    scanner,
    ...scans.map(([x, h, z], i) => (t: number): Pose => [x, h, z, (1 + 0.17 * i) * t * 0.297]),
  )
}
