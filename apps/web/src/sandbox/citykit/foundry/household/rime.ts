import { metal, milled } from '../../../port/metalwork'
import { add, unit, mul, X, Y, Z, type V, type Axes } from '../../../vessel/geometry'
import type { Bench } from '../../market/craft.ts'
import { letters } from '../../market/signs.ts'
import { front, vertical, sides, tau, shade, forge, strand, bezier } from '../form.ts'
import { scuff, weep, weld } from '../wear.ts'
import {
  amber,
  bone,
  bronze,
  copper,
  conduit,
  gauge,
  gun,
  ink,
  iron,
  legend,
  milk,
  oil,
  screw,
  tin,
  union,
} from './hardware.ts'
import { aerator, bowl, drainBase, grate, soapTray } from './sanitary.ts'

const ice = metal.ceramic(0x9ca6a6)
const coal = metal.elastic(0x20282e)
const diesel = metal.enamel(0x324850)
const enamel = metal.enamel(0x697d80)
const inside = metal.satin(0x87867e)
const heater: V = [-0.378, 0, -0.107]

function plinth(b: Bench) {
  const { g, n, fine } = b
  // The foot box, filter station and heating drum share a cast base.
  g.loft(
    coal,
    [
      [0, 0.346, 0.162, 0.051, -0.054, -0.022],
      [0.018, 0.354, 0.17, 0.058, -0.054, -0.022],
      [0.037, 0.354, 0.17, 0.059, -0.054, -0.022],
    ],
    [0, 0, 0],
    vertical,
  )
  g.loft(
    gun,
    [
      [0.03, 0.367, 0.176, 0.059, -0.063, -0.019],
      [0.046, 0.391, 0.185, 0.052, -0.063, -0.019],
      [0.071, 0.384, 0.183, 0.048, -0.063, -0.021],
      [0.096, 0.362, 0.169, 0.045, -0.063, -0.021],
    ],
    [0, 0, 0],
    vertical,
  )
  g.loft(
    diesel,
    [
      [0.086, 0.232, 0.151, 0.061, 0.034, -0.028],
      [0.145, 0.24, 0.174, 0.054, 0.036, -0.029],
      [0.195, 0.262, 0.212, 0.054, 0.037, -0.026],
      [0.541, 0.262, 0.212, 0.057, 0.037, -0.026],
      [0.603, 0.267, 0.234, 0.071, 0.021, -0.023],
      [0.659, 0.25, 0.223, 0.108, 0, -0.036],
    ],
    [0, 0, 0],
    vertical,
  )
  g.loft(
    ink,
    [
      [0.135, 0.249, 0.175, 0.053, 0.035, -0.03],
      [0.147, 0.253, 0.183, 0.052, 0.036, -0.028],
      [0.158, 0.254, 0.186, 0.053, 0.036, -0.028],
      [0.17, 0.24, 0.173, 0.056, 0.036, -0.026],
    ],
    [0, 0, 0],
    vertical,
  )
  g.loft(
    gun,
    [
      [0.507, 0.265, 0.22, 0.061, 0.037, -0.027],
      [0.52, 0.272, 0.228, 0.062, 0.036, -0.026],
      [0.563, 0.276, 0.228, 0.064, 0.029, -0.026],
      [0.581, 0.258, 0.218, 0.061, 0.024, -0.024],
    ],
    [0, 0, 0],
    vertical,
  )
  // Recessed rear return; waste line above the access cap
  drainBase(b, 0.149)
  g.box(gun, [0.109, 0.412, -0.236], [0.324, 0.48, 0.154], 0.028)
  g.box(coal, [0.133, 0.424, -0.312], [0.251, 0.418, 0.031], 0.013)
  g.box(enamel, [0.133, 0.426, -0.329], [0.238, 0.404, 0.023], 0.009)
  for (const s of sides)
    for (const t of sides) screw(b, [0.133 + s * 0.092, 0.426 + t * 0.177, -0.3405], [0, 0, -1], 0.007)
  b.tube(
    iron,
    [
      [0, 0.124, -0.246],
      [0, 0.196, -0.246],
      [0.073, 0.196, -0.246],
    ],
    0.03,
    0.035,
  )
  for (let j = 0; j < 8; j++) {
    const h = 0.295 + 0.036 * j
    g.box(coal, [0.131, h, -0.34], [0.158, 0.018, 0.009], 0.0016)
    g.box(tin, [0.131, h + 0.006, -0.346], [0.171, 0.011, 0.018], 0.003)
  }
  // Pressure-vessel cover beneath the bowl
  g.band(ink, grate, -0.102, -0.054, 0.148, 0, 0.011, n, vertical)
  g.turn(
    ice,
    grate,
    [
      [-0.092, 0.023],
      [-0.092, 0.153],
      [-0.085, 0.182],
      [-0.035, 0.217],
      [0.004, 0.259],
      [0.039, 0.278],
      [0.071, 0.283],
      [0.081, 0.279],
      [0.082, 0.252],
      [0.063, 0.23],
      [-0.003, 0.173],
      [-0.032, 0.033],
    ],
    2 * n,
    vertical,
  )
  // The flared bowl seats inside the insulating return
  bowl(
    b,
    inside,
    [
      [0.653, 0.021, 0.021],
      [0.662, 0.071, 0.071],
      [0.666, 0.148, 0.116],
      [0.698, 0.193, 0.157],
      [0.757, 0.23, 0.207],
      [0.812, 0.258, 0.213, 2.14],
      [0.846, 0.264, 0.222, 2.33],
      [0.854, 0.273, 0.228, 2.29],
      [0.859, 0.295, 0.242, 2.46],
      [0.87, 0.3, 0.248, 2.41],
      [0.876, 0.297, 0.244, 2.31],
      [0.878, 0.265, 0.216, 2.34],
      [0.873, 0.256, 0.208, 2.31],
      [0.848, 0.247, 0.204, 2.24],
      [0.813, 0.236, 0.198, 2.18],
      [0.745, 0.199, 0.153],
      [0.713, 0.149, 0.114],
      [0.692, 0.025, 0.025],
    ],
    10,
  )
  g.band(diesel, grate, 0.061, 0.081, 0.292, 0.266, 0.004, 2 * n, vertical)
  g.band(gun, grate, 0.058, 0.064, 0.294, 0.278, 0.0008, 2 * n, vertical)
  if (fine) {
    for (let i = 0; i < 18; i++) {
      const t = (i * tau) / 18
      const normal: V = [Math.sin(t), 0, Math.cos(t)]
      screw(b, add(add(grate, [0, 0.071, 0]), mul(normal, 0.291)), normal, 0.0043)
    }
    for (const s of sides) {
      weep(g, [0.226, 0.419 + s * 0.13, -0.3405], [0, -0.053, 0], [0, 0, -1], 0.007, 361)
      scuff(g, [0.304 * s, 0.065, 0.204], [0.202 * s, 0.054, 0.204], Z, 0.0034, 11)
    }
  }
}

