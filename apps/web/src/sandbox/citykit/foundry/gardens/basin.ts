import { add, tau, type V, type Coating } from '../../../vessel/geometry'
import { formedTube, metal } from '../../../port/metalwork'
import {
  type Bed,
  blade,
  sides,
  up,
  out,
  earth,
  steel,
  bronze,
  gold,
  polar,
  shade,
  junction,
} from './botany.ts'
import { surface } from './tissue.ts'
import { reeds, stone } from './wetland.ts'
import { inlets, jet } from './marsh.ts'
import { coping, stoplock } from './lock.ts'

const basalt = metal.grit(0x514f48)
const slate = metal.grit(0x6d7469)
const silica = metal.grit(0xb2aa90)
const quartz = metal.grit(0xd3c4ad)
const gasket = metal.elastic(0x282d29)
const steam = metal.satin(0x726f66)
const waterline = 0.508

function water(b: Bed) {
  const { g, fine } = b
  const fluid: Coating = [0x374e4b, 0.114, 72]
  const s = surface(g, false, true)
  const n = fine ? 84 : 28,
    bands = fine ? 26 : 6
  s.row([[[0, waterline, 0], fluid]])
  for (let j = 1; j <= bands; j++) {
    const r = (1.788 * j) / bands
    s.row(
      Array.from({ length: n }, (_, i): [V, Coating] => {
        const angle = (tau * i) / n
        const pt = polar(angle, r, waterline)
        const d = Math.hypot(pt[0] - 0.786, pt[2] + 0.973)
        const wave = Math.sin(d * 25.6 + Math.cos(angle * 2.7) * 0.28) * Math.exp(-d * 0.94)
        const wind = Math.sin(34 * pt[2] + 6 * pt[0] + Math.cos(pt[0] * 8 + pt[2] * 7))
        pt[1] += 0.011 * wave + 0.0031 * wind
        return [pt, shade(fluid, 1.008 + 0.25 * wave + 0.069 * wind - 0.35 * Math.max(0, r - 1.217))]
      }),
    )
  }
  s.finish()
}

// A notched lilypad closes around its submerged stalk. Raised folds follow
// the radial veins. The retained water bead sits on top of the central dimple.
export function pad(b: Bed, x: number, z: number, r: number, turn: number, id: number) {
  const { g, fine, leaves, bloom } = b
  const p: V = [x, waterline + 0.005, z]
  const n = fine ? 36 : 12
  const col = shade(leaves[(id % 2) + 1], 0.941 + 0.217 * Math.sin(2 * id))
  for (const underside of [false, true]) {
    const s = surface(g, underside)
    const rim: V[] = []
    const start = underside ? add(p, [0, -0.009, 0]) : p
    s.row([[start, underside ? leaves[0] : leaves[3]]])
    const sections = underside
      ? [
          [0.39, -0.003],
          [0.86, 0.002],
          [1, 0.031],
        ]
      : [
          [0.39, 0.009],
          [0.86, 0.013],
          [1, 0.031],
        ]
    for (const [radius, h] of sections) {
      const ring = Array.from({ length: n + 1 }, (_, i): [V, Coating] => {
        const a = turn + 0.253 + ((tau - 0.506) * i) / n
        const edge = r * (1 + 0.055 * Math.cos(5 * a + id) + 0.013 * Math.sin(12 * a))
        const rib = i % 3 === 0
        const q = polar(a, radius * edge, h + (rib ? 0.004 : 0) + 0.007 * Math.sin(4 * a) * radius)
        return [add(p, q), underside ? leaves[0] : rib ? shade(col, 1.201) : col]
      })
      rim.push(ring[0][0], ring[n][0])
      s.row(ring)
    }
    s.finish()
    if (underside) {
      for (const side of [0, 1]) {
        const a = turn + (side ? -0.253 : 0.253)
        const toward = polar(a + ((side ? 1 : -1) * Math.PI) / 2, 1, 0)
        const first = rim[side],
          second = rim[side + 2],
          end = rim[side + 4]
        const shoulder = add(first, [0, 0.012, 0]),
          edge = add(second, [0, 0.011, 0])
        g.face([p, shoulder, first, start], col, toward)
        g.face([shoulder, edge, second, first], col, toward)
        g.face([edge, end, second], col, toward)
      }
    }
  }
  g.pipe(leaves[1], [x - 0.014, waterline - 0.11, z + 0.041], p, 0.016, 6)
  if (id % 3 === 0) {
    const flower = add(p, [0.026, 0.086, 0.054])
    g.pipe(leaves[1], p, flower, 0.011, 6)
    for (let j = 0; j < (fine ? 15 : 8); j++) {
      const t = j / (fine ? 15 : 8)
      const petal = j % 3 === 0 ? quartz : bloom
      blade(
        b,
        petal,
        bloom,
        flower,
        turn + 2.399963 * j,
        r * (0.702 - 0.373 * t),
        0.044 + 0.109 * t,
        -0.016,
        0.033,
        0.57,
      )
    }
    g.pipe(gold, flower, add(flower, [0, 0.107, 0]), 0.027, 9, 0.019)
    if (fine)
      for (let i = 0; i < 9; i++) {
        const q = add(flower, polar(2.399 * i, 0.026, 0.113 + 0.011 * Math.sin(i)))
        g.pipe(gold, flower, q, 0.0031, 5)
        g.pipe(b.bloom, q, add(q, [0, 0.011, 0]), 0.0044, 5)
      }
  } else if (fine) {
    g.turn(
      [0x9cbdba, 0.068, 72],
      add(p, [0, 0.002, 0]),
      [
        [-0.006, 0],
        [-0.003, 0.013],
        [0.005, 0.01],
        [0.011, 0],
      ],
      8,
      up,
    )
  }
}

