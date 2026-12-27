// Keep the actual service end legible even while the street hardware is
// arriving. Each of these has a measured upright, ledge or call button at
// the same fraction of its own survey as the corresponding citykit piece.
import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { finishedWorks } from '../../citykit/surface'
import {
  amber,
  bronze,
  frost,
  glass,
  grey,
  ink,
  iron,
  outline,
  signs,
  tube,
  type Outline,
} from '../../citykit/finishing/outline'
import { stock } from '../terminal/profiles'

export type Case = 'locator' | 'railboard' | 'first-aid' | 'call-button' | 'mail-slot' | 'queue'
const verdigris = metal.enamel(0x456555),
  cobalt = metal.enamel(0x365366)
const parchment = metal.grit(0xbdb193)

function railboard(a: Outline) {
  const { bar, deck, pier, ice, dust, p, glow, g } = a
  const metal = ice ? grey : dust ? bronze : verdigris
  for (const s of signs) {
    const x = s * 0.354
    pier(iron, x, 0, -0.031, 0.191, 0.071, 0.701, 0.039, 0.11, 0.356)
    bar(metal, x, 0.472, -0.095, 0.081, 0.849, 0.186)
    bar(glow, x, 0.631, -0.195, 0.033, 0.367, 0.026)
  }
  pier(p.frame, 0, 0.348, -0.039, 0.927, 0.557, 0.381, 0.061)
  bar(glass, 0, 0.669, 0.154, 0.817, 0.412, 0.037)
  bar(metal, 0, 0.881, 0.016, 0.964, 0.079, 0.441)
  deck(ice ? p.rib : iron, 0, 0.969, 0, 0.935, 0.061, 0.818, ice ? -0.071 : -0.032, 0.993, 0.041)
  // Three lines with a route mark, terminus and departure column.
  for (let i = 0; i < 3; i++) {
    const y = 0.793 - 0.112 * i
    for (const [x, w, m] of [
      [-0.307, 0.095, i === 1 ? glow : grey],
      [-0.04, 0.297 - i * 0.036, parchment],
      [0.284, 0.14, frost],
    ] as const) {
      g.face(
        [
          [x - w * 0.5, y - 0.016, 0.179],
          [x - w * 0.5, y + 0.016, 0.179],
          [x + w * 0.5, y + 0.016, 0.179],
          [x + w * 0.5, y - 0.016, 0.179],
        ],
        m,
        [0, 0, 1],
      )
    }
  }
  bar(metal, -0.078, 0.411, 0.216, 0.621, 0.095, 0.317)
  bar(ink, -0.079, 0.419, 0.383, 0.318, 0.028, 0.04)
  bar(parchment, -0.079, 0.391, 0.413, 0.137, 0.072, 0.033)
  for (const s of signs) bar(ice ? frost : bronze, s * 0.458, 0.711, -0.037, 0.034, 0.239, 0.165)
}

// A tactile locator is a table, with the key rail at 760 mm and a raised
// neighbourhood on the top. Its cover does not obscure the pedestrian line.
function locator(a: Outline) {
  const { bar, deck, pier, brace, p, ice, dust, glow } = a
  for (const s of signs) {
    pier(iron, s * 0.304, 0, -0.014, 0.193, 0.124, 0.779, 0.034, 0.121, 0.578)
    pier(
      dust ? bronze : p.frame,
      s * 0.304,
      0.087,
      0,
      0.116,
      0.532,
      0.493,
      0.036,
      0.065,
      0.658,
      -0.009,
      -s * 0.053,
    )
  }
  bar(p.rib, 0, 0.643, 0, 0.969, 0.105, 0.914)
  bar(ice ? grey : parchment, 0, 0.699, -0.038, 0.914, 0.039, 0.752)
  for (const [x, z, w, d, h] of [
    [-0.311, -0.111, 0.154, 0.159, 0.131],
    [-0.138, -0.188, 0.096, 0.183, 0.243],
    [0.024, -0.206, 0.119, 0.241, 0.103],
    [0.284, -0.182, 0.232, 0.159, 0.16],
    [-0.203, 0.167, 0.181, 0.116, 0.089],
    [0.129, 0.137, 0.086, 0.172, 0.28],
    [0.297, 0.133, 0.152, 0.164, 0.083],
  ]) {
    bar(h > 0.18 ? (ice ? cobalt : verdigris) : p.frame, x, 0.717 + h * 0.5, z, w, h, d)
  }
  brace(glow, [-0.402, 0.732, 0.053], [0.398, 0.732, -0.038], 0.019, 0.03)
  deck(iron, 0, 0.774, 0.412, 0.956, 0.069, 0.157, -0.062)
  bar(glow, -0.104, 0.694, 0.481, 0.471, 0.027, 0.021)
}