function serviceDoor(b: Bench) {
  const { g, n, fine } = b
  milled(g, ink, [0.048, 0.348, 0.241], 0.398, 0.317, 0.036, 0.032, 0.006, fine ? 6 : 1)
  milled(g, ice, [0.048, 0.348, 0.259], 0.376, 0.292, 0.029, 0.023, 0.007, fine ? 6 : 1)
  for (const s of sides)
    for (const t of sides) screw(b, [0.048 + s * 0.161, 0.348 + t * 0.126, 0.2735], Z, 0.0075)
  const panel: V = [-0.019, 0.361, 0.28]
  milled(g, diesel, panel, 0.162, 0.198, 0.018, 0.013, 0.003, fine ? 4 : 1)
  gauge(b, add(panel, [0, 0.022, 0.008]), 0.058, 0.32, false)
  legend(b, 'DEFROST', add(panel, [0, -0.062, 0.009]), 0.016, bone, diesel)
  for (let j = 0; j < 7; j++) {
    const y = 0.275 + 0.027 * j
    g.box(coal, [0.139, y, 0.274], [0.114, 0.015, 0.006], 0.002)
    g.box(tin, [0.139, y + 0.007, 0.278], [0.113, 0.007, 0.01], 0.001)
  }
  // Sliding service latch
  for (const x of [0.109, 0.169]) {
    g.box(gun, [x, 0.232, 0.283], [0.022, 0.031, 0.022], 0.003)
    g.pipe(ink, [x, 0.232, 0.288], [x, 0.232, 0.316], 0.007, n)
  }
  g.pipe(iron, [0.102, 0.232, 0.312], [0.176, 0.232, 0.312], 0.009, n)
  if (fine) {
    weep(g, [0.207, 0.469, 0.2735], [-0.005, -0.133, 0], Z, 0.009, 6)
    weep(g, [-0.112, 0.47, 0.2735], [0.001, -0.059, 0], Z, 0.013, 11)
    for (const s of sides)
      scuff(g, [0.042 + s * 0.113, 0.25, 0.2735], [0.04 + s * 0.101, 0.212, 0.2735], Z, 0.0033, 642)
  }
}

