import { type V, add, sub, mul, unit, cross, along } from '../vessel/geometry'
import { coat, tau, tile, type Works } from './kit'
import { facade } from './fabrication'
import { alloy as c, sides } from './arcticSkin'

type Station = [x: number, beam: number, depth: number, height: number]

// Arctic short-haul recovery skiffs. A lenticular pressure hull transitions
// into the low swept fairing around the two coolant jackets. All dimensions
// here are in metres, measured from the rotation axis of the refit slip.
function jacket(
  g: Works,
  rows: Station[],
  steps: number,
  finish: (i: number, a: number) => number,
  power: number,
  exhaust = false,
) {
  const signed = (x: number) => (Math.abs(x) < 1e-8 ? 0 : Math.sign(x) * Math.pow(Math.abs(x), power))
  const point = (i: number, a: number): V => {
    const [x, beam, depth, h] = rows[i]
    return [x, h + signed(Math.cos(a)) * depth, signed(Math.sin(a)) * beam]
  }
  const normal = (i: number, a: number) => {
    const gradient = sub(point(i, a + 0.013), point(i, a - 0.013))
    const along = sub(point(Math.min(i + 1, rows.length - 1), a), point(Math.max(0, i - 1), a))
    return unit(cross(gradient, along))
  }
  for (let k = 0; k < steps; k++) {
    const a = (k * tau) / steps,
      b = ((k + 1) * tau) / steps
    for (let j = 1; j < rows.length; j++) {
      const mid = (a + b) * 0.5,
        n = normal(j, mid)
      const panel = [point(j - 1, a), point(j - 1, b), point(j, b), point(j, a)]
      const surface = finish(j, mid)
      if (surface === c.glazing) {
        g.sheet(tile.glazing, 0xa2b9bc, panel, n)
      } else {
        g.g.face(panel, coat(surface), n, [
          normal(j - 1, a),
          normal(j - 1, b),
          normal(j, b),
          normal(j, a),
        ])
      }
    }
  }
  // Neither a closing face nor a thin skin may cross the nozzle. Carry the
  // trailing fairing down to the lip of the radial manifold.
  if (exhaust) {
    const row = rows.length - 1
    const inner = (a: number): V => [60.77, 16.913 + 4.115 * Math.cos(a), 4.115 * Math.sin(a)]
    for (let i = 0; i < steps; i++) {
      const a = (i * tau) / steps,
        b = ((i + 1) * tau) / steps
      const rim = point(row, a),
        end = point(row, b)
      g.g.face([rim, end, inner(b), inner(a)], coat(i % 4 ? c.shale : c.slate), [1, 0, 0])
      if (i % 4 === 0) g.beam(c.armour, rim, inner(a), 0.274, 0.34)
    }
  }
  for (const i of exhaust ? [0] : [0, rows.length - 1])
    g.g.face(
      Array.from({ length: steps }, (_, k) => point(i, (k * tau) / steps)),
      coat(c.armour),
      [i ? 1 : -1, 0, 0],
    )
}

const hull: Station[] = [
  [-78, 1.614, 0.73, 15.73],
  [-75, 5.66, 3.34, 15.57],
  [-67, 10.41, 6.497, 16.17],
  [-59, 13.81, 8.031, 17.037],
  [-46, 16.928, 9.561, 17.63],
  [-38, 18.74, 10.87, 18.371],
  [-28, 21.528, 11.62, 18.84],
  [-5, 25.107, 12.233, 18.971],
  [6, 26.124, 12.319, 18.835],
  [12, 26.081, 12.131, 18.685],
  [34, 21.117, 10.412, 17.426],
  [48, 15.871, 8.984, 17.228],
  [56, 12.14, 7.791, 17.014],
  [61, 11.543, 7.144, 16.98],
]
const wing: Station[] = [
  [-62, 9.77, 3.17, 14.411],
  [-44, 23.96, 4.19, 14.316],
  [-21, 35.45, 5.413, 14.813],
  [14, 38.623, 6.194, 15.119],
  [24, 38.129, 6.061, 15.181],
  [41, 34.13, 4.713, 14.916],
  [54, 22.955, 3.379, 14.489],
  [59, 12.841, 2.263, 14.118],
]
const canopy: Station[] = [
  [-64, 4.019, 1.987, 22.052],
  [-59, 7.331, 2.119, 24.167],
  [-53, 9.871, 3.117, 25.056],
  [-50, 10.842, 3.961, 25.918],
  [-43, 11.297, 4.163, 27.747],
  [-36, 11.781, 4.672, 28.039],
  [-29, 10.844, 4.831, 28.117],
  [-25.411, 10.493, 4.534, 28.093],
  [-16, 8.073, 2.387, 28.877],
]

