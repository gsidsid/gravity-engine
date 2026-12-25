import { inspections } from './arcticControl'
import { expressConvoy, type Inspection } from './arcticSchedule'
import { embankment } from './arcticEmbankment'
import { westBend } from '../districts/entrances'
import { assignVehicle } from './traffic'
import { add, type V } from '../vessel/geometry'
import { motor, fleet } from '../motorpool/index'
import { type Motion, type Yard, type Pose, handrail, truss, course, slab } from './fabrication'
import { type Works, tile, tau, coat } from './kit'
import { frost, railStops } from './arcticPlan'
import { alloy as c, sides, pane, skin, type Section } from './arcticSkin'

/** A straight or a constant-radius corner, parameterized by metres.
 * Parallel express tracks have their own lengths, so the same speed in
 * metres per second does not lock the two opposing schedules together. */
function circuit(x: number, z: number, r: number, y: number, centre = 0) {
  const a = x - r,
    b = z - r,
    length = 4 * (a + b) + tau * r
  const quarter = [b, a, b, a]
  const at = (distance: number): Pose => {
    let t = ((distance % length) + length) % length
    for (let i = 0; i < 4; i++) {
      const u = i === 0 || i === 3 ? a : -a
      const v = i < 2 ? b : -b
      const step = 2 * quarter[i]
      const dir = i * Math.PI * 0.5
      if (t < step)
        return [
          centre + u + r * Math.cos(dir) - (t - step) * Math.sin(dir),
          y,
          v + r * Math.sin(dir) + (t - step) * Math.cos(dir),
          -i,
        ]
      t -= step
      if (t <= r * Math.PI * 0.5) {
        const θ = dir + t / r
        return [centre + u + r * Math.cos(θ), y, v + r * Math.sin(θ), (-2 * θ) / Math.PI]
      }
      t -= r * Math.PI * 0.5
    }
    return [centre + x, y, -b, 0]
  }
  return { at, length }
}
const { x, z, r, h } = frost.railway
const route = circuit(x, z, r, h)

