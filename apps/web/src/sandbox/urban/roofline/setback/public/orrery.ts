import type { Terrace } from '../lot'
import { bronze, milk, seal, signs, zinc, X, Z } from '../../../commons/district'
import { metal } from '../../../../port/metalwork'
import type { Axes, Coating, V } from '../../../../vessel/geometry'
import { sweep } from '../../../terminal/profiles'
import {
  amber,
  ash,
  brass,
  bronzeWood,
  hood,
  indigo,
  placard,
  settle,
  slab,
  slate,
  vertical,
} from './fittings'
import { tree } from './grove'

const star = metal.satin(0xc39b59)
const ocean = metal.enamel(0x57797d)
const clay = metal.grit(0x925941)
const onyx = metal.glass(0x202f36)

// A spun, polished surface has a continuous normal across the latitudes.
function globe(s: Terrace, at: V, radius: number, stock: Coating, steps: number) {
  const { t } = s.d
  const start = t.pos.length
  const n = Math.ceil(steps * 0.618)
  const skin: [number, number][] = [[-radius, 0]]
  for (let j = 1; j < n; j++) {
    const a = (Math.PI * j) / n
    skin.push([-radius * Math.cos(a), radius * Math.sin(a)])
  }
  skin.push([radius, 0])
  t.turn(stock, at, skin, steps, vertical)
  for (let i = start; i < t.pos.length; i++) t.norm[i] = (t.pos[i] - at[i % 3]) / radius
}

// A control station can be approached on wheels. The two legs cantilever
// the instruments out over the knee space instead of filling the cabinet.
function console(s: Terrace, hand: number, x: number, z: number, w: number) {
  const { d } = s,
    { t, fine, box } = d
  const y = hand < 0 ? 1.02 : 0.889
  const fall = -0.212
  for (const k of signs) {
    const u = x + k * (0.5 * w - 0.161)
    if (!fine) {
      t.beam(d.iron, [u, 0.008, z - 0.043], [u, y, z - 0.107], 0.173, 0.223)
      continue
    }
    t.loft(
      d.iron,
      [
        [0, 0.342, 0.089, 0, -0.041],
        [0.074, 0.331, 0.087, 0, -0.041],
        [0.154, 0.092, 0.053, 0, -0.177],
        [y - 0.226, 0.081, 0.049, 0, -0.179],
        [y - 0.109, 0.229, 0.054, 0, -0.074],
        [y, 0.224, 0.053, 0, -0.074],
      ],
      [u, 0, z],
      vertical,
    )
    t.beam(brass, [u, y - 0.468, z - 0.17], [u, y - 0.171, z + 0.275], 0.047, 0.073)
  }
  box(slate, x, y - 0.134, z + 0.143, w - 0.107, 0.142, 0.394)
  slab(s, ash, x, y, z, w, 0.106, 0.799, 0.114, fall, 0.024)
  if (!fine) return
  const broad = w > 2
  const u = x + (broad ? hand * 0.554 : 0)
  slab(s, brass, x, y + 0.054, z, w - 0.154, 0.024, 0.656, 0.11, fall)
  slab(s, onyx, x, y + 0.07, z, w - 0.184, 0.021, 0.623, 0.096, fall)
  const length = Math.hypot(1, fall)
  const normal: V = [0, 1 / length, -fall / length]
  const bearing: Axes = [normal, [0, fall / length, 1 / length], X]
  const face: V = [u, y + 0.076, z]
  if (hand < 0) {
    t.band(brass, face, 0, 0.034, 0.257, 0.231, 0, 20, bearing)
    t.band(zinc, face, 0, 0.093, 0.072, 0, 0.019, 12, bearing)
    t.band(bronzeWood, face, 0.093, 0.127, 0.182, 0.139, 0, 21, bearing)
    for (let j = 0; j < 12; j++) {
      const a = (Math.PI * j) / 6
      const at = (r: number, h: number): V => [
        u + r * Math.sin(a),
        y + 0.076 + (h + fall * r * Math.cos(a)) / length,
        z + (r * Math.cos(a) - fall * h) / length,
      ]
      t.beam(j % 3 ? zinc : milk, at(0.211, 0.013), at(0.231, 0.013), 0.006, 0.013)
      if (!(j % 4)) t.beam(brass, at(0.031, 0.073), at(0.152, 0.107), 0.024, 0.029)
    }
    t.pipe(seal, [u + 0.162, y + 0.183, z + 0.019], [u + 0.162, y + 0.281, z + 0.034], 0.029, 9)
  } else {
    // Graded resonator bars sit in an open gap over the pickups.
    const n = broad ? 12 : 8
    const left = u - (n - 1) * 0.047
    box(zinc, u, y + 0.109, z - 0.076, 0.096 * n, 0.041, 0.038)
    box(zinc, u, y + 0.145, z - 0.249, 0.096 * n, 0.044, 0.033)
    for (let i = 0; i < n; i++) {
      const b = left + 0.094 * i
      const v = 0.24 - 0.023 * i
      t.beam(
        i % 3 ? brass : bronze,
        [b, y + 0.185, z - 0.274],
        [b, y + 0.127 + v * fall, z + v],
        0.038,
        0.074,
        0.005,
      )
    }
  }
  if (broad) {
    const b = x - hand * 0.852
    // Edge-lit trajectory display set just proud of the instrument glass.
    for (let i = 0; i < 3; i++) {
      t.turn(
        i === 2 ? amber : brass,
        [b, y + 0.081, z],
        [
          [0.006, 0.109 + 0.067 * i],
          [0.006, 0.101 + 0.067 * i],
        ],
        22,
        bearing,
      )
    }
    for (const k of signs)
      t.pipe(brass, [b + 0.352 * k, y + 0.078, z], [b + 0.352 * k, y + 0.149, z], 0.038, 8)
  }
  placard(s, hand < 0 ? 'CYCLE' : 'NOTES', x, y - 0.136, z + 0.346, 0.672, amber)
}