// A fixture is located by the same section angle and longitudinal
// interpolation as the loft, then offset along the local surface normal.
// This keeps the pressure hatches and seals flush on both sides.
function fittings(g: Works, side: number, near: boolean) {
  function surface(rows: Station[], power: number) {
    const powerOf = (x: number) => Math.sign(x) * Math.abs(x) ** power
    const at = (x: number, a: number): V => {
      let k = 1
      while (k < rows.length - 1 && x > rows[k][0]) k++
      const row = (i: number): V => [
        x,
        rows[i][3] + powerOf(Math.cos(a)) * rows[i][2],
        side * powerOf(Math.sin(a)) * rows[i][1],
      ]
      const t = (x - rows[k - 1][0]) / (rows[k][0] - rows[k - 1][0])
      return add(mul(row(k - 1), 1 - t), mul(row(k), t))
    }
    const normal = (x: number, a: number) =>
      mul(
        unit(cross(sub(at(x, a + 0.003), at(x, a - 0.003)), sub(at(x + 0.1, a), at(x - 0.1, a)))),
        side,
      )
    const point = (x: number, a: number, lift = 0) => add(at(x, a), mul(normal(x, a), lift))
    const sheet = (
      tile: number,
      l: number,
      r: number,
      top: number,
      bottom: number,
      h: number,
      tint = 0xffffff,
    ) => {
      if (side < 0) [l, r] = [r, l]
      g.sheet(
        tile,
        tint,
        [point(l, top, h), point(r, top, h), point(r, bottom, h), point(l, bottom, h)],
        normal((l + r) / 2, (top + bottom) / 2),
      )
    }
    return { point, normal, sheet }
  }
  const f = surface(hull, 0.693)
  const b = surface(canopy, 0.459)
  const x = -50.184,
    a = 1.153
  const hatch = f.point(x, a),
    axis = along(hatch, add(hatch, f.normal(x, a)))
  const band = (material: number, start: number, end: number, r: number, bore = 0) =>
    g.g.band(coat(material), hatch, start, end, r, bore, 0.071, near ? 32 : 16, axis)
  band(c.shadow, -1.07, 0.293, 2.481)
  band(c.zinc, 0.277, 0.491, 2.304, 1.897)
  band(c.armour, 0.285, 0.341, 1.818)
  band(c.copper, 0.332, 0.439, 1.613, 1.497)
  band(c.shale, 0.341, 0.46, 0.674)
  for (let i = 0; i < 8; i++) {
    const u = (tau * (i + 0.5)) / 8
    const p = add(hatch, add(mul(axis[1], 2.089 * Math.cos(u)), mul(axis[2], 2.089 * Math.sin(u))))
    g.g.band(coat(i % 4 ? c.armour : c.red), p, 0.451, 0.568, 0.138, 0, 0, 6, axis)
  }
  const frame = (x: number, y: number): V =>
    add(hatch, add(mul(axis[0], 0.481), add(mul(axis[2], x), mul(axis[1], y))))
  for (const t of sides) {
    g.beam(c.armour, frame(t * 1.11, -0.74), frame(t * 1.11, 0.74), 0.13, 0.181)
    g.beam(c.fuel, frame(0.14 * t, 0.08), frame(1.17 * t, 0.08), 0.143, 0.176)
  }
  // Bolt-on storm shutters around the long slitted bridge.
  const bridge = [-63, -59, -53, -50, -43, -36, -29, -25.411]
  for (const k of bridge.slice(1)) {
    for (let j = 0; j < 6; j++) {
      const q = 0.714 + j * 0.184
      g.beam(c.armour, b.point(k, q, 0.079), b.point(k, q + 0.184, 0.079), 0.242, 0.201)
    }
  }
  for (let j = 1; j < bridge.length; j++) {
    const x = bridge[j - 1],
      end = bridge[j]
    for (const a of [0.714, 1.783])
      g.beam(c.slate, b.point(x, a, 0.166), b.point(end, a, 0.166), 0.354, 0.233)
    if (near && j >= 2)
      b.sheet(
        j === 3 ? tile.orange : tile.ice,
        x + 0.193,
        end - 0.194,
        1.511,
        1.529,
        0.173,
        j % 2 ? 0x6b624f : 0x473930,
      )
  }
  f.sheet(tile.number, -57.236, -54.289, 1.114, 1.369, 0.18)
  f.sheet(tile.checker, -45.317, -38.761, 1.276, 1.367, 0.13)
  f.sheet(tile.company, -45.318, -38.773, 0.965, 1.21, 0.128)
  f.sheet(tile.vent, -64.4, -59.36, 1.183, 1.427, 0.131)
  for (const j of [2, 3, 5, 7, 9, 10, 11, 12]) {
    const xx = hull[j][0]
    for (let k = 2; k < (near ? 12 : 6); k++) {
      const q = (tau * k) / (near ? 48 : 24),
        r = (tau * (k + 1)) / (near ? 48 : 24)
      g.beam(j === 9 ? c.copper : c.armour, f.point(xx, q), f.point(xx, r), 0.171, 0.188)
      if (near && k % 2 && (j === 7 || j === 3 || j === 11)) {
        const p = f.point(xx, q, 0.061)
        g.pipe(c.zinc, p, f.point(xx, q, 0.164), 0.14, 6)
      }
    }
  }
  if (!near) return
  for (let j = 0; j < 5; j++) {
    const x = -64.611 + 0.932 * j
    g.beam(c.zinc, f.point(x, 1.192, 0.163), f.point(x, 1.403, 0.167), 0.141, 0.129)
  }
  const arrays = [
    [-62.65, -59.33, 0.624],
    [-45, -40.354, 0.651],
    [16, 23.441, 0.737],
    [36.811, 44.623, 0.874],
    [49.11, 54.277, 1.311],
  ]
  for (const [a, b, q] of arrays) {
    f.sheet(tile.equipment, a, b, q, q + 0.213, 0.181)
    f.sheet(tile.orange, a, b, q - 0.063, q - 0.043, 0.121, 0x917645)
    for (const u of [a, b])
      g.beam(c.armour, f.point(u, q - 0.027, 0.17), f.point(u, q + 0.242, 0.179), 0.145, 0.172)
    for (const h of [q, q + 0.223])
      g.beam(c.slate, f.point(a, h, 0.162), f.point(b, h, 0.16), 0.13, 0.144)
  }
  for (const j of [4, 5, 6, 9, 10, 11]) {
    const x0 = hull[j][0],
      x1 = hull[j + 1][0]
    const a = j > 8 ? 0.393 : 0.727
    for (const q of [a, a + 0.109]) {
      g.pipe(q === a ? c.armour : c.copper, f.point(x0, q, 0.11), f.point(x1, q, 0.11), 0.171)
      for (const t of [0.12, 0.441, 0.927]) {
        const x = x0 + (x1 - x0) * t
        g.pipe(c.zinc, f.point(x, q, 0.11), f.point(x + 0.297, q, 0.11), 0.238)
      }
    }
  }
  for (let j = 0; j < 6; j++) {
    const x = -74.31 + 1.241 * j
    g.pipe(c.shale, f.point(x, 1.541, 0.061), f.point(x, 1.541, 0.193), 0.162, 8)
  }
  const radar = f.point(-69.321, 1.528)
  const bore = along(radar, add(radar, f.normal(-69.321, 1.528)))
  for (const [m, r, d] of [
    [c.armour, 0.838, 0.155],
    [c.zinc, 0.713, 0.331],
    [c.shadow, 0.547, 0.371],
    [c.blue, 0.329, 0.547],
  ])
    g.g.band(coat(m), radar, -0.11, d, r, 0, 0.072, 18, bore)
  g.lamp(f.point(-69.321, 1.528, 0.573), c.remote, 1.246)
}