function rail(g: Works) {
  const along: Section = (t, q, b) => {
    const [u, y, v, turn = 0] = route.at(route.length * t)
    return [u + q * Math.cos(turn * Math.PI * 0.5), y + b, v - q * Math.sin(turn * Math.PI * 0.5)]
  }
  skin(
    g,
    along,
    [
      [-7, -9, c.shadow],
      [7, -9, c.shale],
      [11, -5, c.zinc],
      [11, -3, c.blue],
      [12, -1.8, c.linen],
      [12, -0.4, c.slate],
      [11, 0, c.armour],
      [-11, 0, c.zinc],
      [-12, -0.41, c.blue],
      [-12, -1.8, c.shale],
      [-11, -3, c.slate],
      [-11, -5, c.shadow],
    ],
    380,
    false,
  )
  for (const side of sides) {
    const radius = 5.82 * side
    // Exposed induction track, side wind deflector and a catenary filled
    // by strip optics. The open portion reveals each passing cabin.
    for (const u of [radius - 1.68, radius + 1.68]) {
      skin(
        g,
        along,
        [
          [u - 0.51, 0, c.shadow],
          [u + 0.51, 0, c.blue],
          [u + 0.57, 0.53, c.zinc],
          [u - 0.57, 0.53, c.armour],
        ],
        320,
        false,
      )
    }
    for (let j = 0; j < 252; j++) {
      const a = along(j / 252, side * 11.5, 1.48)
      const b = along((j + 1) / 252, side * 11.5, 1.48)
      g.beam(c.zinc, a, b, 0.82, 0.68)
      g.beam(c.blue, add(a, [0, -1.42, 0]), add(a, [0, 0.2, 0]), 0.877, 0.608)
      g.lamp(add(a, [0, 0.36, 0]), j % 7 === 0 ? c.lamp : c.remote, j % 7 === 0 ? 4.731 : 2.951)
    }
  }
}
function support(g: Works) {
  course(
    g,
    c.blue,
    [0, 0, 0],
    [0, 10, 13.5, 3],
    [6.1, 9.6, 13.1, 2.7],
    [9.6, 6.3, 8.7, 1.4],
    [33, 4.4, 6.1, 1.84],
  )
  slab(g, c.slate, [0, 2.1, 0], [22.83, 4.55, 27.84], 3.67)
  slab(g, c.armour, [0, h - 10.4, 0], [27.47, 4.11, 23.54], 3.674)
  for (const s of sides) {
    g.beam(c.shale, [5 * s, 6.31, 0], [11 * s, h - 12.37, 0], 3.68, 11.23)
    g.beam(c.slate, [6.9 * s, 6.37, 0], [12.48 * s, h - 12.37, 0], 1.74, 7.34)
    g.beam(c.red, [8.61 * s, 16, 0], [9.31 * s, 19, 0], 1.84, 8.717)
    g.beam(c.blue, [0, 29, 0], [8.73 * s, h - 12, 0], 3.94, 6.51)
    g.face(tile.vent, 10.73 * s, 13.11, 0, 6.73, 3.32, s)
    g.face(tile.orange, 13.82 * s, h - 10.28, 0, 11.13, 0.66, s)
    g.lamp([14.11 * s, h - 10.88, 0], c.lamp, 4.37)
  }
}
function cab(g: Works, nose: boolean, reverse = false) {
  // The splayed end is inside the 23.6 m pitch, leaving a working gap to
  // the following gangway at the tightest pair of curve tangencies.
  const sign = reverse ? -1 : 1
  const axes: [V, V, V] = [
    [0, 0, sign],
    [sign, 0, 0],
    [0, 1, 0],
  ]
  g.g.loft(
    coat(c.blue),
    [
      [-11.2, 2.1, 1.45, 0.61, 0, 2.67],
      [-9.9, 2.41, 1.81, 0.64, 0, 2.76],
      [7.14, 2.41, 1.81, 0.64, 0, 2.76],
      [10.2, 2.39, nose ? 1.17 : 1.72, 0.65, 0, nose ? 2.113 : 2.671],
      [11.31, 1.971, nose ? 0.61 : 1.43, 0.38, 0, nose ? 1.867 : 2.714],
    ],
    [0, 0, 0],
    axes,
  )
  g.g.loft(
    coat(c.zinc),
    [
      [-10.8, 1.88, 0.41, 0.26],
      [-8.1, 2.15, 0.67, 0.36],
      [6.98, 2.14, 0.69, 0.42],
      [nose ? 7.14 : 10.51, 1.64, 0.38, 0.38],
    ],
    [0, 4.18, 0],
    axes,
  )
  for (const s of sides) {
    g.face(tile.transit, 2.441 * s, 2.884, -0.91 * sign, 16.111, 1.771, s)
    g.box(c.red, [2.431 * s, 1.837, -0.922 * sign], [0.125, 0.34, 16.84])
    g.box(c.zinc, [2.434 * s, 3.739, -0.921 * sign], [0.118, 0.124, 17.362])
    g.face(tile.door, 2.454 * s, 2.581, 5.634 * sign, 1.421, 2.97, s)
    g.lamp([2.56 * s, 2.857, 2.363], c.lamp, 2.221)
    for (const d of sides) slab(g, c.shadow, [1.52 * s, 0.961, 7 * d], [1.52, 1.04, 4.44], 0.27)
  }
  if (nose) {
    g.sheet(
      tile.glazing,
      0xffffff,
      [
        [-1.89, 4.613, 7.122 * sign],
        [1.89, 4.613, 7.122 * sign],
        [1.81, 2.493, 11.31 * sign],
        [-1.81, 2.493, 11.31 * sign],
      ],
      [0, 1, sign],
    )
    for (const s of sides) g.lamp([1.48 * s, 1.52, 11.57 * sign], reverse ? 0xff3413 : c.remote, 3.846)
  }
}
function platform(g: Works) {
  // Transfer platform sits across the express. The crossing leaves a
  // continuous 10.6 m section above the rails.
  for (const s of sides) {
    const base = s * 33
    course(
      g,
      c.shale,
      [base, 0, 0],
      [0, 24, 127, 9],
      [6, 22, 126, 8],
      [46, 12, 118, 9],
      [53, 17, 126, 9],
    )
    slab(g, c.blue, [base, 56.3, 0], [43, 8.87, 262], 8.41)
    slab(g, c.zinc, [base, 60.4, 0], [47.26, 1.56, 268], 13.12)
    for (let i = -5; i <= 5; i++) {
      const z = i * 21.7
      g.face(tile.windows, 53.112 * s, 55.732, z, 21.326, 6.18, s)
      g.beam(c.blue, [base + s * 20, 4, z], [base + s * 16, 58, z], 4.221, 4.183)
      g.beam(c.zinc, [base + s * 11, 60, z], [base + s * 9, 81, z], 1.167, 2.1)
      g.beam(c.shale, [base + s * 11, 60, z], [base + s * 19, 75, z], 1.619, 1.491)
      g.face(tile.transit, base + 10.321 * s, 72.2, z, 20.238, 17.34, s)
      g.lamp([s * 14.141, 71, z], c.lamp, 4.111)
      if (i % 3 === 0) g.lamp([s * 51.11, 85, z], 0xf15123, 4.292, 1)
    }
  }
  const cover: Section = (t, x, y) => [x, 68 + y, t * 226 - 113]
  skin(
    g,
    cover,
    [
      [-51, 6, c.armour],
      [51, 6, c.zinc],
      [56, 9, c.blue],
      [54, 13, c.slate],
      [22, 24, c.linen],
      [-22, 24, c.slate],
      [-54, 13, c.zinc],
      [-56, 9, c.shale],
    ],
    8,
  )
  for (let j = -6; j <= 6; j++) {
    const z = 17.42 * j
    for (const s of sides) {
      g.beam(c.armour, [0, 92, z], [53 * s, 82, z], 1.94, 1.836)
      g.face(tile.orange, 56.05 * s, 77, z, 12.74, 1.083, s)
    }
  }
  pane(g, [31, 83.61, -113.07], [-31, 83.61, -113.07], 10, [0, 0, -1], tile.terminal)
  handrail(g, [-54, 61.47, -106], [-54, 61.47, 106], 65)
  truss(g, [-44, 71.3, -110], [44, 71.3, -110], [0, 4.121, 0], 16, 1.04)
}
export function buildRail(y: Yard) {
  y.order('Frost • interchange loop', rail, [0, 0, 0])
  const posts: Pose[] = []
  for (let j = 0; j < 198; j++) {
    const [x, , z, a] = route.at(((j + 0.5) / 198) * route.length)
    if (railStops.some(([u, v, hw, hd]) => Math.abs(x - u) < hw && Math.abs(z - v) < hd)) continue
    if (Math.hypot(x - westBend[0], z - westBend[1]) < 241) continue
    posts.push([x, 0, z, a])
  }
  embankment(y, posts)
  y.order('Frost • rail supports', support, ...posts)
  for (const [i, [x, z]] of railStops.entries())
    y.order('Frost • express stops', platform, [x, 0, z, i < 2 ? 0 : 1])
  const rows: Motion[][] = [[], [], []]
  for (const side of sides) {
    const delta = 5.82 * side
    const path = circuit(x + delta, z + delta, r + delta, h + 0.027)
    for (let train = 0; train < 8; train++) {
      const start = (train * 0.125 + 0.072 * (side + 1) + 0.023) * path.length
      for (let j = 0; j < 7; j++)
        rows[j === 0 ? 0 : j === 6 ? 2 : 1].push((t) => {
          const p = path.at(start + side * (23.3 * t - j * 23.62))
          if (side < 0) p[3] = (p[3] ?? 0) + 2
          return p
        })
    }
  }
  for (const [i, trains] of rows.entries())
    y.motion('Frost • express ' + i, (g) => cab(g, i !== 1, i === 2), ...trains)
}

export function buildRoad(y: Yard) {
  // Loops remain within the protected shoulders. The centreline of each
  // vehicle runs on one of the tracks painted on the independent apron.
  const roles = Array.from({ length: 17 }, (_, i) => fleet('frost', i))
  const groups: Motion[][] = roles.map(() => [])
  const routes: Motion[] = []
  const calls: Inspection[] = []
  for (const side of sides) {
    const convoy = expressConvoy(side)
    calls.push(...convoy.inspection)
    for (const [j, { at, odometer }] of convoy.entries.entries()) {
      const index = (j * 7 + 4 * side + 11 + 3 * Math.floor(j / 17)) % roles.length
      groups[index].push(at)
      assignVehicle(at, roles[index].role, odometer, undefined, 'frost')
      routes.push(at)
    }
  }
  for (const [i, stock] of roles.entries()) {
    const { role } = stock
    const name = 'Frost • ' + role + ' ' + i
    y.motion(name, (g) => motor(g, role, { ...stock, detail: 'road' }), ...groups[i])
    y.detail(name, (g) => motor(g, role, { ...stock, detail: 'near' }), 53)
  }
  inspections(y, calls)
  return routes
}