function drum(b: Bench) {
  const { g, fine, tube } = b
  const n = fine ? 44 : 14
  g.box(gun, [-0.33, 0.133, -0.038], [0.31, 0.124, 0.305], 0.019)
  g.box(diesel, [-0.319, 0.168, -0.094], [0.34, 0.107, 0.369], 0.018)
  g.turn(
    coal,
    heater,
    [
      [0.201, 0],
      [0.201, 0.117],
      [0.228, 0.144],
      [0.32, 0.144],
      [0.34, 0.116],
      [1.227, 0.116],
      [1.28, 0.13],
      [1.376, 0.127],
      [1.418, 0.092],
      [1.428, 0],
    ],
    n,
    vertical,
  )
  g.turn(
    enamel,
    heater,
    [
      [0.211, 0.125],
      [0.221, 0.151],
      [0.234, 0.154],
      [0.329, 0.154],
      [0.351, 0.149],
      [0.363, 0.132],
      [0.372, 0.112],
    ],
    n,
    vertical,
  )
  g.turn(
    ice,
    heater,
    [
      [1.206, 0.112],
      [1.23, 0.136],
      [1.267, 0.151],
      [1.35, 0.151],
      [1.396, 0.124],
      [1.418, 0.113],
      [1.432, 0.096],
      [1.432, 0.051],
      [1.42, 0.048],
    ],
    n,
    vertical,
  )
  g.band(ink, heater, 1.318, 1.347, 0.155, 0.146, 0.004, n, vertical)
  g.band(iron, heater, 1.407, 1.451, 0.064, 0, 0.008, n, vertical)
  g.band(diesel, heater, 1.441, 1.467, 0.054, 0, 0.003, 8, vertical)
  // Cast angular half-shell on the windward side
  g.box(diesel, [-0.376, 0.814, -0.226], [0.292, 0.931, 0.162], 0.037)
  g.box(gun, [-0.376, 0.82, -0.302], [0.204, 0.772, 0.042], 0.013)
  for (const y of [0.497, 0.862, 1.166]) {
    for (const s of sides) screw(b, [-0.376 + s * 0.075, y, -0.323], [0, 0, -1], 0.007)
    g.box(ink, [-0.376, y, -0.322], [0.061, 0.015, 0.007], 0.001)
  }
  // Copper helix follows the anodised drum and joins the floor return.
  const turns = 14,
    k = fine ? 32 : 12
  const coil = Array.from({ length: k * turns + 1 }, (_, j): V => {
    const a = (tau * j) / k + Math.PI
    return add(heater, [0.124 * Math.sin(a), 0.349 + (0.064 * j) / k, 0.124 * Math.cos(a)])
  })
  strand(g, copper, coil, 0.0115, fine ? 10 : 6)
  // Deep angled guards shade the coil while allowing inspection
  for (const s of sides) {
    const x = -0.378 + s * 0.112
    if (s < 0) {
      g.box(gun, [x, 0.797, 0.012], [0.029, 0.906, 0.074], 0.006)
      g.box(ice, [x, 0.793, 0.05], [0.037, 0.919, 0.032], 0.004)
    } else {
      // Dogleg in the upper guard clears the removable basin by 14 mm.
      for (const [w, d, z, m] of [
        [0.015, 0.037, 0.012, gun],
        [0.018, 0.016, 0.05, ice],
      ] as const) {
        g.loft(
          m,
          [
            [0.345 + w * 0.4, w, d, 0.004, x],
            [0.602, w, d, 0.004, x],
            [0.665, w, d, 0.004, x - 0.074],
            [0.923, w, d, 0.004, x - 0.074],
            [0.986, w, d, 0.004, x],
            [1.252 - w * 0.4, w, d, 0.004, x],
          ],
          [0, 0, z],
          vertical,
        )
      }
    }
    for (const y of [0.459, 1.008, 1.149]) screw(b, [x, y, 0.066], Z, 0.0078)
    for (const h of [0.45, 1.017]) {
      g.box(ink, [x, h, -0.077], [0.072, 0.063, 0.157], 0.009)
    }
  }
  for (const y of [0.438, 0.706, 1.026, 1.177]) {
    const offset = y === 0.706 ? 0.076 : 0
    g.box(tin, [-0.378 - 0.5 * offset, y, 0.05], [0.237 - offset, 0.024, 0.022], 0.003)
    if (fine) {
      for (let k = 1; k < (offset ? 6 : 9); k++)
        g.box(gun, [-0.479 + k * 0.023, y, 0.061], [0.0019, 0.016, 0.0024])
      scuff(g, [-0.46, y - 0.005, 0.061], [-0.42, y + 0.002, 0.061], Z, 0.002, 183)
    }
  }
  const p = add(heater, [0, 0.595, 0.173])
  milled(g, diesel, p, 0.179, 0.141, 0.081, 0.018, 0.006, fine ? 4 : 1)
  legend(b, 'HT  11', add(p, [0, 0.032, 0.0405]), 0.019, ice, diesel)
  g.box(ink, add(p, [0, -0.024, 0.042]), [0.144, 0.032, 0.015], 0.004)
  for (let j = 0; j < 5; j++)
    g.box(
      j < 3 ? metal.optic(0xe39c5c) : gun,
      add(p, [-0.048 + j * 0.024, -0.024, 0.049]),
      [0.014, 0.017, 0.005],
      0.001,
    )
  // Insulated hot return snakes behind the guard into the rear exchanger.
  tube(
    tin,
    [
      [-0.376, 1.301, -0.202],
      [-0.376, 1.301, -0.367],
      [-0.066, 1.301, -0.367],
      [-0.066, 0.608, -0.367],
      [-0.066, 0.608, -0.169],
    ],
    0.017,
    0.058,
  )
  for (const y of [0.723, 1.06, 1.201]) union(b, [-0.066, y, -0.367], Y, 0.017)
  const braid = bezier(
    [-0.422, 0.204, 0.062],
    [-0.409, 0.498, 0.289],
    [-0.221, 0.475, 0.246],
    [-0.212, 0.273, 0.078],
    fine ? 39 : 12,
  )
  conduit(b, braid, 0.016, 0.016)
}

