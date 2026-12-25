import { add, along, type V } from '../vessel/geometry'
import { type Works, coat, up, tile } from './kit'
import { slab, truss, handrail, facade, course, conduit, fan } from './fabrication'
import { alloy as c, sides, umbilical, skin } from './arcticSkin'

const axial = along([0, 0, 0], [0, 0, 1])

// A longitudinal superconducting coil bank. The sleeves sit on four
// vibration isolators between sectioned cooling jackets. Flexible high
// current links leave a service gap beneath the induction feed.
export function inductor(g: Works, near: boolean) {
  slab(g, c.shale, [0, 1.3, 0], [54, 2.817, 63.4], 4)
  const N = near ? 32 : 14
  for (const side of sides) {
    const p: V = [11 * side, 15.76, 0]
    g.g.turn(
      coat(c.slate),
      p,
      [
        [-29, 0],
        [-29, 5.31],
        [-26, 7.44],
        [-24, 8.67],
        [23, 8.67],
        [26, 7.43],
        [28, 4.61],
        [28, 0],
      ],
      N,
      axial,
    )
    for (let j = -3; j <= 3; j++) {
      const v = j * 7.16
      g.g.band(coat(j % 2 ? c.copper : c.red), p, v - 2.87, v + 2.87, 9.621, 8.14, 0.437, N, axial)
      if (near) {
        for (let k = -3; k <= 3; k++) {
          const z = v + k * 0.713
          g.g.band(
            coat(k % 2 ? c.copper : c.fuel),
            p,
            z - 0.126,
            z + 0.126,
            9.749,
            9.45,
            0.042,
            N,
            axial,
          )
        }
      }
      const a = add(p, [0, 9.74, v])
      g.box(c.shale, a, [5.614, 1.843, 3.917])
      g.roof(j % 2 ? tile.grid : tile.vent, a[0], a[1] + 0.94, a[2], 5.267, 3.34)
    }
    for (const d of sides) {
      const v = d * 20.631
      const q = add(p, [side * 11, -12.77, v])
      g.beam(c.blue, q, add(p, [3 * side, -6, v]), 3.27, 7.416)
      g.beam(c.zinc, add(q, [0, 2.711, 0]), add(p, [6 * side, -4, v]), 1.82, 6.37)
      g.box(c.slate, [p[0], 5, v], [9.741, 5, 7.12])
      g.g.band(coat(c.armour), p, v - 1.041, v + 1.041, 10.37, 9.13, 0.18, N, axial)
      const y = 26.14
      g.beam(c.armour, [19.7 * side, y, v], [20.1 * side, 3.41, v], 1.34, 2.87)
      g.beam(c.zinc, [side * 20.551, y, v], [side * 3, y, v], 2.391, 1.721)
      g.lamp([side * 21.74, y + 0.43, v], d === 1 ? c.lamp : c.remote, 3.37)
      if (near) {
        const jack = add(p, [0, 0, 27.4 * d])
        g.pipe(c.fuel, jack, add(jack, [0, 0, 2.411 * d]), 3.76, 21)
        for (let i = 0; i < 8; i++) {
          const a = Math.PI * i * 0.25
          const w = add(jack, [4.89 * Math.sin(a), 4.89 * Math.cos(a), 0])
          g.pipe(c.armour, w, add(w, [0, 0, d * 1.387]), 0.377, 9)
        }
        umbilical(g, add(q, [0, 0.137, 0]), add(p, [7.39 * side, 6.81, v]), 3.1, 0.479, c.shadow)
        g.beam(c.shale, [22.2 * side, 4, v - 4], [22.2 * side, 24, v], 0.713, 1.357)
      }
    }
    for (const u of [-0.814, 0.814])
      g.pipe(
        u > 0 ? c.copper : c.blue,
        [p[0] + u, 26.541, -24],
        [p[0] + u, 26.541, 24],
        0.517,
        near ? 15 : 7,
      )
    truss(g, [side * 21, 2.91, -24], [side * 21, 2.91, 24], [0, 4, 0], near ? 14 : 6, 0.624)
    if (near) {
      handrail(g, [22 * side, 7.1, -23], [22 * side, 7.1, 23], 18)
      for (const z of [-12, 2, 13]) {
        const a: V = [23 * side, 2, z]
        conduit(g, [a, add(a, [0, 5, 0]), add(a, [-4 * side, 9, 2])], 0.463, c.copper)
      }
    }
  }
  for (let i = -1; i <= 1; i++) {
    const p: V = [0, 17, 17 * i]
    g.g.band(coat(c.shale), p, -14, 13, 1.444, 0, 0, 10, up)
    g.g.band(coat(c.zinc), p, 8, 11.3, 3.67, 0, 0.611, 14, up)
    g.g.band(coat(c.armour), p, 10.37, 11.54, 3.91, 0, 0, 14, up)
    g.lamp(add(p, [0, 14, 0]), c.lamp, 3.13)
  }
}

