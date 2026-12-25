import { headstock } from './arcticMouth'
import { add, type V } from '../vessel/geometry'
import { type Yard, type Pose, slab, aerial, handrail, truss } from './fabrication'
import { type Works, coat, tile } from './kit'
import { frost, sled, bows, rails } from './arcticPlan'
import {
  alloy as c,
  sides,
  phase,
  point,
  pane,
  skin,
  extrusion,
  umbilical,
  type Profile,
  type Section,
} from './arcticSkin'

const { x, z, deck, yaw } = frost.massDriver
const base: Pose = [x, 0, z, phase(yaw)]

// The entire viaduct is one increasing and decreasing cross section.
// Armour swings out over a deeply recessed maintenance level.
function spine(g: Works) {
  const rim: Profile = [
    [-0.876, -0.3, c.shadow],
    [0.876, -0.3, c.blue],
    [0.924, 12, c.armour],
    [0.922, 37, c.shadow],
    [0.931, 47, c.slate],
    [0.963, 58, c.shale],
    [0.959, 63, c.armour],
    [0.949, 65, c.zinc],
    [0.973, 67, c.shadow],
    [0.996, 76, c.slate],
    [1, 79, c.zinc],
    [0.997, 82, c.slate],
    [-0.997, 82, c.zinc],
    [-1, 79, c.slate],
    [-0.996, 76, c.shadow],
    [-0.973, 67, c.zinc],
    [-0.949, 65, c.armour],
    [-0.959, 63, c.shale],
    [-0.963, 58, c.slate],
    [-0.931, 47, c.shadow],
    [-0.922, 37, c.armour],
    [-0.924, 12, c.blue],
  ]
  for (let i = 1; i < rails.length; i++) {
    const [a, r] = rails[i - 1],
      [b, s] = rails[i]
    const at: Section = (t, q, h) => [(r + (s - r) * t) * q, h, a + (b - a) * t]
    skin(g, at, rim)
    for (const side of sides) {
      const n = Math.ceil(Math.hypot(b - a, s - r) / 29)
      for (let j = 0; j < n; j++) {
        const t = (j + 0.03) / n,
          u = (j + 0.97) / n
        const out = point(side, 0, 0)
        pane(
          g,
          at(t, 0.956 * side, 61),
          at(u, 0.956 * side, 61),
          4.91,
          out,
          j % 4 ? tile.ribbon : tile.vent,
        )
        pane(g, at(t, 0.92 * side, 23), at(u, 0.92 * side, 23), 23.9, out, tile.grid)
        g.beam(c.zinc, at(t, 0.974 * side, 81.9), at(u, 0.974 * side, 81.9), 1.21, 4.81)
        if (j % 4 === 2) g.lamp(at(t, 0.991 * side, 84), c.remote, 3.79)
      }
      for (const [offset, size] of [
        [0.917, 5.81],
        [0.73, 10.4],
        [0.648, 2.16],
      ]) {
        const aa = at(0, offset * side, 82),
          bb = at(1, offset * side, 82)
        g.beam(c.shadow, aa, bb, 0.418, size)
        g.beam(
          offset > 0.8 ? c.copper : c.armour,
          add(aa, [0, 0.417, 0]),
          add(bb, [0, 0.417, 0]),
          0.51,
          size * 0.64,
        )
      }
    }
  }
  for (const side of sides) {
    // Laminated wind-breaks either side of the induction bed.
    const wall: Section = (t, u, v) => [side * (61 + u), deck + v, -1324 + 2646 * t]
    skin(
      g,
      wall,
      [
        [-7, 0, c.armour],
        [7.7, 0, c.blue],
        [8.2, 4.42, c.slate],
        [2.1, 12, c.shadow],
        [2, 14.1, c.zinc],
        [-4, 14, c.red],
        [-4.4, 11, c.shale],
        [-3.8, 4.4, c.slate],
      ],
      16,
    )
    for (const u of [21, 31.5, 43]) {
      const run: Section = (t, q, y) => [(u + q) * side, deck + y, -1350 + t * 2670]
      extrusion(g, run, 3.32, 0, 2.61, c.shale, 8)
      extrusion(g, run, 2.61, 2.61, 2.99, c.zinc, 8)
      extrusion(g, run, 1.979, 2.99, 3.312, c.copper, 8)
    }
  }
}
function pile(g: Works) {
  // Concrete is splayed at the foot and carries inclined metal knees.
  skin(g, (t, u, h) => [u, h, 7.02 * (t - 0.5)], [
    [-6, 0, c.shadow],
    [6, 0, c.armour],
    [7, 6, c.slate],
    [3, 36, c.armour],
    [8, 57, c.zinc],
    [8, 62, c.shale],
    [-6, 62, c.shadow],
  ])
  for (const s of sides) {
    const p = point(4, 24, s * 2.5),
      q = point(12.1, 65, s * 2.5)
    g.beam(c.blue, p, q, 2.348, 2.79)
    g.beam(c.zinc, add(p, [1.2, 0, 0.43]), add(q, [1.2, 0, 0.43]), 0.491, 0.714)
    g.beam(c.copper, [8.92, 44, s * 2.5], [9.761, 47, s * 2.5], 3.21, 0.892)
  }
  g.face(tile.vent, 6.9, 10, 0, 4.67, 5.24, 1)
  g.box(c.shadow, [9.27, 56, 0], [5.56, 9.628, 12.33], 0.754)
  g.face(tile.orange, 12.08, 58, 0, 10.4, 0.58, 1)
  g.lamp([12.41, 57, 0], c.lamp, 4.213)
}
function coil(g: Works) {
  g.box(c.blue, [0, 3.5, 0], [6.78, 6.23, 24.264], 0.46)
  g.roof(tile.vent, 0, 6.651, 0, 4.57, 22.361)
  for (const d of sides) {
    g.face(tile.equipment, 3.423 * d, 3.7, 0, 21.313, 5.02, d)
    g.box(c.red, [0, 2.6, 9.9 * d], [7.419, 5.2, 1.65])
    g.roof(tile.ice, 2.894 * d, 6.78, 0, 0.627, 17.11)
  }
  g.lamp([0, 7.06, 0], c.remote, 3.135)
}