function apron(b: Bed) {
  const { g, m, fine } = b
  const steps = fine ? 84 : 36
  const facing = basalt
  g.turn(
    m.tread,
    [0, 0, 0],
    [
      [0, 0],
      [0, 1.846],
      [0.076, 1.883],
      [0.152, 1.867],
      [0.152, 0],
    ],
    steps,
    up,
  )
  g.turn(
    m.frame,
    [0, 0, 0],
    [
      [0.108, 1.628],
      [0.108, 1.873],
      [0.167, 1.936],
      [0.396, 1.968],
      [0.451, 1.972],
      [0.476, 1.783],
      [0.436, 1.744],
      [0.236, 1.705],
      [0.108, 1.628],
    ],
    steps,
    up,
  )
  g.band(facing, [0, 0, 0], 0.185, 0.397, 1.981, 1.922, 0.022, steps, up)
  coping(b)
  g.band(steam, [0, 0, 0], 0.388, 0.436, 2.013, 1.937, 0.011, steps, up)
  g.band(m.frame, [0, 0, 0], 0.422, 0.548, 1.779, 1.724, 0.009, steps, up)
  g.band(steam, [0, 0, 0], 0.22, 0.256, 1.996, 1.954, 0.009, steps, up)
  if (fine) g.band(m.seam, [0, 0, 0], 0.269, 0.324, 1.99, 1.941, 0.009, steps, up)
  inlets(b, -1.792)
}