// Cadenza's armillary is supported on a bronze meridian, with stepped
// races raked in opposite directions. Both clear the central sphere.
export function orrery(s: Terrace) {
  const { a, r, d } = s,
    { t, box, mid, fine } = d
  const z = -Math.min(1.614, r - 1.446)
  const y = 2.026
  const wide = a > 7.412
  const at = wide ? Math.min(a * 0.575, 5.361) : 3.361
  const front = z + (wide ? Math.min(r * 0.507, 1.931) : 0.294)
  const w = wide ? 2.64 : 1.277
  const arch = (i: number, n: number, b: number): V => {
    const angle = (Math.PI * i) / n
    return [-1.947 * b * Math.cos(angle), y + 1.635 * b * Math.sin(angle), z]
  }
  const n = mid ? (fine ? 32 : 12) : 8
  if (!mid) {
    for (let j = 0; j < n; j++)
      t.face([arch(j, n, 1), arch(j + 1, n, 1), arch(j + 1, n, 0.88), arch(j, n, 0.88)], bronze, Z)
    for (const k of signs) d.flat(slate, k * 1.862, y * 0.5, z, 0.244, y)
    t.face(
      Array.from({ length: 8 }, (_, j): V => [
        0.491 * Math.sin(j * Math.PI * 0.25),
        y + 0.491 * Math.cos(j * Math.PI * 0.25),
        z + 0.013,
      ]),
      star,
      Z,
    )
    for (const k of signs) d.flat(indigo, k * at, 0.407, front, w, 0.814)
    d.flat(slate, 0, 0.27, z, 4.341, 0.54)
    return
  }
  const ribbon: V[][] = []
  for (let i = 0; i <= n; i++) {
    const l = arch(i, n, 1),
      q = arch(i, n, 0.931)
    ribbon.push([
      [l[0], l[1], z - 0.131],
      [l[0], l[1], z + 0.131],
      [q[0], q[1], z + 0.131],
      [q[0], q[1], z - 0.131],
    ])
  }
  sweep(d.g, ribbon, [bronze, indigo, d.p.rib, indigo], slate)
  slab(s, slate, 0, 0.084, z, 4.532, 0.168, 1.571, 0.417, 0, 0.027)
  slab(s, indigo, 0, 0.312, z, 4.296, 0.31, 1.389, 0.47)
  slab(s, d.clay, 0, 0.495, z, 4.44, 0.113, 1.502, 0.457, 0, 0.035)
  if (fine) {
    slab(s, brass, 0, 0.172, z, 4.363, 0.032, 1.449, 0.395)
    box(amber, 0, 0.437, z + 0.708, 2.938, 0.019, 0.043)
    placard(s, 'THE MUSIC OF ORBITS', 0, 0.308, z + 0.701, 2.138, amber)
  }
  for (const side of signs) {
    const x = side * 1.878
    t.loft(
      d.iron,
      [
        [0.532, 0.273, 0.168, 0.068, 0, -0.113 * side],
        [0.733, 0.24, 0.138, 0.061, 0, -0.079 * side],
        [y, 0.121, 0.073, 0.035],
      ],
      [x, 0, z],
      vertical,
    )
    t.pipe(brass, [x, y, z - 0.153], [x, y, z + 0.155], 0.152, fine ? 17 : 6)
    if (fine) {
      t.pipe(slate, [x, y, z + 0.151], [x, y, z + 0.169], 0.113, 15)
      t.pipe(brass, [x, y, z + 0.163], [x, y, z + 0.183], 0.068, 10)
      t.beam(bronze, [x, 1.901, z - 0.077], [side * 1.438, 0.529, z - 0.483], 0.049, 0.086)
    }
    console(s, side, at * side, front, w)
  }
  box(slate, 0, 3.552, z, 0.673, 0.078, 0.213)
  hood(s, 0, 3.537, z, 0.483)
  t.pipe(brass, [-1.883, y, z], [1.883, y, z], 0.048, fine ? 11 : 5)
  t.pipe(slate, [0, 0.528, z], [0, y, z], 0.082, fine ? 10 : 5, 0.06)
  if (fine) {
    t.turn(
      bronze,
      [0, 0, z],
      [
        [0.532, 0.36],
        [0.592, 0.36],
        [0.683, 0.198],
        [0.834, 0.149],
        [0.897, 0.077],
      ],
      15,
      vertical,
    )
    for (let i = 1; i < n; i++) {
      const [x, h] = arch(i, n, 0.99)
      const [a, b] = arch(i, n, i % 4 ? 0.961 : 0.938)
      t.beam(i % 4 ? brass : milk, [x, h, z + 0.134], [a, b, z + 0.134], 0.017, 0.012)
    }
  }
  globe(s, [0, y, z], 0.411, star, fine ? 20 : 7)
  for (const side of signs) {
    const r = side < 0 ? 1.386 : 0.958
    const c = Math.cos(side * 0.429),
      q = Math.sin(side * 0.429)
    const axes: Axes = [[q, -c, 0], [c, q, 0], Z]
    const angle = side < 0 ? 2.874 : -0.313
    const u = Math.cos(angle) * r
    const end: V = [c * u, y + q * u, z + Math.sin(angle) * r]
    if (fine)
      t.band(side < 0 ? zinc : bronze, [0, y, z], -0.013, 0.012, r + 0.017, r - 0.017, 0, 44, axes)
    else
      t.turn(
        brass,
        [0, y, z],
        [
          [-0.028, r - 0.031],
          [0, r + 0.028],
          [0.028, r - 0.031],
        ],
        12,
        axes,
      )
    t.pipe(brass, [0, y, z], end, 0.022, fine ? 7 : 4)
    globe(s, end, side < 0 ? 0.179 : 0.137, side < 0 ? ocean : clay, fine ? 12 : 4)
  }
  if (a > 10.72 && r >= 2.671)
    for (const k of signs) {
      const w = Math.min(2.967, a - 9.325)
      tree(s, k * (a - 1.347), z + 0.593, 1.225, k * 1.679)
      settle(s, k * (a - 2.29 - w * 0.5), z + 1.081, w)
    }
}