// The cross appears from both sides of a walk. Tie both faces of the
// lantern to the same column, separate from the pull bar of the cabinet.
function beacon(a: Outline) {
  const { ice, dust, pier, bar, duct, p, deck } = a
  const coat = ice ? cobalt : dust ? bronze : verdigris
  pier(iron, 0, 0, -0.047, 0.814, 0.083, 0.73, 0.097, 0.552, 0.463)
  pier(p.frame, 0, 0.066, -0.151, 0.414, 0.829, 0.297, 0.043, 0.249, 0.216)
  pier(coat, 0, 0.174, -0.002, 0.807, 0.451, 0.511, 0.094, 0.801, 0.473)
  bar(glass, 0, 0.426, 0.238, 0.578, 0.197, 0.049)
  for (const s of signs) bar(iron, s * 0.161, 0.329, 0.265, 0.059, 0.042, 0.124)
  bar(ice ? grey : tube, 0, 0.329, 0.313, 0.39, 0.032, 0.048)
  deck(p.rib, 0, 0.649, 0, 0.873, 0.051, 0.69, -0.035)
  pier(coat, 0, 0.747, -0.122, 0.738, 0.219, 0.476, 0.084)
  for (const s of signs) {
    bar(frost, 0, 0.859, -0.122 + 0.239 * s, 0.424, 0.046, 0.019)
    for (const t of signs) bar(frost, 0, 0.859 + 0.048 * t, -0.122 + 0.239 * s, 0.146, 0.051, 0.019)
    bar(frost, s * 0.363, 0.861, -0.117, 0.023, 0.044, 0.194)
  }
  duct(amber, 0, 0.965, -0.132, 0.035, 0.12, 0.095, 8)
}

function crossing(a: Outline) {
  const { ice, dust, pier, bar, duct, p, deck, g, glow } = a
  pier(iron, 0, 0, -0.027, 0.813, 0.074, 0.778, 0.138, 0.583, 0.547)
  const m = ice ? cobalt : dust ? bronze : verdigris
  duct(m, 0, 0.059, -0.091, 0.579, 0.172, 0.114, 8)
  pier(p.frame, 0, 0.569, 0.021, 0.632, 0.342, 0.506, 0.097, 0.614, 0.531)
  bar(ink, 0, 0.742, 0.284, 0.507, 0.247, 0.069)
  g.pipe(glow, [0, 0.743, 0.308], [0, 0.743, 0.378], 0.163, 10)
  g.pipe(m, [0, 0.743, 0.375], [0, 0.743, 0.433], 0.104, 10)
  deck(m, 0, 0.964, 0.053, 0.746, 0.065, 0.738, -0.045)
  for (const s of signs) bar(ice ? amber : grey, s * 0.311, 0.754, 0.028, 0.035, 0.066, 0.232)
}

function mailSlot(a: Outline, queue: boolean) {
  const { ice, dust, p, bar, deck, pier, brace, glow } = a
  const m = ice ? cobalt : dust ? bronze : verdigris
  pier(iron, 0, 0, -0.023, 0.771, 0.094, 0.79, 0.081, 0.648, 0.719)
  pier(
    queue ? p.frame : m,
    0,
    0.069,
    -0.091,
    0.597,
    queue ? 0.796 : 0.633,
    0.559,
    0.064,
    queue ? 0.427 : 0.734,
    0.52,
  )
  if (queue) {
    pier(m, 0, 0.54, -0.033, 0.798, 0.341, 0.563, 0.05, 0.811, 0.477, -0.064)
    bar(glass, 0, 0.701, 0.221, 0.626, 0.27, 0.142)
    bar(glow, -0.041, 0.749, 0.296, 0.398, 0.039, 0.022)
    bar(ice ? amber : tube, -0.135, 0.657, 0.296, 0.19, 0.031, 0.021)
    deck(iron, 0, 0.552, 0.268, 0.753, 0.064, 0.398, -0.111)
    bar(parchment, 0.107, 0.459, 0.431, 0.159, 0.128, 0.027)
    deck(m, 0, 0.964, -0.006, 0.873, 0.066, 0.791, -0.081, 0.914, 0.053)
    for (const s of signs) bar(glow, s * 0.384, 0.746, -0.088, 0.051, 0.101, 0.311)
  } else {
    bar(ink, 0.036, 0.371, 0.189, 0.528, 0.427, 0.05)
    bar(m, 0.036, 0.37, 0.219, 0.472, 0.372, 0.036)
    bar(iron, 0.026, 0.736, -0.037, 0.741, 0.16, 0.653)
    bar(ink, 0.026, 0.743, 0.301, 0.631, 0.097, 0.048)
    deck(ice ? grey : m, 0, 0.954, -0.013, 0.837, 0.089, 0.814, -0.139, 0.911, 0.062)
    deck(iron, 0.026, 0.704, 0.309, 0.716, 0.033, 0.281, -0.041)
    for (const s of signs) {
      bar(parchment, s * 0.36, 0.542, -0.068, 0.024, 0.17, 0.297)
      brace(m, [s * 0.379, 0.594, -0.176], [s * 0.379, 0.526, -0.064], 0.021)
      brace(m, [s * 0.379, 0.526, -0.064], [s * 0.379, 0.594, 0.046], 0.021)
    }
  }
}

export function caseProfile(g: Works, theme: PortTheme, key: Case) {
  const a = outline(finishedWorks(g, theme, 'street-' + key), theme, stock[theme])
  switch (key) {
    case 'railboard':
      return railboard(a)
    case 'locator':
      return locator(a)
    case 'call-button':
      return crossing(a)
    case 'first-aid':
      return beacon(a)
    default:
      return mailSlot(a, key === 'queue')
  }
}