export function rime(b: Bench) {
  plinth(b)
  serviceDoor(b)
  drum(b)
  span(b)
  intake(b)
  bellows(b)
  tracing(b)
}

function span(b: Bench) {
  const { g, fine, tube, n } = b
  // The return line at the aft elbow feeds a rotating manifold.
  tube(
    bronze,
    [
      [-0.31, 1.285, -0.081],
      [-0.134, 1.285, -0.081],
      [-0.134, 1.285, 0.055],
      [0, 1.285, 0.055],
      [0, 1.176, 0.055],
    ],
    0.017,
    0.039,
  )
  union(b, [-0.191, 1.285, -0.081], X, 0.017)
  union(b, [0, 1.179, 0.055], Y, 0.017)
  g.turn(
    tin,
    [0, 1.15, 0.055],
    [
      [0, 0.013],
      [0, 0.016],
      [0.007, 0.017],
      [0.012, 0.021],
      [0.027, 0.021],
      [0.027, 0.014],
    ],
    n,
    vertical,
  )
  aerator(b, tin)
  const c: V = [-0.145, 1.243, 0.055]
  // Main bridge has a sloping underside and a split line along the casing.
  g.loft(
    diesel,
    [
      [-0.195, 0.064, 0.085, 0.022, 0.003, -0.055],
      [-0.154, 0.078, 0.121, 0.03, 0.008, -0.018],
      [-0.109, 0.078, 0.117, 0.025, 0.008, -0.004],
      [-0.018, 0.063, 0.092, 0.019, 0.022],
      [0.176, 0.056, 0.083, 0.019, 0.016],
      [0.206, 0.043, 0.066, 0.014, 0.022],
    ],
    c,
  )
  g.loft(
    ice,
    [
      [-0.139, 0.041, 0.125, 0.01, 0.054, -0.021],
      [-0.096, 0.044, 0.119, 0.011, 0.05, -0.003],
      [-0.018, 0.032, 0.096, 0.01, 0.061],
      [0.181, 0.031, 0.088, 0.009, 0.056],
      [0.216, 0.019, 0.067, 0.006, 0.057],
    ],
    c,
  )
  g.turn(
    ink,
    [0, 1.225, 0.055],
    [
      [-0.05, 0.017],
      [-0.05, 0.04],
      [-0.04, 0.055],
      [-0.022, 0.059],
      [-0.014, 0.056],
      [-0.014, 0.019],
    ],
    n,
    vertical,
  )
  for (const s of sides) {
    const x = -0.124 + s * 0.084
    g.box(ink, [x, 1.278, 0.16], [0.043, 0.112, 0.032], 0.004)
    g.box(gun, [x, 1.278, 0.176], [0.033, 0.104, 0.012], 0.0025)
    for (const t of sides) screw(b, [x, 1.278 + t * 0.035, 0.182], Z, 0.0064)
  }
  g.box(coal, [-0.139, 1.27, 0.15], [0.227, 0.075, 0.049], 0.006)
  g.box(metal.glass(0x153542), [-0.119, 1.267, 0.175], [0.117, 0.047, 0.007], 0.002)
  const heat = metal.optic(0xe7af78)
  if (fine) {
    letters(b, '39 C', [-0.136, 1.267, 0.1797], 0.022, heat)
    scuff(g, [-0.166, 1.245, 0.1785], [-0.123, 1.278, 0.1785], Z, 0.0014, 779, tin)
  }
  for (let k = 0; k < 3; k++)
    g.box(k === 2 ? ink : heat, [-0.079, 1.256 + 0.011 * k, 0.179], [0.016, 0.004, 0.002])
  g.band(ink, [-0.258, 1.275, 0.135], 0.004, 0.045, 0.037, 0, 0.003, n, front)
  g.band(amber, [-0.258, 1.275, 0.135], 0.04, 0.079, 0.031, 0, 0.004, n, front)
  g.band(ink, [-0.258, 1.275, 0.135], 0.074, 0.082, 0.023, 0, 0.002, n, front)
  g.box(bone, [-0.247, 1.286, 0.217], [0.006, 0.017, 0.0016], 0.0005)
  if (fine)
    for (let i = 0; i < 18; i++) {
      const a = (tau * i) / 18
      const p: V = [-0.258 + 0.031 * Math.sin(a), 1.275 + 0.031 * Math.cos(a), 0.182]
      g.pipe(tin, p, add(p, [0, 0, 0.024]), 0.0013, 6)
    }
  tube(
    oil,
    [
      [-0.113, 1.298, 0.068],
      [-0.113, 1.412, 0.068],
      [-0.253, 1.412, 0.068],
      [-0.253, 1.291, 0.068],
    ],
    0.009,
    0.032,
  )
  for (const x of [-0.113, -0.253]) union(b, [x, 1.354, 0.068], Y, 0.009)
  g.box(coal, [-0.181, 1.411, 0.069], [0.089, 0.029, 0.035], 0.008)
  if (fine)
    for (let j = 0; j < 11; j++)
      g.box(gun, [-0.218 + j * 0.0074, 1.423, 0.068], [0.0023, 0.009, 0.024], 0.0007)
}