function thruster(g: Works, x: number, y: number, z: number, near: boolean) {
  const p: V = [x, y, z],
    n = near ? 44 : 20
  g.g.turn(
    coat(c.shadow),
    p,
    [
      [-2, 4.148],
      [1.3, 3.979],
      [4.023, 4.911],
      [4.23, 4.911],
      [4.611, 4.631],
      [3.021, 3.934],
      [0.06, 2.846],
      [0.017, 0],
    ],
    n,
  )
  // Annular coolant jacket and a deep, dark stator at the throat. Keep
  // the guide vanes recessed behind the ablative bell and actuator arms.
  g.g.band(coat(c.armour), p, 0.025, 0.472, 2.824, 2.413, 0.071, n)
  g.g.turn(
    coat(c.slate),
    p,
    [
      [0.027, 1.17],
      [0.901, 0.923],
      [1.44, 0.241],
      [1.45, 0],
    ],
    n,
  )
  g.g.band(coat(c.copper), p, 0.722, 0.856, 1.019, 0.87, 0.029, n)
  if (near)
    for (let j = 0; j < 21; j++) {
      const at = (phase: number, r: number, d: number): V =>
        add(p, [d, Math.cos(((j + phase) * tau) / 21) * r, Math.sin(((j + phase) * tau) / 21) * r])
      g.g.face(
        [at(0, 0.918, 0.623), at(0.6, 1.07, 0.14), at(1.72, 2.513, 0.11), at(1.41, 2.511, 0.492)],
        coat(j % 3 ? c.slate : c.armour),
        [1, 0, 0],
      )
      g.pipe(c.zinc, at(0, 0.918, 0.623), at(1.41, 2.511, 0.492), 0.039, 5)
    }
  g.g.band(coat(c.copper), p, 0.372, 1.471, 4.186, 3.77, 0.061, n)
  g.g.band(coat(c.slate), p, 3.806, 4.341, 4.992, 4.714, 0.081, n)
  g.g.band(coat(c.zinc), p, 4.253, 4.399, 4.959, 4.778, 0.021, n)
  for (let i = 0; i < (near ? 18 : 9); i++) {
    const angle = (tau * i) / (near ? 18 : 9)
    const radial = (u: number, r: number): V => add(p, [u, r * Math.cos(angle), r * Math.sin(angle)])
    g.beam(c.armour, radial(0.071, 4.171), radial(3.971, 4.976), 0.302, 0.471)
    if (near) {
      g.pipe(c.zinc, radial(-1.11, 4.868), radial(2.12, 4.519), 0.079, 8)
      g.pipe(c.copper, radial(0.383, 4.751), radial(1.847, 4.567), 0.147, 8)
      g.pipe(c.zinc, radial(3.929, 4.893), radial(4.49, 4.893), 0.098, 6)
    }
  }
}