function column(b: Bed) {
  const { g, m, fine } = b
  const x = 0.787
  const housing: V = [x, 0, -1.592]
  g.turn(
    m.frame,
    housing,
    [
      [0.273, 0],
      [0.273, 0.286],
      [0.659, 0.285],
      [0.706, 0.239],
      [1.281, 0.214],
      [1.346, 0.158],
      [1.346, 0],
    ],
    fine ? 24 : 12,
    up,
  )
  g.band(m.panel, housing, 0.745, 1.185, 0.245, 0.209, 0.017, fine ? 24 : 12, up)
  for (const y of [0.724, 1.236])
    g.band(m.trim, housing, y - 0.037, y + 0.037, 0.262, 0.2, 0.009, fine ? 28 : 12, up)
  junction(b, x, 0.967, -1.368)
  // A continuous return bend feeds the stilling spout.
  formedTube(
    g,
    bronze,
    [
      [x, 1.221, -1.591],
      [x, 1.454, -1.591],
      [x, 1.454, -0.974],
      [x, 1.293, -0.974],
    ],
    0.072,
    0.113,
    fine ? 16 : 8,
  )
  g.pipe(m.frame, [x, 1.234, -0.974], [x, 1.341, -0.974], 0.098, 12)
  g.pipe(m.trim, [x, 1.221, -0.974], [x, 1.26, -0.974], 0.112, 12)
  jet(b, 1.238)
  if (fine) {
    for (let i = 0; i < 8; i++) {
      const p = add(housing, polar((i * tau) / 8, 0.238, 1.248))
      g.pipe(steam, p, add(p, [0, 0.044, 0]), 0.016, 6)
    }
    for (const s of sides) {
      const a = x + 0.116 * s
      formedTube(
        g,
        gasket,
        [
          [a, 0.812, -1.426],
          [a, 0.812, -1.726],
          [a, 1.284, -1.726],
          [x + 0.044 * s, 1.284, -1.58],
        ],
        0.013,
        0.059,
        8,
      )
    }
    g.band(steel, [x, 0, -0.974], 1.28, 1.302, 0.104, 0.086, 0.004, 14, up)
    // A removable strainer, two clamps and a spindle-mounted bypass wheel.
    // The gauge faces the rim on the service side, clear of the water column.
    for (let j = 0; j < 5; j++) {
      g.band(
        j === 2 ? gasket : steam,
        [x, 1.454, 0],
        -1.372 + j * 0.036,
        -1.35 + j * 0.036,
        0.084,
        0.065,
        0.004,
        14,
        out,
      )
    }
    const wheel: V = [x, 1.027, -1.595]
    g.pipe(steam, [x - 0.171, 1.027, -1.595], [x - 0.429, 1.027, -1.595], 0.042, 12)
    g.band(steel, wheel, -0.298, -0.25, 0.092, 0.028, 0.009, 16)
    g.band(m.accent, wheel, -0.43, -0.392, 0.137, 0.113, 0.007, 24)
    for (let j = 0; j < 5; j++) {
      const a = (tau * j) / 5
      g.pipe(
        m.accent,
        [x - 0.409, 1.027, -1.595],
        [x - 0.409, 1.027 + 0.122 * Math.sin(a), -1.595 + 0.122 * Math.cos(a)],
        0.011,
        7,
      )
    }
    g.pipe(steel, [x - 0.452, 1.027, -1.595], [x - 0.423, 1.027, -1.595], 0.031, 6)
    const gauge: V = [x + 0.293, 1.144, -1.543]
    g.pipe(m.frame, [x + 0.192, 1.087, -1.528], [x + 0.293, 1.144, -1.54], 0.039, 8)
    g.band(steam, gauge, -0.061, 0.044, 0.102, 0, 0.009, 22, out)
    g.band(silica, gauge, 0.041, 0.048, 0.086, 0, 0.001, 20, out)
    g.band(steel, gauge, 0.036, 0.061, 0.099, 0.083, 0.004, 24, out)
    for (let j = 0; j <= 14; j++) {
      const a = -0.81 + (4.761 * j) / 14
      const r = j % 2 ? 0.071 : 0.06
      g.beam(
        j > 11 ? m.accent : m.frame,
        [gauge[0] + 0.081 * Math.cos(a), gauge[1] + 0.081 * Math.sin(a), gauge[2] + 0.049],
        [gauge[0] + r * Math.cos(a), gauge[1] + r * Math.sin(a), gauge[2] + 0.049],
        0.003,
        0.004,
      )
    }
    g.pipe(
      m.frame,
      [gauge[0], gauge[1], gauge[2] + 0.034],
      [gauge[0], gauge[1], gauge[2] + 0.062],
      0.009,
      9,
    )
    g.beam(
      m.accent,
      [gauge[0], gauge[1], gauge[2] + 0.056],
      [gauge[0] - 0.028, gauge[1] + 0.056, gauge[2] + 0.056],
      0.005,
      0.004,
    )
  }
  g.pipe(bronze, [x, 1.119, -1.726], [x, 1.119, -1.972], 0.119, 10)
  g.pipe(m.frame, [x, 1.119, -1.926], [x, 1.119, -2.048], 0.068, 9)
  g.pipe(m.accent, [x - 0.153, 1.119, -2.027], [x + 0.154, 1.119, -2.027], 0.031, 8)
}