function intake(b: Bench) {
  const { g, fine, n, tube } = b
  const right: Axes = [X, Y, Z]
  g.box(ink, [0.309, 0.436, 0.036], [0.058, 0.419, 0.261], 0.011)
  // Gland cover unclips from the outboard end. Fins run down to it.
  g.loft(
    diesel,
    [
      [0.218, 0.071, 0.148, 0.024, 0.365, -0.042],
      [0.249, 0.092, 0.174, 0.021, 0.369, -0.039],
      [0.298, 0.091, 0.177, 0.017, 0.368, -0.038],
      [0.727, 0.079, 0.158, 0.014, 0.369, -0.038],
      [0.773, 0.066, 0.144, 0.016, 0.366, -0.042],
    ],
    [0, 0, 0],
    vertical,
  )
  g.box(coal, [0.441, 0.479, 0.039], [0.043, 0.386, 0.251], 0.009)
  g.box(gun, [0.462, 0.48, 0.039], [0.032, 0.397, 0.203], 0.009)
  for (let j = 0; j < 9; j++) {
    const y = 0.312 + j * 0.042
    g.box(ink, [0.479, y, 0.042], [0.009, 0.026, 0.182], 0.002)
    g.loft(
      ice,
      [
        [-0.083, 0.021, 0.006, 0.002],
        [-0.069, 0.033, 0.007, 0.003],
        [0.064, 0.032, 0.007, 0.003],
        [0.086, 0.021, 0.006, 0.002],
      ],
      [0.49, y + 0.009, 0.038],
      [Z, unit([0.944, -0.331, 0]), unit([0.331, 0.944, 0])],
    )
  }
  // The two clamp strips support the return header above the grille.
  for (const s of sides) {
    const z = 0.038 + s * 0.126
    g.box(tin, [0.451, 0.48, z], [0.056, 0.393, 0.026], 0.005)
    for (const y of [0.32, 0.63]) screw(b, [0.479, y, z], X, 0.008)
    tube(
      gun,
      [
        [0.39, 0.691, z],
        [0.506, 0.691, z],
        [0.506, 0.822, z],
        [0.382, 0.822, z],
      ],
      0.014,
      0.031,
    )
    union(b, [0.506, 0.761, z], Y, 0.014)
    if (fine) weep(g, [0.479, 0.629, z], [0, -0.118, 0.002], X, 0.012, 44)
  }
  g.box(ink, [0.404, 0.806, 0.036], [0.162, 0.044, 0.329], 0.006)
  g.box(enamel, [0.399, 0.832, 0.039], [0.164, 0.039, 0.353], 0.011)
  g.box(iron, [0.394, 0.755, 0.036], [0.1, 0.083, 0.186], 0.008)
  soapTray(b, [0.401, 0.865, 0.101], gun)
  forge(
    g,
    milk,
    [0.398, 0.851, -0.041],
    vertical,
    [
      [0, 0.052, 0.039],
      [0.007, 0.054, 0.042],
      [0.088, 0.051, 0.036],
      [0.102, 0.036, 0.029],
      [0.112, 0.019, 0.016],
    ],
    fine ? 28 : 12,
  )
  g.band(coal, [0.398, 0.851, -0.041], 0.101, 0.137, 0.023, 0, 0.003, n, vertical)
  g.band(gun, [0.398, 0.851, -0.041], 0.134, 0.166, 0.012, 0, 0.001, n, vertical)
  g.box(ink, [0.374, 1.016, -0.041], [0.089, 0.017, 0.037], 0.007)
  g.box(diesel, [0.396, 0.908, -0.004], [0.068, 0.047, 0.006], 0.002)
  legend(b, 'GEL', [0.396, 0.908, -0.001], 0.012)
  g.box(coal, [0.373, 0.469, 0.22], [0.11, 0.262, 0.031], 0.007)
  g.box(tin, [0.373, 0.471, 0.237], [0.089, 0.241, 0.015], 0.004)
  // Flush-lock inspection plug and disconnect lever
  g.band(gun, [0.373, 0.522, 0.244], -0.009, 0.018, 0.039, 0, 0.003, n, front)
  g.band(ink, [0.373, 0.522, 0.244], 0.017, 0.029, 0.031, 0, 0.002, 6, front)
  g.band(iron, [0.373, 0.522, 0.244], 0.026, 0.033, 0.018, 0, 0.002, n, front)
  g.box(coal, [0.373, 0.522, 0.277], [0.026, 0.005, 0.002], 0.0006)
  g.box(ink, [0.373, 0.409, 0.244], [0.046, 0.092, 0.008], 0.004)
  g.beam(amber, [0.373, 0.449, 0.242], [0.373, 0.395, 0.281], 0.017, 0.031, 0.004)
  g.band(amber, [0.373, 0.399, 0.279], -0.026, 0.026, 0.012, 0, 0.003, n, right)
  // Service loop, clipped at the lower edge
  tube(
    gun,
    [
      [0.387, 0.246, 0.079],
      [0.387, 0.147, 0.079],
      [0.238, 0.147, 0.079],
    ],
    0.016,
    0.046,
  )
  union(b, [0.318, 0.147, 0.079], X, 0.016)
}