function coolant(g: Works, s: number, near: boolean) {
  const z = s * 33.271
  const origin: V = [0, 15.517, z],
    n = near ? 44 : 22
  g.g.turn(
    coat(c.slate),
    origin,
    [
      [-35, 0.11],
      [-32, 3.42],
      [-27, 5.46],
      [-19, 7.377],
      [-8, 8.14],
      [18, 8.64],
      [29, 8.465],
      [44, 6.876],
      [51, 5.811],
      [53, 5.187],
      [52.78, 4.093],
    ],
    n,
  )
  g.g.turn(
    coat(c.linen),
    origin,
    [
      [-36, 0.04],
      [-33, 3.101],
      [-27, 5.53],
      [-21, 7.199],
      [-16, 7.83],
      [-7, 8.283],
    ],
    n,
  )
  g.g.turn(
    coat(c.copper),
    origin,
    [
      [-14.3, 7.987],
      [-10.42, 8.244],
    ],
    n,
  )
  g.g.turn(
    coat(c.enamel),
    origin,
    [
      [-6.832, 8.283],
      [14.71, 8.693],
    ],
    n,
  )
  g.g.turn(
    coat(c.blue),
    origin,
    [
      [21.32, 8.787],
      [27.31, 8.634],
      [36.71, 7.842],
    ],
    n,
  )
  for (const [x, r] of [
    [-7, 8.467],
    [17, 8.891],
    [30, 8.643],
    [46, 7.227],
    [49, 6.612],
  ]) {
    g.g.band(coat(c.shadow), origin, x - 0.433, x + 0.711, r, r - 0.86, 0.14, n)
    g.g.band(coat(c.zinc), origin, x - 0.203, x + 0.227, r + 0.024, r - 0.47, 0.074, n)
  }
  for (const side of sides) {
    const at = (x: number, y: number, r: number): V => [x, 15.517 + y, z + side * r]
    g.g.loft(coat(c.armour), [
      [-19, 0.77, 0.8, 0.28, 15.1, z + side * 6.87],
      [-4, 1.973, 1.113, 0.62, 15.613, z + side * 8.036],
      [25, 1.49, 1.171, 0.34, 15.964, z + side * 8.37],
      [45, 0.59, 1.062, 0.26, 15.971, z + side * 6.276],
    ])
    g.beam(c.copper, at(-2, 1.184, 9.04), at(19, 1.186, 9.37), 0.416, 0.23)
    if (side === s) {
      facade(g, tile.company, at(5, 0.24, 9.542), 10.43, 2.146, 'z', s)
      facade(g, tile.vent, at(21, 0.35, 9.624), 5.327, 1.779, 'z', s)
    }
    if (near)
      for (let j = -3; j < 9; j++) {
        const theta = 0.298 * j,
          co = Math.cos(theta),
          si = Math.sin(theta)
        g.pipe(
          j % 3 ? c.armour : c.slate,
          at(31, 8.37 * co, 8.37 * si),
          at(46, 6.94 * co, 6.94 * si),
          0.132,
          8,
        )
      }
  }
  // Paired dorsal vapour lines, sunken inspection covers and folded fins.
  for (const q of sides) {
    const u = z + q * 1.623
    g.pipe(c.armour, [-11, 23.118, u], [19, 24.14, u], 0.443, 8)
    g.pipe(c.zinc, [19, 24.14, u], [36, 22.781, u], 0.416, 8)
    if (near)
      for (let k = 0; k < 6; k++)
        g.pipe(
          c.blue,
          [-9 + k * 4, 23.252 + k * 0.133, u],
          [-8.67 + k * 4, 23.26 + k * 0.133, u],
          0.534,
          11,
        )
  }
  const fin = [
    [19, 20.69, 33.073],
    [39, 17.69, 33.461],
    [54, 33.61, 41.734],
    [47, 34.71, 41.918],
  ]
  const A = fin.map(([x, y, z]): V => [x, y, z * s])
  const B = A.map((v) => add(v, [0, 0, 1.034 * s]))
  g.g.face(A, coat(c.red), [0, 0, -s])
  g.g.face(B, coat(c.linen), [0, 0, s])
  for (let j = 0; j < 4; j++) {
    const k = (j + 1) % 4
    g.g.face([A[j], B[j], B[k], A[k]], coat(j === 3 ? c.copper : c.armour), [
      j === 1 ? 1 : -1,
      j === 0 ? -1 : 1,
      0,
    ])
  }
  g.beam(c.red, A[2], A[3], 1.49, 1.694)
  if (near) {
    const section = (x: number, h: number): V => {
      const bottom = add(mul(B[0], 1 - x), mul(B[1], x))
      const top = add(mul(B[3], 1 - x), mul(B[2], x))
      return add(add(mul(bottom, 1 - h), mul(top, h)), [0, 0, s * 0.091])
    }
    const l = s === 1 ? 0.312 : 0.741,
      r = s === 1 ? 0.741 : 0.312
    g.sheet(
      tile.number,
      0xddddc8,
      [section(l, 0.872), section(r, 0.872), section(r, 0.593), section(l, 0.593)],
      [0, 0, s],
    )
    for (const t of [0.134, 0.219, 0.293, 0.464])
      g.beam(c.zinc, section(0.018, t), section(0.973, t), 0.146, 0.183)
    g.beam(c.armour, section(0.826, 0.033), section(0.826, 0.914), 0.316, 0.276)
    for (const u of [0.091, 0.52, 0.921]) {
      const at = section(0.826, u)
      g.pipe(c.copper, at, add(at, [0, 0, 0.417 * s]), 0.313, 8)
    }
  }
  g.beam(c.armour, A[0], A[3], 0.962, 1.397)
  g.lamp(B[3], s < 0 ? 0xef6035 : 0x8dcaac, 3.07, 1)
  thruster(g, 52, 15.517, z, near)
}

