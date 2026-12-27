import {
  add,
  cross,
  mul,
  unit as normalize,
  tau,
  Y,
  type V,
  type Coating,
} from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import {
  between,
  blade,
  branch,
  type Bed,
  up,
  polar,
  shade,
  gold,
  earth,
  steel,
  sides,
} from './botany.ts'
import { pigment, surface } from './tissue.ts'

const vellum = metal.grit(0xc0b6a0)
const plum = metal.grit(0x783c44)
const pollen = metal.grit(0xb58b49)
const root = metal.grit(0x766e4a)
const cord = metal.cord(0x383535)
const copper = metal.turned(0x86765d)
const moss = metal.grit(0x515a32)

// Each flower is constructed in its own inclined frame. The two lateral petals
// fold toward the observer. Three narrower sepals splay behind, and a marked
// throat curls down from the central column into the expanded lip.
function flower(b: Bed, c: V, direction: number, size: number, phase: number) {
  const { g, fine, dust, ice } = b
  const right = polar(direction, 1, 0)
  const normal = normalize(add(cross(right, Y), [0, 0.21 + 0.27 * Math.sin(phase), 0]))
  const upper = cross(normal, right)
  const face = ice ? metal.grit(0xa2aba9) : dust ? metal.grit(0xaf7543) : metal.grit(0xc6b097)
  const throat = ice ? metal.grit(0x604c59) : dust ? metal.grit(0x7a412c) : plum
  const unit = size * (ice ? 0.092 : dust ? 0.103 : 0.109)
  function petal(
    angle: number,
    length: number,
    width: number,
    shade: Coating,
    lift: number,
    lip = false,
  ) {
    const outward = add(mul(right, Math.cos(angle)), mul(upper, Math.sin(angle)))
    const across = add(mul(right, -Math.sin(angle)), mul(upper, Math.cos(angle)))
    const tipRise = lip ? 0.827 : lift * 0.63
    const tip = add(c, add(mul(outward, unit * length), mul(normal, unit * tipRise)))
    const rings = fine ? 6 : 2
    for (const back of [false, true]) {
      // Across runs counterclockwise in the corolla plane. Reverse the top
      // surface only to preserve clockwise front faces in the port renderer.
      const surf = surface(g, !back)
      surf.row([[c, throat]])
      for (let j = 1; j < rings; j++) {
        const t = j / rings
        const profile = Math.sin(Math.PI * t) ** 0.69
        const r = width * profile * (0.68 + 0.68 * t)
        const rise = tipRise * t + (lip ? 0.327 : lift * 0.49) * profile
        const p = add(c, add(mul(outward, unit * length * t), mul(normal, unit * rise)))
        const rails = back || !fine ? [-1, 0, 1] : [-1, -0.54, -0.123, 0, 0.123, 0.54, 1]
        surf.row(
          rails.map((u): [V, Coating] => {
            const edge = (1 + 0.081 * Math.cos(t * 16 + phase + u)) * r * u
            const fold =
              (back ? -0.078 : 0.148) * (1 - u * u) + 0.058 * Math.sin(phase + u * 3 + j * 0.5)
            const v = add(p, add(mul(across, edge * unit), mul(normal, profile * fold * unit)))
            const speck = (lip && Math.abs(u) < 0.14) || (!back && Math.abs(u) < 0.19 && t < 0.41)
            const pigmentBase = speck ? throat : shade
            return [
              v,
              pigment(
                pigmentBase,
                (back ? 0.768 : 0.981) + u * 0.063 + 0.06 * Math.cos(phase + u + t),
                0.104,
                0.117,
              ),
            ]
          }),
        )
      }
      surf.row([[tip, shade]])
      surf.finish()
    }
  }
  for (let j = 0; j < 3; j++) {
    petal(
      1.571 + (tau * j) / 3,
      1.06 + 0.108 * Math.sin(phase + j),
      dust ? 0.139 : ice ? 0.339 : 0.253,
      b.bloom,
      -0.16 + 0.053 * j,
    )
  }
  for (const s of sides)
    petal(1.58 + s * 1.277, 0.952, dust ? 0.241 : ice ? 0.574 : 0.459, face, 0.327 + 0.082 * s)
  petal(-1.566, 0.667, 0.283, dust ? face : pollen, 0.573, true)
  const center = add(c, mul(normal, 0.43 * unit))
  g.pipe(vellum, c, center, unit * 0.116, fine ? 9 : 5, unit * 0.149)
  g.pipe(
    gold,
    add(center, mul(normal, -unit * 0.011)),
    add(center, mul(normal, 0.108 * unit)),
    unit * 0.145,
    fine ? 8 : 5,
    unit * 0.062,
  )
}

