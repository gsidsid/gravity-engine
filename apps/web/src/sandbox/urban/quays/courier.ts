// Local orbital courier. The landing shoes carry the wing roots, leaving
// the hot ends and the passenger pressure hull off the deck.
import type { PortTheme } from '../../berths/reserve'
import { limbs, seam, zinc } from '../../headhouses/section'
import { tile, type Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type V, type Coating, along, tau } from '../../vessel/geometry'
import { foil, sweep, spire, stock } from '../terminal/profiles'

// Cross-sections run from tail to nose. The roof centreline, chines and
// sill are carried the full length of the craft.
type Frame = [z: number, y: number, half: number, height: number]
function cabin(
  g: Works,
  x: number,
  rows: Frame[],
  roof: Coating,
  side: Coating,
  rail: Coating,
  bottom: Coating,
) {
  sweep(
    g,
    rows.map(([z, y, u, h]): V[] => [
      [x - 0.58 * u, y + h, z],
      [x + 0.58 * u, y + h, z],
      [x + 0.913 * u, y + 0.53 * h, z],
      [x + u, y - 0.078 * h, z],
      [x + 0.838 * u, y - 0.499 * h, z],
      [x + 0.434 * u, y - h, z],
      [x - 0.434 * u, y - h, z],
      [x - 0.838 * u, y - 0.499 * h, z],
      [x - u, y - 0.078 * h, z],
      [x - 0.913 * u, y + 0.53 * h, z],
    ]),
    [roof, side, side, rail, bottom, bottom, bottom, rail, side, side],
    rail,
  )
}

const cowl = metal.satin(0x9c9e97)
const bore = metal.carbon(0x191e21)
const glass = metal.glass(0x112934)

function nacelle(g: Works, theme: PortTheme, s: number, fine: boolean) {
  const t = g.g,
    { shell, trim, dark, flank, frame } = stock[theme]
  const x = s * 6.674
  const throat: V = [x, 7.14, -19]
  const axis = along(throat, [x, 7.14, -21])
  if (!fine) {
    cabin(
      g,
      x,
      [
        [-21, 7.14, 3.13, 3.17],
        [-13, 7.181, 3.845, 3.88],
        [-4, 6.74, 3.369, 2.94],
        [7, 6.19, 2.73, 2.448],
        [10.47, 6.533, 1.892, 1.222],
      ],
      flank,
      shell,
      trim,
      frame,
    )
    t.turn(
      cowl,
      throat,
      [
        [0.97, 2.27],
        [2.36, 2.846],
        [4.675, 2.673],
        [5.924, 2.101],
        [5.924, 1.655],
      ],
      12,
      axis,
    )
    t.turn(
      dark,
      throat,
      [
        [5.23, 1.721],
        [7.72, 2.02],
        [9, 2.234],
        [9, 1.835],
        [6.11, 0.981],
        [5.172, 0],
      ],
      12,
      axis,
    )
    t.band(trim, throat, 3.412, 4.19, 2.937, 2.596, 0, 12, axis)
    t.pipe(bore, [x, 6.77, 7.994], [x, 6.686, 10.736], 1.91, 10, 1.536)
    spire(
      g,
      [
        [8.278, x, -12, 1.4, 6.673],
        [11, x + s * 0.482, -12.974, 1.268, 5.782],
        [15.529, x + s * 2.219, -18.92, 0.626, 3.016],
        [16.49, x + s * 2.378, -19.483, 0.486, 2.396],
      ],
      shell,
      trim,
      flank,
    )
    t.beam(trim, [x + s * 1.029, 11.711, -18.181], [x + s * 2.5, 16.252, -21.484], 0.568, 0.897)
    return
  }
  t.band(zinc, throat, 4.379, 4.723, 2.852, 2.61, 0.037, 18, axis)
  for (let i = 0; i < 12; i++) {
    const a = (i * tau) / 12
    const point = (r: number, z: number): V => [x + Math.sin(a) * r, 7.14 + Math.cos(a) * r, -19 - z]
    t.beam(cowl, point(1.809, 6.573), point(2.208, 8.947), 0.18, 0.159)
    t.pipe(frame, point(2.865, 2.381), point(2.517, 5.148), 0.104, 6)
  }
  for (let i = 0; i < 7; i++) {
    const z = -16.3 + i * 1.563,
      drop = Math.max(0, i - 3) * 0.293
    t.beam(frame, [x + s * 1.072, 10.89 - drop, z], [x + s * 2.648, 10.087 - drop, z], 0.349, 0.442)
  }
  t.pipe(trim, [x, 6.686, 10.512], [x, 6.689, 11.18], 0.575, 12, 0.212)
  t.band(cowl, [x, 6.686, 10.737], -0.222, 0.104, 1.702, 1.448, 0.031, 20, axis)
  for (let j = 0; j < 4; j++) {
    const q = 3.557 - j * 2.161
    t.box(rail, [x + s * (2.949 + j * 0.081), 6.53, q], [0.509, 1.817, 1.21])
  }
}

