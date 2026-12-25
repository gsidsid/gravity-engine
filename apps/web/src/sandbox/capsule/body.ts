import { type Shell, type V, type Coating, add, mul, along, roll, pi, tau } from '../vessel/geometry'
import { paint as p } from '../vessel/finish'

const O: V = [0, 0, 0]
const shield: Coating = [0x392821, 0.76, 7]
const scarlet: Coating = [0xde4b21, 0.41, 0.15]
const radial = (x: number, a: number, r: number): V => [x, Math.cos(a) * r, Math.sin(a) * r]

// Return canister, recovery collar and aft thruster ports.
function recovery(g: Shell) {
  g.turn(
    p.graphite,
    O,
    [
      [-1.455, 0],
      [-1.455, 0.253],
      [-1.382, 0.342],
      [-1.048, 0.396],
      [-0.649, 0.494],
      [-0.649, 0],
    ],
    48,
  )
  g.band(p.nickel, O, -1.5, -1.402, 0.265, 0.192, 0.013, 40)
  g.band(p.shadow, O, -1.484, -1.448, 0.19, 0, 0.011)
  g.band(p.copper, O, -1.489, -1.455, 0.148, 0.11, 0.006)
  g.band(p.steel, O, -1.492, -1.452, 0.077, 0, 0.011)
  g.band(p.carbon, O, -1.411, -1.297, 0.357, 0, 0.025, 48)
  g.band(p.amber, O, -1.348, -1.311, 0.368, 0.352, 0.004, 48)
  g.turn(
    p.foil,
    O,
    [
      [-1.286, 0.346],
      [-1.248, 0.386],
      [-1.087, 0.418],
      [-1.052, 0.382],
    ],
    48,
  )
  g.band(p.nickel, O, -1.094, -1.028, 0.438, 0.394, 0.009, 48)
  for (let i = 0; i < 12; i++) {
    const a = (i * tau) / 12,
      lo = a - 0.241,
      hi = a + 0.241
    g.beam(p.graphite, radial(-1.29, a, 0.354), radial(-1.043, a, 0.426), 0.031, 0.034)
    g.turn(
      i % 3 ? p.ice : scarlet,
      O,
      [
        [-1.015, 0.394],
        [-1.015, 0.432],
        [-0.991, 0.449],
        [-0.789, 0.503],
        [-0.756, 0.49],
        [-0.756, 0.435],
      ],
      4,
      undefined,
      lo,
      hi,
    )
    g.box(p.steel, radial(-1.409, a, 0.298), [0.026, 0.046, 0.048], 0.006, roll(a))
    if (i % 3) continue
    const at = radial(-0.902, a, 0.468)
    const axes = along(O, radial(-0.24, a, 1))
    g.band(p.graphite, at, -0.027, 0.049, 0.086, 0, 0.012, 16, axes)
    g.band(p.nickel, at, 0.022, 0.057, 0.066, 0.051, 0.004, 16, axes)
    g.band(p.shadow, at, 0.031, 0.048, 0.05, 0, 0, 16, axes)
  }
}

function hatch(g: Shell, s: number) {
  const at: V = [0.101, 0, 0.666 * s],
    n: V = [-0.196, 0, 0.981 * s]
  const axis = along(O, n),
    right = mul(axis[2], -1)
  g.band(p.carbon, at, -0.14, 0.03, 0.282, 0, 0.015, 48, axis)
  g.band(p.grey, at, 0.019, 0.061, 0.266, 0.17, 0.011, 48, axis)
  g.band(p.steel, at, 0.051, 0.076, 0.23, 0.18, 0.008, 48, axis)
  g.band(p.rubber, at, 0.048, 0.071, 0.185, 0.141, 0.006, 40, axis)
  g.band(p.canopy, at, 0.025, 0.065, 0.15, 0, 0.013, 48, axis)
  for (let i = 0; i < 12; i++) {
    const a = (tau * i) / 12
    const pos = add(add(at, mul(axis[1], Math.cos(a) * 0.247)), mul(right, Math.sin(a) * 0.247))
    g.band(i % 3 ? p.graphite : p.amber, pos, 0.05, 0.073, 0.013, 0, 0, 7, axis)
  }
  const plaque = add(at, mul(right, 0.496 * s))
  g.box(p.graphite, plaque, [0.052, 0.334, 0.393], 0.018, axis)
  for (let j = 0; j < 7; j++) {
    const rib = add(add(plaque, mul(n, 0.032)), mul(right, (j - 3) * 0.048))
    g.box(j === 5 ? p.amber : p.steel, rib, [0.029, 0.246, 0.022], 0, axis)
  }
  g.mark(
    0,
    add(add(at, mul(right, 0.469 * s)), mul(axis[1], 0.246)),
    mul(right, 0.407),
    mul(axis[1], 0.088),
  )
}