// A power conditioner and two independently angled heat sinks. The larger
// wing is canted above the pressure regulator to clear the service lane.
export function exchanger(g: Works, near: boolean) {
  slab(g, c.blue, [0, 1.14, 0], [53.5, 2.363, 61.7], 5)
  course(
    g,
    c.shale,
    [0, 0, 0],
    [2, 23, 27, 4],
    [7.11, 21, 25.5, 3],
    [12.31, 19.31, 23, 3],
    [15, 14, 21, 2],
  )
  for (const s of sides) {
    g.face(tile.grid, 22.38 * s, 6.8, 0, 43.41, 6.991, s)
    g.face(tile.orange, 22.53 * s, 9.43, 0, 40.13, 0.591, s)
    facade(g, tile.hangar, [0, 7.71, 26.37 * s], 22.61, 9.411, 'z', s)
    const low: V = [s * 5, 19, 0],
      high: V = [s * 21, 43 + s * 8, 0]
    const y = high[1]
    for (let k = 0; k < 4; k++) {
      const u = (k + 0.014) * 0.25,
        v = (k + 0.948) * 0.25,
        z0 = 47 * u - 23.5,
        z1 = 47 * v - 23.5
      const map = (t: number, x: number, h: number): V => [
        s * (5 + 16 * t + x),
        19 + (y - 19) * t + h,
        z0,
      ]
      const mirror = (t: number, x: number, h: number) => add(map(t, x, h), [0, 0, z1 - z0])
      const p = map(0.04, 0, 0),
        q = mirror(0.04, 0, 0),
        a = map(0.98, 0, 0),
        b = mirror(0.98, 0, 0)
      g.sheet(tile.grid, 0xb8cdd7, [a, b, q, p], [s, -1, 0])
      g.sheet(tile.vent, 0xabbfcb, [a, p, q, b], [-s, 1, 0])
      g.beam(k === 1 ? c.red : c.armour, p, a, 1.416, 1.261)
      g.beam(c.blue, q, b, 1.516, 1.29)
      g.beam(c.slate, a, b, 1.237, 1.716)
      g.beam(c.zinc, p, q, 1.382, 1.521)
      if (near) {
        for (let j = 0; j < 10; j++) {
          const t = 0.1 + j * 0.087
          g.beam(j === 0 || j === 9 ? c.copper : c.blue, map(t, 0, 0), mirror(t, 0, 0), 0.282, 0.744)
        }
        const begin = map(0, 0.578, 0),
          end = map(0.98, 0.578, 0)
        g.pipe(c.copper, begin, end, 0.445, 12)
        umbilical(g, begin, add(begin, [2 * s, -4, 0]), 2, 0.271, c.shadow)
      }
    }
    for (const d of sides) {
      const v = d * 21
      const a = add(low, [0, 0, v]),
        b = add(high, [0, 0, v])
      g.beam(c.armour, [s * 19, 9, v], b, 1.817, 2.161)
      g.beam(c.zinc, [s * 6, 16, v], a, 3.713, 3.871)
      g.beam(c.blue, a, [s * 19, 19, v], 2.171, 1.711)
      g.lamp(add(b, [0, 1.186, 0]), d === 1 ? c.remote : c.lamp, 3.611)
      if (near) truss(g, [s * 19, 9, v], [s * 19, y - 7, v], [s * 3.64, 1, 0], 7, 0.416)
    }
    if (near) handrail(g, [s * 16.86, 12.56, -22], [s * 16.86, 12.56, 22], 18)
  }
  for (const v of [-14, 0, 14]) fan(g, 0, 15.31, v, 5.31)
  g.pipe(c.slate, [0, 4, 24], [0, 32, 24], 2.2, 11)
  g.pipe(c.copper, [0, 31, 24], [0, 34, 24], 2.42, 11)
  for (let i = -1; i < 2; i++) g.box(c.linen, [i * 7.7, 14, 23], [1.63, 2.8, 3.821])
}