function driverBow(g: Works, id: number) {
  const [v, r, h, width] = bows[id]
  const scale = r / bows[0][1]
  const count = id ? 36 : 48
  const at = (t: number, d: number, u: number): V => {
    const θ = t * Math.PI
    return [(r + u * scale) * Math.cos(θ), deck + 8 + (h + u * scale) * Math.sin(θ), v + d * scale]
  }
  const range =
    (start: number, end: number, d: number): Section =>
    (t, q, u) =>
      at(start + (end - start) * t, d + q, u)
  // Two independent boxed chords connected through open, triangulated
  // shear webs. A service catwalk is suspended inside the aperture.
  for (const sign of sides) {
    const d = ((sign * width) / scale) * 0.39
    const curve = range(0, 1, d)
    skin(
      g,
      curve,
      [
        [-11, -19, c.shale],
        [12, -19, c.slate],
        [15, -13, c.blue],
        [15, 5, c.shadow],
        [11, 8, c.armour],
        [11, 18, c.zinc],
        [9, 22, c.slate],
        [-10, 22, c.slate],
        [-14, 17, c.shale],
        [-13, 11, c.armour],
        [-15, 7, c.shadow],
        [-15, -14, c.slate],
      ],
      count,
    )
    extrusion(g, curve, 5.3, 22, 26.61, c.shale, count)
    extrusion(g, curve, 4.18, -24.3, -17.71, c.zinc, count)
    for (let j = 0; j < count; j++) {
      const p = (j + 0.047) / count,
        q = (j + 0.951) / count
      const skinFn = range(p, q, d + sign * 16)
      const accent = j % 11 === 2 || j % 11 === 3
      skin(
        g,
        skinFn,
        [
          [-2.1, -9.6, c.shadow],
          [1.91, -9.6, c.slate],
          [4.43, -4.8, accent ? c.red : c.zinc],
          [4.43, 5.72, c.blue],
          [0.8, 11.82, c.armour],
          [-2, 11.82, c.shadow],
        ],
        2,
      )
      const f = point(0, 0, sign)
      const a = at(p, d + sign * 20.5, 1.63),
        b = at(q, d + sign * 20.5, 1.63)
      g.sheet(
        j % 6 === 1 ? tile.orange : tile.vent,
        0xffffff,
        [at(p, d + sign * 20.52, 3.02), at(q, d + sign * 20.52, 3.02), b, a],
        f,
      )
      if (!id) {
        g.beam(c.zinc, at(p, d, 26), at(q, d, 26), 1.21, 2.11)
        g.beam(c.blue, at(p, d, -21), at(q, d, -21), 7.54, 1.91)
        g.beam(c.shale, at(p, d + sign * 16, -10), at(p, d + sign * 17, 16), 1.68)
      }
      const light = j % 6 === 1
      g.lamp(at((p + q) * 0.5, d + sign * 21, 1.8), light ? c.lamp : c.remote, light ? 6.4 : 2.85)
      if (j % 3 === 0) g.lamp(at(p, d, -24.7), c.lamp, 5.673)
    }
    for (const side of sides) {
      const foot = at(side === 1 ? 0.03 : 0.97, d, 0)
      slab(g, c.armour, [foot[0], deck + 7, foot[2]], [63 * scale, 14.5, 43 * scale], 5)
      slab(g, c.zinc, [foot[0], deck + 15, foot[2]], [58 * scale, 2.8, 42 * scale], 6)
      const lower = at(side === 1 ? 0.08 : 0.92, d, 1)
      const brace = point(side * (r + 21 * scale), deck + 7, v + sign * width * 0.43)
      g.beam(c.blue, lower, brace, 12.2 * scale, 24 * scale)
      g.beam(
        c.red,
        add(lower, [2.4, 0, 15 * scale]),
        add(brace, [2.4, 0, 15 * scale]),
        5.43 * scale,
        3.77 * scale,
      )
    }
  }
  for (let i = 0; i < count; i++) {
    const t = i / count,
      q = (i + 1) / count
    const d = (width / scale) * 0.33
    for (const s of sides) {
      g.beam(c.armour, at(t, -d, s * 8), at(t, d, s * 8), 5.772 * scale)
      g.beam(
        i % 6 === 2 ? c.red : c.slate,
        at(t, d * s, 7 * s),
        at(q, -d * s, 7 * s),
        3.113 * scale,
        2.416 * scale,
      )
      g.beam(c.shale, at(t, 0, s * 18), at(q, 0, s * 18), 2.11 * scale, 4.8 * scale)
    }
    if (i % 5 === 0) {
      g.beam(c.zinc, at(t, -d, 25), at(t, d, 25), 3.841 * scale)
      g.lamp(at(t, 0, 27), 0xff4721, 5.382, 1)
    }
  }
  // Access machinery is mounted astride both chords. The broad
  // southern beam carries field repair bays. Its smaller partner holds
  // only the capture optics and a pair of plenum lines.
  const service = id ? [0.25, 0.78] : [0.105, 0.238, 0.346, 0.683, 0.804, 0.914]
  for (const [index, t] of service.entries()) {
    const p = at(t, 0, 24)
    const dir = t < 0.5 ? 1 : -1
    const full = !id && (index === 1 || index === 3 || index === 4)
    const span = full ? 0.014 : 0.009
    const ramp = range(t - span, t + span, 0)
    const finish = full ? c.armour : id ? c.fuel : c.shale
    skin(
      g,
      ramp,
      [
        [-54, 11, c.shale],
        [54, 11, c.armour],
        [58, 17, c.slate],
        [57, 32, c.zinc],
        [49, 37, finish],
        [-49, 37, c.zinc],
        [-57, 32, c.blue],
        [-58, 17, c.shale],
      ],
      3,
    )
    for (const d of sides) {
      const side = at(t, 58.6 * d, 22)
      const axis = point(0, 0, d)
      const line = (x: number, h: number, dz = 0) => at(t + x * span, d * (59 + dz), h)
      const display = skinStrip(t, span, d)
      g.sheet(full ? tile.windows : tile.grid, 0xffffff, display, axis)
      for (const edge of sides) {
        const q = at(t + span * edge * 0.863, d * 47, -21)
        g.beam(c.slate, q, line(0.863 * edge, 31), 2.816 * scale, 3.67 * scale)
        g.pipe(
          c.copper,
          line(0.734 * edge, 21),
          at(t + 0.734 * span * edge, d * 53, -20),
          0.715 * scale,
          7,
        )
        g.beam(c.zinc, line(0.862 * edge, -19, -5), line(0.204 * edge, -31, -15), 2.121 * scale)
      }
      g.lamp(side, full ? c.lamp : c.remote, 6.37)
      if (full) {
        const r = at(t, d * 34, 37)
        slab(g, c.shadow, r, [22.7, 4.21, 32.13], 3)
        slab(g, c.blue, add(r, [2.4 * dir, 6, 0]), [16.4, 12.62, 29.12], 3.13)
        g.face(tile.vent, r[0] + 10.73 * dir, r[1] + 6, r[2], 21.6, 9.11, dir)
        g.face(tile.orange, r[0] + 10.82 * dir, r[1] + 11.11, r[2], 17.81, 0.712, dir)
        g.roof(tile.turbine, r[0] + 2.4 * dir, r[1] + 12.43, r[2], 12.6, 12.6)
        g.lamp(add(r, [dir * 11, 11.4, 0]), c.lamp, 4.7)
      }
    }
    function skinStrip(a: number, b: number, d: number) {
      return [
        at(a - b * 0.816, d * 58.37, 29),
        at(a + b * 0.816, d * 58.37, 29),
        at(a + b * 0.816, d * 58.37, 18),
        at(a - b * 0.816, d * 58.37, 18),
      ]
    }
    if (full) {
      const q = add(p, [dir * 7, 23, 0])
      truss(g, add(q, [0, -7, -47]), add(q, [0, -7, 47]), [0, 7, 0], 12, 1.311, c.copper)
      slab(g, c.zinc, q, [36.114, 2.63, 34.782], 5)
      handrail(g, add(q, [-12, 1.33, -16]), add(q, [12, 1.33, -16]), 13)
      handrail(g, add(q, [dir * 16, 1.33, -12]), add(q, [dir * 16, 1.33, 12]), 13)
      aerial(g, add(q, [0, 1.31, 0]), index === 1 ? 27 : 17.46)
      g.lamp(add(q, [dir * 16, 2.311, -11]), 0xff4721, 5.37, 1)
    }
  }
  for (const d of sides) {
    // Exposed return conduits and hoist anchor plates. The repair
    // trusses are deliberately asymmetric across the two gantries.
    const count = id ? 23 : 43
    for (let i = 0; i < count; i++) {
      const a = i / count,
        b = (i + 1) / count
      const h = id ? 24 : 20
      g.pipe(c.copper, at(a, d * 28, h), at(b, d * 28, h), 1.927 * scale, 9)
      g.pipe(c.zinc, at(a, d * 21, h - 7), at(b, d * 21, h - 7), 1.343 * scale, 8)
      g.beam(c.blue, at(a, d * 17, 6), at(a, d * 34, h + 2), 2.394 * scale, 3.262 * scale)
      if (i % 5 === 0) g.beam(c.zinc, at(a, d * 19, 22), at(b, d * 34, 15), 2.276 * scale)
    }
  }
  // Elevator machinery crowns each arc. Antennae stay within the site
  // envelope even on the tilted secondary bow.
  const p = at(0.5, 0, 32)
  slab(g, c.shadow, p, [84 * scale, 14 * scale, 104 * scale], 6)
  slab(g, c.armour, add(p, [0, 11 * scale, 0]), [67 * scale, 9 * scale, 93 * scale], 6)
  pane(
    g,
    add(p, [31 * scale, 1, -52 * scale - 0.2]),
    add(p, [-31 * scale, 1, -52 * scale - 0.2]),
    6 * scale,
    [0, 0, -1],
    tile.terminal,
  )
  for (const s of sides) {
    aerial(g, add(p, [22 * s * scale, 13 * scale, 11]), 21 * scale)
    g.lamp(add(p, [32 * s * scale, 9 * scale, -41 * scale]), 0xff381c, 5.441, 1)
  }
}