export function skiff(g: Works, near = false) {
  const n = near ? 48 : 24
  jacket(
    g,
    wing,
    n,
    (i, a) => (Math.cos(a) < -0.18 ? c.shadow : i === 2 || i === 5 ? c.copper : c.blue),
    0.52,
  )
  jacket(
    g,
    hull,
    n,
    (i, a) => {
      const d = Math.cos(a)
      if (d < -0.11) return d < -0.62 ? c.shadow : c.armour
      if (i === 2 || i === 9) return d > 0.229 ? c.red : c.shale
      return d > 0.166 ? [c.linen, 0x9da7ab, c.linen, c.zinc][i % 4] : c.slate
    },
    0.693,
    true,
  )
  jacket(
    g,
    canopy,
    near ? 32 : 16,
    (i, a) => {
      if (Math.cos(a) > 0.612 || i >= 7) return c.linen
      if (i === 1) return c.blue
      return c.glazing
    },
    0.459,
  )
  const nose: V = [-78, 15.73, 0]
  g.g.band(coat(c.shale), nose, -0.39, 0.137, 0.674, 0, 0.072, 16)
  g.g.band(coat(c.zinc), nose, -0.47, -0.334, 0.636, 0.47, 0.041, 16)
  g.g.band(coat(c.blue), nose, -0.499, -0.334, 0.421, 0, 0.044, 16)
  for (const s of sides) {
    coolant(g, s, near)
    fittings(g, s, near)
    g.beam(c.blue, [-34.91, 30.728, s * 11.57], [-26.12, 31.217, s * 10.776], 1.63, 1.471)
    g.g.loft(coat(c.armour), [
      [-29, 1.279, 2.739, 0.732, 26.814, s * 16.147],
      [-9, 2.693, 3.491, 0.816, 28.813, s * 16.313],
      [14, 2.184, 3.819, 1.11, 28.637, s * 16.331],
      [31, 0.76, 2.46, 0.367, 24.686, s * 14.71],
    ])
    g.box(c.shale, [2.12, 31.12, s * 16.341], [15.024, 1.018, 5.556], 0.331)
    g.roof(tile.vent, 2.12, 31.659, s * 16.341, 14.41, 5.002)
    for (const x of [-21.17, 16.93]) {
      g.beam(c.copper, [x, 29.13, s * 12.328], [x + 6.47, 24.11, s * 27.483], 1.826, 2.47)
      g.beam(c.zinc, [x + 6.47, 24.11, s * 27.483], [x + 6.496, 21.1, s * 31.38], 1.425, 2.41)
    }
    for (const x of [-39, 27]) {
      const z = s * (x < 0 ? 12.31 : 25.131),
        foot: V = [x, 3.992, z]
      g.pipe(c.shadow, [x, 14, z - 1.91 * s], foot, 1.473, 12)
      g.pipe(c.armour, [x + 8, 13, z + 3.281 * s], foot, 0.817, 10)
      g.pipe(c.zinc, [x - 5, 11, z + 1.638 * s], foot, 0.697, 10)
      g.box(c.shadow, foot, [9.477, 1.123, 5.762], 0.317)
      if (near) {
        for (const p of sides) {
          g.box(c.blue, [x, 4.52, z + p * 2.133], [8.51, 0.733, 0.664], 0.184)
          for (const q of sides) {
            g.box(c.armour, [x + p * 3.54, 4.573, z + q * 2.183], [1.818, 0.614, 1.232], 0.131)
            g.pipe(
              c.copper,
              [x + p * 3.54, 4.871, z + q * 2.183],
              [x + p * 3.54, 5.013, z + q * 2.183],
              0.357,
              8,
            )
            g.pipe(
              c.linen,
              [x + p * 3.54, 5, z + q * 2.183],
              [x + p * 3.54, 5.227, z + q * 2.183],
              0.21,
              6,
            )
          }
        }
        for (const [dx, dy, dz, r] of [
          [0, 10, -1.91, 1.47],
          [8, 9, 3.281, 0.817],
          [-5, 7, 1.638, 0.697],
        ]) {
          const at = (f: number): V => [x + dx * f, foot[1] + dy * f, z + dz * s * f]
          g.pipe(c.zinc, at(0.132), at(0.641), r * 1.031, 16)
          g.pipe(c.shale, at(0.41), at(0.83), r * 1.21, 16)
          g.pipe(c.fuel, at(0.451), at(0.531), r * 1.24, 16)
          g.pipe(c.armour, at(0.191), at(0.219), r * 1.062, 16)
          g.pipe(c.red, add(at(0.21), [0, 0, s * r]), add(at(0.76), [0, 0, s * 1.18 * r]), 0.163, 8)
        }
        g.box(c.slate, [x, 5.26, z], [5, 1.25, 4.4], 0.413)
        g.pipe(c.shadow, [x, 5.81, z - 2.23], [x, 5.81, z + 2.23], 1.198, 12)
        g.pipe(c.zinc, [x, 5.81, z + s * 2.18], [x, 5.81, z + s * 2.37], 0.93, 12)
        g.pipe(c.copper, [x, 5.81, z + s * 2.37], [x, 5.81, z + s * 2.546], 0.68, 12)
      }
    }
    if (!near) g.lamp([-69.1, 16.741, s * 9.246], c.remote, 1.246)
    g.lamp([-7, 16.11, s * 42.717], s === 1 ? 0x7acc91 : 0xff5421, 2.367, 1)
    if (near) {
      for (let k = 0; k < 8; k++) {
        const x = -5.191 + 2.081 * k
        g.box(k % 2 ? c.blue : c.armour, [x, 31.674, s * 16.347], [0.278, 0.448, 5.054], 0.078)
      }
      for (const [x, z, h] of [
        [-46, 14.347, 22.431],
        [-14.18, 21.74, 25.731],
        [35, 17.24, 22.728],
      ]) {
        g.pipe(c.red, [x, h, z * s], [x + 4, h + 0.311, z * s], 0.289, 14)
        g.pipe(c.zinc, [x + 4, h + 0.311, z * s], [x + 8, h - 0.689, z * s], 0.287, 14)
      }
    }
  }
  for (const s of sides) {
    g.face(tile.vent, 61.029, 17.27, s * 7.721, 4.661, 3.814, 1)
    g.face(tile.orange, 61.061, 19.439, s * 7.718, 4.46, 0.12, 1)
    g.face(tile.checker, 61.031, 14.917, s * 7.728, 3.48, 0.413, 1)
    if (near)
      for (let k = -2; k <= 2; k++)
        g.beam(
          c.zinc,
          [61.041, 15.411, s * 7.747 + k * 0.83],
          [61.154, 19.182, s * 7.747 + k * 0.83],
          0.114,
          0.143,
        )
  }
  thruster(g, 60.1, 16.913, 0, near)
  g.g.loft(coat(c.blue), [
    [-4, 1.631, 7.28, 0.411, 30.111],
    [2, 2.726, 8.013, 0.481, 30.624],
    [23, 2.067, 7.442, 0.618, 29.825],
    [41, 0.613, 5.691, 0.317, 25.197],
  ])
  g.box(c.armour, [4.43, 33.185, 0], [11.712, 0.797, 11.261], 0.31)
  g.roof(tile.equipment, 4.43, 33.609, 0, 11.314, 10.814)
  const pivot: V = [13.71, 14.61, 0],
    tip: V = [13.71, 34.54, 0]
  g.g.band(coat(c.shadow), pivot, 17.72, 19.424, 4.71, 0, 0.471, n, along(pivot, tip))
  g.g.band(coat(c.zinc), pivot, 19.374, 20.17, 3.846, 0, 0.31, n, along(pivot, tip))
  g.roof(tile.turbine, 13.71, 34.819, 0, 5.716, 5.716)
}