export function thermal(b: Bed) {
  apron(b)
  water(b)
  column(b)
  stoplock(b)
  const clumps: [number, number, number][] = [
    [-0.947, -0.683, 1.592],
    [-0.533, -0.984, 1.39],
    [-1.318, 0.035, 1.251],
    [-0.081, -1.295, 1.937],
    [0.789, -0.093, 1.211],
    [1.087, 0.656, 0.857],
    [-1.059, 0.684, 0.843],
  ]
  for (const [k, [x, z, h]] of clumps.entries()) {
    // Root pockets emerge from a wet silt shelf. Boulders follow the shelf,
    // with the surrounding rushes several growth stages behind the main clump.
    b.g.turn(
      shade(earth, 0.72 + k * 0.05),
      [x, 0.48, z],
      [
        [-0.043, 0],
        [-0.034, 0.343],
        [0.027, 0.321],
        [0.068, 0.203],
        [0.082, 0],
      ],
      b.fine ? 16 : 8,
      up,
    )
    reeds(b, [x, 0.514, z], h, k)
    for (let i = 0; i < (b.fine ? 5 : 3); i++) {
      const a = k * 2.399 + i * 1.843
      const q = add([x, 0.506, z], polar(a, 0.299 + 0.048 * Math.cos(i + k), 0))
      stone(b, q, 0.169 + 0.065 * Math.sin(a * 2.37), k * 11 + i)
      if (!b.fine) continue
      const root = add([x, 0.513, z], polar(a + 0.7, 0.18, 0))
      for (let j = 0; j < 7; j++) {
        const az = 2.399963 * j + a
        blade(
          b,
          b.leaves[(i + j) % 3],
          b.leaves[0],
          root,
          az,
          0.159 + 0.062 * Math.cos(az),
          0.113 + 0.116 * Math.sin(az),
          0.094,
          0.022,
          0.41,
          false,
        )
      }
      for (let j = 0; j < 5; j++) {
        const origin = add(q, polar(j * 2.39996 + a, 0.15, -0.003))
        const r = 0.024 + 0.032 * Math.abs(Math.cos(i * k + j))
        b.g.turn(
          shade(slate, 0.92 + 0.293 * Math.sin(i + j)),
          origin,
          [
            [-0.034, 0],
            [0, r],
            [0.036, r * 0.728],
            [0.048, 0],
          ],
          6,
          up,
        )
      }
    }
  }
  const pads = [
    [0.39, 0.231, 0.292],
    [0.39, 0.704, 0.189],
    [-0.535, 0.211, 0.216],
    [-0.147, 0.586, 0.258],
    [-0.646, 1.022, 0.188],
    [0.711, 1.125, 0.148],
    [-0.221, -0.364, 0.235],
    [0.197, 1.281, 0.147],
  ]
  for (const [i, [x, z, r]] of pads.entries()) pad(b, x, z, r, i * 2.399963, i)
  for (let j = 0; j < (b.fine ? 25 : 11); j++) {
    const a = j * 2.39996
    const at = polar(a, 1.539 + 0.085 * Math.sin(j * 4.62), waterline - 0.014)
    stone(b, at, 0.087 + 0.139 * Math.abs(Math.sin(j * 2.412)), 35 + j)
  }
}