function sledge(g: Works) {
  // The cargo cylinder is carried down the bed on two independently
  // visible induction trucks. Nose points toward the northern threshold.
  const along: [V, V, V] = [
    [0, 0, 1],
    [1, 0, 0],
    [0, 1, 0],
  ]
  const spine = point(0, 34.2, 0)
  const section: [number, number][] = [
    [-139, 0],
    [-138, 1.1],
    [-131, 3.8],
    [-117, 7.71],
    [-93, 14.9],
    [-70, 19.94],
    [-34, 20.67],
    [65, 20.67],
    [93, 17.4],
    [101, 14.2],
    [101, 0],
  ]
  g.g.turn(coat(c.zinc), spine, section, 48, along)
  for (const t of [-48, -25, -2, 21, 44, 63]) {
    g.g.band(coat(c.blue), spine, t - 1.73, t + 1.73, 21.8, 19.8, 0.45, 48, along)
    g.g.band(coat(c.red), spine, t - 0.35, t + 0.35, 21.956, 21.1, 0.26, 48, along)
  }
  for (let j = 0; j < 16; j++) {
    const a = (2 * Math.PI * j) / 16
    const p = point(Math.cos(a) * 20.592, 34.2 + Math.sin(a) * 20.592, 0)
    g.pipe(c.shale, add(p, [0, 0, -38]), add(p, [0, 0, 66]), 0.593, 8)
  }
  for (const s of sides) {
    g.face(tile.company, s * 21.13, 34.2, -12, 13.67, 5.68, s)
    g.face(tile.glazing, s * 14.8, 37.213, -90, 7.97, 1.57, s)
    for (const v of [-66, 52]) {
      slab(g, c.shadow, [0, 6.2, v], [68, 5.67, 25], 3)
      slab(g, c.red, [0, 9, v], [65, 1.94, 19.32], 2)
      g.beam(c.armour, [13 * s, 17, v], [27 * s, 9, v], 5.106, 11.25)
      g.beam(c.fuel, [16 * s, 23, v], [29 * s, 8, v], 2.1, 5.61)
      handrail(g, [31 * s, 10, v - 8], [31 * s, 10, v + 8], 9)
      g.lamp([32 * s, 10, v + 9], c.lamp, 3.112)
      umbilical(g, [29 * s, 11, v], [19 * s, 36, v + 7], 7, 0.501, c.shadow)
    }
  }
  for (let j = -1; j <= 1; j++) {
    const at = point(8 * j, 32 + Math.abs(j) * 4, 101)
    g.g.turn(
      coat(c.shadow),
      at,
      [
        [0, 1.78],
        [8, 3.61],
        [8, 2.88],
        [1, 0.94],
      ],
      24,
      along,
    )
  }
}
export function launchMesa(y: Yard) {
  y.order('Frost • accelerator bed', spine, base)
  for (const s of sides) {
    const v = s < 0 ? rails[0][0] : rails[rails.length - 1][0]
    y.order('Frost • launch abutments ' + s, (g) => headstock(g, s), [
      ...sled(0, 0, v),
      phase(yaw) + (s > 0 ? 2 : 0),
    ])
  }
  for (const i of [0, 1]) y.order('Frost • insertion gantry ' + i, (g) => driverBow(g, i), base)
  const pylons: Pose[] = [],
    coils: Pose[] = []
  for (let j = 1; j < rails.length; j++) {
    const [a, r] = rails[j - 1],
      [b, w] = rails[j]
    const count = Math.ceil(Math.hypot(w - r, b - a) / 33)
    for (let i = 0; i < count; i++)
      for (const s of sides) {
        const t = (i + 0.5) / count
        const h: Pose = [
          ...sled(s * 0.938 * (r + t * (w - r)), 0, a + t * (b - a)),
          phase(yaw + Math.atan2(s * (w - r), b - a)) + (s === 1 ? 0 : 2),
        ]
        pylons.push(h)
      }
  }
  for (let j = -49; j <= 49; j++)
    for (const s of sides) coils.push([...sled(51.2 * s, deck, 26.5 * j), phase(yaw) + (s < 0 ? 0 : 2)])
  y.order('Frost • retaining knees', pile, ...pylons)
  y.order('Frost • induction coils', coil, ...coils)
  y.motion('Frost • loaded insertion stage', sledge, (t) => [
    ...sled(0, deck, -165 + 298 * Math.sin(t * 0.016)),
    phase(yaw),
  ])
}