function bellows(b: Bench) {
  const { g, n, fine } = b
  const base: V = [-0.09, 0, 0.292]
  g.loft(
    gun,
    [
      [0, 0.095, 0.098, 0.018],
      [0.008, 0.099, 0.104, 0.018],
      [0.023, 0.097, 0.098, 0.015],
      [0.034, 0.084, 0.084, 0.012],
    ],
    base,
    vertical,
  )
  // Five folded sections under the pedal carry the tread load.
  const folds: [number, number][] = [[0.031, 0.042]]
  for (let j = 0; j < 5; j++) {
    folds.push([0.036 + j * 0.012, 0.057], [0.039 + j * 0.012, 0.057], [0.043 + j * 0.012, 0.043])
  }
  g.turn(coal, base, folds, n + 6, vertical)
  g.band(iron, base, 0.086, 0.107, 0.054, 0, 0.004, n, vertical)
  g.box(ink, add(base, [0, 0.114, 0]), [0.147, 0.028, 0.161], 0.007)
  g.box(amber, add(base, [0, 0.127, 0.004]), [0.124, 0.012, 0.145], 0.004)
  for (let i = -3; i <= 3; i++)
    g.box(coal, add(base, [0, 0.134, i * 0.017]), [0.101, 0.007, 0.009], 0.0024)
  for (const s of sides) {
    const x = -0.09 + s * 0.055
    g.beam(tin, [x, 0.109, 0.218], [x, 0.077, 0.158], 0.016, 0.022, 0.003)
    if (fine) {
      screw(b, [x, 0.034, 0.348], Y, 0.0067)
      scuff(g, [x - 0.002, 0.133, 0.26], [x + 0.001, 0.133, 0.317], Y, 0.0046, s * 13)
    }
  }
}