export function article(g: Shell) {
  recovery(g)
  g.turn(
    p.shadow,
    O,
    [
      [-0.784, 0],
      [-0.784, 0.452],
      [-0.681, 0.497],
      [0.943, 0.819],
      [1.114, 0.839],
      [1.114, 0],
    ],
    48,
  )
  // Ceramic wedges separated by recessed seams. The aft inserts are optical ports.
  for (let i = 0; i < 12; i++) {
    const a = (i * tau) / 12,
      lo = a - 0.252,
      hi = a + 0.252
    g.turn(
      i % 3 === 0 ? p.canopy : p.graphite,
      O,
      [
        [-0.725, 0.468],
        [-0.722, 0.507],
        [-0.419, 0.572],
        [-0.419, 0.531],
      ],
      5,
      undefined,
      lo,
      hi,
    )
    g.turn(
      i === 6 ? p.grey : p.porcelain,
      O,
      [
        [-0.396, 0.535],
        [-0.396, 0.579],
        [-0.359, 0.593],
        [0.73, 0.813],
        [0.772, 0.806],
        [0.772, 0.757],
      ],
      5,
      undefined,
      lo,
      hi,
    )
    g.turn(
      i % 3 === 0 ? scarlet : p.amber,
      O,
      [
        [0.705, 0.79],
        [0.705, 0.817],
        [0.746, 0.825],
        [0.746, 0.779],
      ],
      5,
      undefined,
      lo,
      hi,
    )
    g.turn(
      i % 3 ? p.grey : p.ice,
      O,
      [
        [0.797, 0.763],
        [0.797, 0.821],
        [0.954, 0.852],
        [0.995, 0.842],
        [0.995, 0.804],
      ],
      5,
      undefined,
      lo,
      hi,
    )
    g.box(p.graphite, radial(0.911, a, 0.851), [0.083, 0.043, 0.179], 0.009, roll(a))
    g.box(i % 3 ? p.nickel : p.warm, radial(0.911, a, 0.876), [0.045, 0.014, 0.115], 0, roll(a))
    g.box(p.steel, radial(-0.69, a + 0.245, 0.53), [0.086, 0.021, 0.049], 0, roll(a + 0.245))
    if (i % 3 === 0) continue
    for (let j = 0; j < 4; j++)
      g.box(
        j === 0 ? p.cyan : p.steel,
        radial(-0.631 + j * 0.046, a, 0.539 + j * 0.009),
        [0.023, 0.024, 0.157],
        0,
        roll(a),
      )
    for (const sign of [-1, 1]) {
      g.pipe(
        p.nickel,
        radial(0.578, a + 0.172 * sign, 0.765),
        radial(0.575, a + 0.172 * sign, 0.789),
        0.014,
        6,
      )
    }
    if (i % 3 === 1) {
      g.beam(scarlet, radial(-0.296, a - 0.057, 0.604), radial(0.647, a - 0.057, 0.796), 0.024, 0.095)
      g.beam(
        p.graphite,
        radial(-0.297, a + 0.074, 0.605),
        radial(0.645, a + 0.074, 0.797),
        0.023,
        0.037,
      )
    }
  }
  g.band(p.tungsten, O, -0.763, -0.709, 0.527, 0.441, 0.011, 52)
  g.band(p.steel, O, -0.441, -0.4, 0.594, 0.531, 0.009, 52)
  g.band(p.amber, O, -0.398, -0.326, 0.609, 0.566, 0.008, 52)
  g.band(p.graphite, O, 0.751, 0.815, 0.834, 0.783, 0.009, 52)
  g.band(p.copper, O, 0.762, 0.783, 0.843, 0.804, 0.003, 52)
  hatch(g, 1)
  hatch(g, -1)
  g.band(p.tungsten, O, 0.983, 1.085, 0.868, 0.755, 0.025, 64)
  g.band(p.nickel, O, 1.016, 1.043, 0.884, 0.866, 0.005, 64)
  g.band(p.graphite, O, 1.065, 1.205, 0.889, 0.727, 0.018, 64)
  const profile: [number, number][] = [
    [1.09, 0.834],
    [1.09, 0.89],
    [1.134, 0.9],
  ]
  for (let i = 1; i <= 16; i++) {
    const angle = (i * pi) / 32
    profile.push([1.134 + 0.366 * Math.sin(angle), i === 16 ? 0 : 0.9 * Math.cos(angle)])
  }
  g.turn(shield, O, profile, 72)
}