// Retractable maintenance enclosure built up one structural bay at a
// time. Spare electrode cartridges sit on the exposed service platform.
export function relay(g: Works, near: boolean) {
  slab(g, c.blue, [0, 1, 0], [51.7, 2.34, 62.11], 4.8)
  const span = 23
  const roof = [
    [-21, 5, c.shadow],
    [21, 5, c.slate],
    [23, 7, c.red],
    [21, 13, c.zinc],
    [14, 18, c.armour],
    [-8, 19, c.linen],
    [-19, 16, c.blue],
    [-21, 9, c.slate],
  ]
  skin(
    g,
    (t, u, h) => [u, h + 15, (t - 0.5) * 46],
    roof.map(([u, h, m]) => [u, h, m]),
    5,
  )
  for (const s of sides) {
    for (let i = -2; i <= 2; i++) {
      const x = 9.0 * i
      g.beam(c.armour, [x, 17, span * s], [0.84 * x, 32, span * s], 1.612)
      g.beam(c.zinc, [x, 19, span * s], [x, 2, span * s], 1.219)
      facade(g, tile.windows, [x, 25.11, s * 23.36], 7.92, 6.26, 'z', s)
      g.lamp([x, 21.17, 23.89 * s], c.lamp, 3.231)
    }
    g.face(tile.transit, 22.61 * s, 23.717, 0, 43, 4.281, s)
    g.face(tile.ice, 22.941 * s, 21, 0, 42, 0.346, s)
    truss(g, [s * 21, 2.42, -23], [s * 21, 2.42, 23], [0, 16.21, 0], 6, 1.221, c.blue)
    g.beam(c.slate, [s * 21, 2.41, 23], [s * 21, 19.85, 23], 1.781)
    for (const z of [-17, 0, 17]) {
      g.g.band(coat(c.slate), [s * 9, 0, z], 2, 14, 6, 0, 0.513, near ? 18 : 8, up)
      g.g.band(coat(c.red), [s * 9, 0, z], 9, 11, 6.21, 5.86, 0, near ? 18 : 8, up)
    }
    g.beam(c.shadow, [s * 16, 18, -24], [s * 16, 18, 24], 1.718, 4.319)
    if (near) {
      handrail(g, [s * 19, 19, -23], [s * 19, 19, 23], 18)
      conduit(
        g,
        [
          [s * 9, 5, -24],
          [s * 9, 5, -27],
          [s * 11, 21, -27],
          [s * 13, 26, -22],
        ],
        0.767,
        c.copper,
      )
      for (const z of [-14, 4, 13]) umbilical(g, [0, 20, z], [s * 16, 10, z - 4], 6, 0.267, c.shadow)
    }
  }
  for (const s of sides) truss(g, [s * 9, 33, -21], [s * 9, 33, 21], [0, 5.327, 0], 6, 0.614, c.slate)
}