// Service side. Two close-spaced turns of heat trace protect the return
// during shutdown. Their straps hook under the windward plate.
function tracing(b: Bench) {
  const { g, fine, tube, n } = b
  const back: V = [0, 0, -1]
  const lead = metal.cord(0x403932)
  const grey = metal.cord(0x68685d)
  for (const s of sides) {
    const x = -0.066 + s * 0.023
    const high = 1.16 + 0.021 * s,
      low = 0.673 - 0.022 * s
    tube(
      s < 0 ? lead : grey,
      [
        [x - 0.24, high, -0.306],
        [x - 0.24, high, -0.36],
        [x, high, -0.36],
        [x, low, -0.36],
        [x - 0.236, low, -0.36],
        [x - 0.236, 0.618, -0.257],
      ],
      0.007,
      0.019,
    )
    const y = s < 0 ? 1.09 : 0.935
    g.box(coal, [x - 0.167, y, -0.317], [0.232, 0.058, 0.019], 0.004)
    g.box(tin, [x - 0.173, y, -0.328], [0.108, 0.037, 0.012], 0.003)
    screw(b, [x - 0.176, y, -0.334], back, 0.007)
  }
  for (let k = 0; k < 3; k++) {
    const y = 0.784 + 0.131 * k
    g.box(ink, [-0.17, y, -0.345], [0.287, 0.025, 0.051], 0.004)
    g.box(tin, [-0.066, y, -0.377], [0.085, 0.019, 0.019], 0.003)
    screw(b, [-0.199, y, -0.3705], back, 0.005)
    if (fine) {
      weep(g, [-0.416, y - 0.012, -0.323], [0.007, -0.106, 0], back, 0.0098, 571 + k * 98)
      weld(g, [-0.207, y - 0.012, -0.34], [-0.147, y - 0.012, -0.34], back, 0.0017, 415 + k)
    }
  }
  // Electrical gland and braided relief on the pump side.
  const c: V = [0.377, 0.399, -0.177]
  const gland: Axes = [[0, 0, -1], [-1, 0, 0], Y]
  g.band(ink, c, -0.038, 0.046, 0.057, 0, 0.004, n, gland)
  g.band(gun, c, 0.037, 0.072, 0.042, 0, 0.003, 8, gland)
  g.band(tin, c, 0.061, 0.095, 0.038, 0, 0.005, n, gland)
  const p = bezier(
    [0.377, 0.399, -0.255],
    [0.377, 0.399, -0.445],
    [0.229, 0.207, -0.42],
    [0.177, 0.199, -0.255],
    fine ? 41 : 11,
  )
  conduit(b, p, 0.019, 0.021, coal)
  g.band(ink, [0.177, 0.199, -0.285], -0.015, 0.029, 0.04, 0, 0.003, n, gland)
  if (!fine) return
  for (const t of [1.233, 1.261, 1.368]) {
    const r = t === 1.233 ? 0.143 : t === 1.261 ? 0.151 : 0.142
    g.band(tin, heater, t, t + 0.005, r + 0.0008, r - 0.006, 0.0012, 42, vertical)
  }
  for (const h of [0.368, 0.915, 1.137]) {
    const turn = Math.round(h * 100)
    for (let j = 0; j < 4; j++) {
      const y = h - 0.013 + j * 0.009
      const m = shade(diesel, 1.1 + 0.04 * j)
      scuff(g, [-0.504, y, 0.066], [-0.482, y + 0.004, 0.066], Z, 0.0021, turn + j, m)
    }
  }
  // Wear occurs on the two repeatedly opened retaining straps.
  for (const s of sides) {
    const x = -0.124 + s * 0.084
    scuff(g, [x - 0.009, 1.306, 0.182], [x + 0.004, 1.278, 0.182], Z, 0.0035, 604, ink)
    scuff(g, [x + 0.008, 1.235, 0.182], [x + 0.015, 1.266, 0.182], Z, 0.0021, 884, bone)
    g.box(ink, [x, 1.33, 0.156], [0.02, 0.01, 0.033], 0.002)
  }
  for (const s of sides) {
    const x = 0.133 + s * 0.094
    g.box(ink, [x, 0.399, -0.342], [0.015, 0.28, 0.013], 0.002)
    for (const y of [0.279, 0.448]) screw(b, [x, y, -0.3485], back, 0.006)
    scuff(g, [x, 0.275, -0.3485], [x + 0.003, 0.423, -0.3485], back, 0.0035, 83, tin)
  }
  // Stranded utility cord follows the outboard edge of the intake.
  tube(
    oil,
    [
      [0.392, 0.29, 0.221],
      [0.392, 0.29, 0.266],
      [0.441, 0.29, 0.266],
      [0.441, 0.679, 0.266],
      [0.382, 0.679, 0.266],
      [0.382, 0.679, 0.186],
    ],
    0.005,
    0.019,
  )
  for (const y of [0.351, 0.642]) {
    g.box(gun, [0.438, y, 0.236], [0.022, 0.022, 0.077], 0.002)
    screw(b, [0.438, y, 0.2745], Z, 0.005)
  }
  for (const z of [0.047, 0.094]) {
    const p: V = [0.478, 0.586, z]
    weep(g, p, [0, -0.102, -0.007], X, 0.01, 314)
  }
}