const rail = metal.enamel(0x414846)
function shoe(g: Works, x: number, z: number, fine: boolean) {
  const t = g.g
  const a: V = [x, 0.739, z],
    b: V = [x * 0.795, 5.467, z - 0.863]
  if (!fine) {
    t.box(seam, [x, 0.241, z], [2.233, 0.482, 4.414])
    t.box(zinc, [x, 0.601, z], [1.833, 0.474, 3.991])
    t.pipe(rail, a, b, 0.516, 8, 0.71)
    t.beam(cowl, [x, 0.761, z + 1.412], [x * 0.854, 3.679, z - 0.436], 0.602, 0.452)
  } else {
    t.pipe(cowl, [x, 0.744, z], [x * 0.922, 2.563, z - 0.329], 0.609, 12)
    for (const s of limbs) {
      t.beam(
        rail,
        [x + s * 0.761, 0.581, z - 1.362],
        [x * 0.87 + s * 0.181, 3.731, z - 0.937],
        0.226,
        0.196,
      )
      t.pipe(
        zinc,
        [x + s * 0.521, 0.927, z - 0.293],
        [x * 0.792 + s * 0.68, 5.172, z - 0.972],
        0.081,
        6,
      )
    }
  }
}

export function courier(g: Works, theme: PortTheme, fine: boolean) {
  const t = g.g,
    { shell, rib, trim, light, frame, dark, flank } = stock[theme]
  const main = theme === 'badlands' ? flank : shell
  if (!fine) {
    cabin(
      g,
      0,
      [
        [-19.817, 6.848, 3.491, 2.616],
        [-13, 7.78, 5.679, 4.27],
        [1.511, 7.72, 5.965, 4.782],
        [10.993, 7.613, 4.931, 4.098],
        [19.221, 7.218, 3.855, 3.592],
        [27, 6.389, 2.489, 1.941],
        [30.295, 6.326, 0.73, 0.749],
      ],
      main,
      rib,
      trim,
      frame,
    )
    cabin(
      g,
      0,
      [
        [8, 10.507, 2.556, 0.981],
        [12.224, 10.909, 3.167, 1.887],
        [17.917, 10.112, 3.781, 2.046],
        [22.848, 8.421, 3.08, 1.307],
        [25.11, 7.849, 2.37, 0.418],
      ],
      glass,
      glass,
      dark,
      flank,
    )
    t.beam(main, [0, 12.571, 16.945], [0, 8.804, 24.673], 0.363, 0.513)
    t.box(light, [0, 6.191, 30.233], [1.101, 0.398, 0.307])
    g.lamp([0, 6.191, 30.621], 0xf8edcb, 1.827, -1)
  } else {
    t.beam(zinc, [0, 12.767, 1.777], [0, 12.062, 11.663], 0.822, 0.762)
    t.pipe(rail, [0, 12.551, 2], [0, 14.328, -1.163], 0.162, 6, 0.097)
    t.pipe(cowl, [0, 12.624, 2.611], [0, 13.966, 1.484], 0.12, 6)
    g.roof(tile.grating, 0, 12.542, -3.742, 4.823, 5.381)
    t.box(frame, [0, 12.239, -3.742], [5.121, 0.487, 5.922])
    for (let i = 0; i < 5; i++) {
      t.box(zinc, [0, 12.581, -6.039 + i * 1.075], [4.881, 0.233, 0.174])
    }
  }
  shoe(g, 0, 16.217, fine)
  for (const s of limbs) {
    nacelle(g, theme, s, fine)
    shoe(g, 7.297 * s, -9.591, fine)
    if (!fine) {
      foil(
        g,
        [
          [3.164 * s, 6.293, -17, 15.058, 2.841],
          [10.388 * s, 6.813, -16, 1.684, 2.052],
          [15.937 * s, 7.363, -18, -8.167, 0.862],
          [16.342 * s, 9.651, -18.514, -12.622, 0.466],
        ],
        main,
        trim,
        frame,
        rib,
      )
      t.beam(trim, [s * 2.16, 12.111, 17.53], [s * 3.44, 9.632, 21.847], 0.346, 0.421)
      t.beam(rail, [s * 2.514, 9.47, 22.356], [s * 1.48, 8.216, 25.493], 0.311, 0.231)
      t.box(light, [s * 16.282, 9.542, -15.926], [0.39, 0.397, 1.587])
      g.lamp([s * 16.477, 9.617, -15.883], s < 0 ? 0xff5433 : 0x6cf2ce, 2.018, 1)
    } else {
      for (let j = 0; j < 5; j++) {
        const z = 6.344 + 1.79 * j
        t.beam(
          glass,
          [s * (5.5 - 0.176 * j), 8.916, z],
          [s * (5.116 - 0.188 * j), 9.775, z],
          0.442,
          1.236,
        )
      }
      t.beam(trim, [s * 9.246, 7.683, 2.064], [s * 15.321, 7.632, -8.933], 0.294, 0.623)
      t.beam(cowl, [s * 10.158, 7.572, -14.225], [s * 14.682, 7.627, -15.926], 0.352, 1.246)
      t.beam(dark, [s * 3.482, 9.886, 20.448], [s * 2.482, 11.893, 16.835], 0.37, 0.222)
      t.pipe(rail, [s * 1.211, 5.283, 27.771], [s * 0.479, 5.978, 31.609], 0.144, 7, 0.046)
    }
  }
}