export function spray(b: Bed, p: V, a: number, scale: number) {
  const { g, fine, leaves, dust, ice } = b
  const first = add(p, polar(a, 0.137 * scale, 0.317 * scale))
  const shoulder = add(p, polar(a + 0.113, 0.317 * scale, 0.548 * scale))
  const crown = add(p, polar(a + 0.207, 0.522 * scale, 0.71 * scale))
  const tip = add(p, polar(a + 0.396, 0.747 * scale, 0.645 * scale))
  const green = leaves[dust ? 2 : 1]
  branch(
    b,
    green,
    fine ? 6 : 4,
    [p, 0.017],
    [first, 0.012],
    [shoulder, 0.01],
    [crown, 0.008],
    [tip, 0.005],
  )
  const n = ice ? 5 : dust ? 6 : 4
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1)
    const q =
      t < 0.48
        ? between(first, shoulder, 0.774 + 0.452 * t)
        : t < 0.812
          ? between(shoulder, crown, (t - 0.48) * 2.992)
          : between(crown, tip, 0.611)
    const turn = a + (i % 2 ? 1 : -1) * (0.831 + 0.366 * Math.sin(i + a))
    const bloom = add(
      q,
      polar(turn, 0.108 + 0.042 * Math.sin(i), 0.033 + 0.111 * Math.sin(i * 3.71 + a)),
    )
    g.pipe(leaves[1], q, bloom, 0.007, fine ? 6 : 4, 0.004)
    flower(
      b,
      bloom,
      a - 1.571 + (i % 2 ? 0.63 : -0.584),
      (0.686 + 0.36 * scale) * (dust ? 0.868 : 1) * (1 - 0.17 * t),
      a + i * 0.392,
    )
    if (fine) blade(b, green, leaves[0], q, a + i, 0.066, 0.051, 0.023, 0.019, 0.45, false)
  }
  if (fine) {
    g.turn(
      b.bloom,
      tip,
      [
        [-0.021, 0],
        [-0.016, 0.012],
        [0.024, 0.019],
        [0.047, 0],
      ],
      8,
      up,
    )
    g.pipe(leaves[2], tip, add(tip, polar(a, 0.042, 0.024)), 0.009, 6, 0.004)
  }
}

// A wire basket instead of a filled bowl. Cork plugs lie inside the rings,
// and pale air roots emerge between the struts and curl below the drain.
export function basket(b: Bed, x: number, z: number, base: number, top: number, k: number) {
  const { g, m, fine, leaves } = b
  const c: V = [x, base, z]
  const n = fine ? 26 : 12
  const hub: V = [x, top - 0.124, z]
  g.pipe(m.frame, hub, [x, top + 0.031, z], 0.048, n)
  g.band(copper, hub, 0.074, 0.097, 0.074, 0.042, 0, n, up)
  g.turn(
    earth,
    c,
    [
      [0, 0],
      [0.008, 0.088],
      [0.073, 0.194],
      [0.191, 0.273],
      [0.221, 0.21],
      [0.247, 0.067],
      [0.237, 0],
    ],
    n,
    up,
  )
  for (let j = 0; j < 3; j++) {
    const r = 0.137 + j * 0.077
    g.band(
      j === 2 ? copper : m.frame,
      c,
      0.01 + 0.089 * j,
      0.041 + 0.089 * j,
      r + 0.022,
      r - 0.053,
      0.006,
      n,
      up,
    )
  }
  const bars = fine ? 15 : 9
  for (let j = 0; j < bars; j++) {
    const a = (tau * j) / bars
    const seat = add(c, polar(a, 0.304, 0.196))
    g.pipe(m.frame, add(c, polar(a, 0.122, 0.018)), seat, 0.009, 6)
    if (j % (bars / 3) === 0) {
      g.pipe(cord, seat, hub, 0.008, 5)
      if (fine) {
        g.pipe(steel, between(seat, hub, 0.097), between(seat, hub, 0.221), 0.015, 8)
        g.pipe(copper, between(seat, hub, 0.152), between(seat, hub, 0.178), 0.016, 7)
      }
    }
    if (fine) {
      const scale = 0.009 + 0.017 * Math.abs(Math.sin(k + j))
      const theta = a + k * 0.8
      const start = add(c, polar(theta, 0.136, 0.061))
      const end = add(start, polar(theta + 0.472, 0.244, -0.187 - 0.121 * Math.cos(a + k)))
      branch(
        b,
        shade(root, 0.811 + 0.226 * Math.sin(j + a)),
        5,
        [start, 0.012],
        [add(start, polar(theta, 0.112, 0.031)), 0.012],
        [add(start, polar(theta + 0.26, 0.184, -0.078)), 0.009],
        [end, 0.006],
        [add(end, polar(theta + 1.392, 0.051, -0.032)), 0.003],
      )
      g.turn(
        moss,
        add(c, polar(a, 0.216, 0.193)),
        [
          [-0.051, 0],
          [-0.007, 0.076],
          [scale, 0.043],
          [scale + 0.029, 0],
        ],
        7,
        up,
      )
    }
  }
  const count = fine ? 19 : 9
  for (let j = 0; j < count; j++) {
    const a = k * 1.618 + j * 2.399963
    const r = 0.066 + (0.107 * j) / count
    const at = add(c, polar(a, r, 0.19))
    const drop = 0.156 - (0.499 * j) / count
    const length = 0.321 + 0.144 * Math.sin(a + k)
    blade(
      b,
      leaves[(j % 3) + 1],
      leaves[0],
      at,
      a,
      length,
      drop,
      0.177 + 0.044 * Math.sin(3 * a),
      0.064,
      0.446,
    )
  }
  const heading = z < 0 ? -1.41 : 1.482
  const bearing = x < 0 ? 0.79 : -0.72
  spray(b, add(c, [0.039, 0.211, 0.046]), heading + bearing, 0.858 + 0.138 * Math.sin(k * 3.34))
  spray(b, add(c, [-0.047, 0.209, -0.012]), heading - bearing, 0.637 + 0.146 * Math.cos(k * 1.97))
}
