import { formedTube, metal } from '../../../port/metalwork'
import { X, Y, Z, add, mul, type V } from '../../../vessel/geometry'
import { shade, socketHead, strand, bezier } from '../../foundry/form.ts'
import { scuff, weep, weld } from '../../foundry/wear.ts'
import { front, sides, up, black, type Shop } from '../joinery.ts'
import { presswork, copper, tin, cornerBolts, rivet, numerals, rear } from '../bench.ts'

const ballast = metal.grit(0x544e44)
const zinc = metal.satin(0x665e52)
const graphite = metal.carbon(0x2b3031)
const flueSoot = metal.grit(0x372f28)
const cord = metal.cord(0x1b1917)
const label = metal.grit(0xa39268)

// A translucent tube has failed. The replacement ballast is riveted into the
// bridge from below so the roll roof can still slide over the carriage rail.
function wetWeather(s: Shop) {
  const { g, fine, m } = s
  g.loft(graphite, [
    [-3.092, 0.184, 0.17, 0.033, 2.813, 1.164],
    [-2.616, 0.104, 0.146, 0.029, 2.886, 1.149],
    [1.849, 0.133, 0.154, 0.022, 2.896, 1.129],
    [2.361, 0.158, 0.168, 0.017, 2.828, 1.143],
    [3.091, 0.201, 0.161, 0.029, 2.716, 1.158],
  ])
  for (const a of sides) {
    const z = a < 0 ? 0.515 : 0.06
    const c: V = [3.004 * a, 0, z]
    g.loft(
      ballast,
      [
        [0.089, 0.172, 0.532, 0.037],
        [0.401, 0.169, 0.447, 0.031],
        [0.727, 0.147, 0.321, 0.031],
        [2.111, 0.134, 0.145, 0.022],
        [2.459, 0.139, 0.327, 0.022, 0, -0.147],
        [2.673, 0.169, 0.584, 0.034, 0, -0.301],
      ],
      c,
      up,
    )
    const face = 3.172 * a
    g.loft(
      graphite,
      [
        [0.172, 0.033, 0.263, 0.026],
        [0.509, 0.031, 0.21, 0.018],
        [1.301, 0.029, 0.124, 0.026],
      ],
      [3.147 * a, 0, z - 0.017],
      up,
    )
    if (fine) {
      // Sacrificial corner cap and four oversized through-studs.
      g.box(zinc, [face, 0.419, z + 0.05], [0.032, 0.353, 0.268], 0.007)
      for (const k of sides)
        for (const d of sides)
          socketHead(g, [3.188 * a, 0.419 + d * 0.136, z + 0.05 + 0.094 * k], [a, 0, 0], 0.013)
      const n = mul(X, a)
      for (const y of [0.294, 0.534]) {
        scuff(g, [3.188 * a, y, z - 0.022], [3.188 * a, y + 0.017, z + 0.119], n, 0.013, 4)
      }
      const q = a < 0 ? -0.717 : -0.981
      for (let k = 0; k < 4; k++) {
        const u = q + 0.244 * (k - 2)
        weep(
          g,
          [3.12 * a, 2.709, u],
          [0, -0.363 - 0.094 * k, 0.008],
          n,
          0.037,
          3 + k,
          metal.grit(0x313739),
        )
      }
    }
  }
  const shield: V = [1.284, 2.873, 2.193]
  presswork(s, graphite, shield, front, 0.614, 0.297, 0.134, 0.033, 0.008, tin)
  presswork(
    s,
    metal.enamel(0x50524b),
    add(shield, [0, 0, 0.067]),
    front,
    0.559,
    0.236,
    0.045,
    0.018,
    0.005,
  )
  if (!fine) return
  for (let i = 0; i < 4; i++) {
    const x = 1.153 + 0.103 * i
    g.box(black, [x, 2.946, 2.278], [0.088, 0.047, 0.019], 0.004)
    g.box(tin, [x, 2.952, 2.288], [0.036, 0.009, 0.011], 0.003)
  }
  cornerBolts(s, [1.284, 2.873, 2.2825], front, 0.499, 0.186, 0.009)
  numerals(s, '146', [1.283, 2.843, 2.2825], 0.066, label)
  weep(g, [1.489, 2.938, 2.2825], [-0.007, -0.137, 0], Z, 0.02, 31)
  for (let i = 0; i < 3; i++) {
    const q: V = [1.024, 2.838 + 0.028 * i, 2.207]
    const end: V = [0.759, 2.724 + 0.023 * i, 2.232]
    strand(
      g,
      i === 0 ? cord : m.frame,
      bezier(q, [0.918, 2.551 - 0.017 * i, 2.273], [0.763, 2.584 - 0.037 * i, 2.177], end, 18),
      0.0085,
      7,
    )
  }
  for (const j of [0, 1, 2, 3]) {
    const z = 1.112 + 0.036 * j
    strand(
      g,
      j === 2 ? zinc : cord,
      bezier(
        [-2.987, 2.724, z],
        [-2.641, 2.251, z + 0.071],
        [-2.263, 2.629, z - 0.131],
        [-1.825, 2.831, z],
        21,
      ),
      0.013,
      8,
    )
  }
  for (const x of [-1.861, -0.128]) {
    weep(g, [x, 3.029, 2.262], [-0.007, -0.276, 0], Z, 0.021, 42, metal.grit(0x292321))
  }
  // Broken fluting covered with a scrap of stockroom siding.
  const patch: V = [-0.947, 0.562, 1.268]
  presswork(s, graphite, patch, front, 0.434, 0.389, 0.023, 0.017, 0.004, zinc)
  cornerBolts(s, add(patch, [0, 0, 0.0115]), front, 0.391, 0.348, 0.008)
  for (let i = 0; i < 4; i++)
    g.box(zinc, add(patch, [0, -0.092 + 0.064 * i, 0.011]), [0.296, 0.029, 0.012], 0.003)
  scuff(g, [-1.116, 0.694, 1.2795], [-0.854, 0.716, 1.2795], Z, 0.009, 17)
}

function coldWeather(s: Shop) {
  const { g, fine, m } = s
  // A bolt-on snow knife throws the sliding crust beyond the heat exchanger.
  g.loft(graphite, [
    [-2.414, 0.178, 0.117, 0.026, 3.104, 1.894],
    [-2.018, 0.124, 0.154, 0.023, 3.168, 1.991],
    [1.925, 0.144, 0.151, 0.031, 3.178, 1.991],
    [2.596, 0.176, 0.138, 0.022, 3.034, 1.948],
  ])
  g.box(tin, [0.134, 3.183, 2.126], [4.208, 0.072, 0.086], 0.009)
  for (const a of sides) {
    const x = 2.99 * a
    g.loft(
      ballast,
      [
        [0.088, 0.182, 0.332, 0.034],
        [0.517, 0.178, 0.329, 0.029],
        [1.111, 0.151, 0.202, 0.031],
      ],
      [x, 0, 1.906],
      up,
    )
    presswork(s, black, [x, 0.416, 2.22], front, 0.261, 0.442, 0.084, 0.036, 0.007, tin)
    if (fine) {
      cornerBolts(s, [x, 0.416, 2.262], front, 0.214, 0.369, 0.012)
      weep(g, [x + 0.107, 0.599, 2.262], [0.005, -0.291, 0], Z, 0.019, 8)
      for (let i = 0; i < 4; i++)
        g.box(i % 2 ? label : zinc, [x, 0.308 + 0.074 * i, 2.261], [0.129, 0.026, 0.009], 0.004)
      const n = mul(X, a)
      for (let j = 0; j < 4; j++) {
        const z = (a < 0 ? -0.118 : -0.488) + (j - 1.5) * (a < 0 ? 4.154 : 3.414) * 0.237
        weep(
          g,
          [3.1835 * a, 2.184, z - 0.144],
          [0, -0.354, 0.049],
          n,
          0.036,
          31 + j,
          metal.grit(0x46433a),
        )
      }
    }
  }
  if (!fine) return
  // Copper transfer loop bypasses a failed channel in the inside return.
  formedTube(
    g,
    copper,
    [
      [1.77, 3.104, 2.069],
      [1.77, 3.104, 2.262],
      [2.46, 3.104, 2.262],
      [2.46, 2.578, 2.262],
      [2.822, 2.578, 2.262],
      [2.822, 2.578, 1.966],
    ],
    0.016,
    0.068,
    11,
  )
  for (const h of [2.673, 2.72, 2.968]) {
    g.band(m.frame, [2.46, h, 2.262], -0.021, 0.016, 0.024, 0.013, 0.004, 12, up)
  }
  for (let j = 0; j < 7; j++) {
    const x = -1.736 + j * 0.327
    scuff(g, [x, 3.181, 2.169], [x + 0.091 + 0.068 * Math.sin(j), 3.188, 2.169], Z, 0.012, j)
  }
}

function dryWeather(s: Shop) {
  const { g, fine, m } = s
  // Ballast boxes and real tiebacks support the asymmetric tent. A steel
  // skirt protects the water line below the west screen from blowing grit.
  for (const a of sides) {
    const c: V = [a * 2.991, 0, 1.831]
    g.loft(
      ballast,
      [
        [0.063, 0.182, 0.446, 0.059],
        [0.264, 0.18, 0.419, 0.044],
        [0.671, 0.171, 0.231, 0.036, 0, -0.11],
        [0.809, 0.132, 0.129, 0.024, 0, -0.276],
      ],
      c,
      up,
    )
    g.beam(m.frame, add(c, [0, 0.34, -0.341]), add(c, [0, 1.142, 0.327]), 0.089, 0.086, 0.014)
    if (fine) {
      for (const d of sides) {
        g.box(tin, add(c, [0, 0.209, d * 0.315]), [0.372, 0.102, 0.056], 0.007)
        socketHead(g, add(c, [0.186 * a, 0.209, d * 0.315]), mul(X, a), 0.019)
      }
      for (let j = 0; j < 5; j++) {
        const h = 0.193 + 0.076 * j
        g.beam(
          j % 3 ? zinc : cord,
          add(c, [0.171 * a, h, -0.211]),
          add(c, [0.157 * a, h + 0.036, 0.159]),
          0.029,
          0.031,
          0.004,
        )
      }
    }
  }
  g.loft(
    graphite,
    [
      [-2.232, 0.248, 0.096, 0.025, 0.387, 0],
      [-1.964, 0.406, 0.088, 0.018, 0.547, 0],
      [-0.153, 0.323, 0.064, 0.019, 0.461, 0],
      [0.352, 0.224, 0.041, 0.017, 0.344, 0],
    ],
    [-3.058, 0, 0],
    [[0, 0, 1], Y, [-1, 0, 0]],
  )
  if (!fine) return
  const plate: V = [-3.14, 0.544, -0.981]
  presswork(
    s,
    metal.grit(0x6d6252),
    plate,
    [[-1, 0, 0], Y, [0, 0, -1]],
    0.408,
    1.805,
    0.045,
    0.021,
    0.006,
  )
  cornerBolts(s, add(plate, [-0.0225, 0, 0]), [[-1, 0, 0], Y, [0, 0, -1]], 0.349, 1.737, 0.013)
  for (let i = 0; i < 7; i++) {
    const z = -1.67 + 0.21 * i
    scuff(g, [-3.1625, 0.581, z], [-3.1625, 0.548, z + 0.207], [-1, 0, 0], 0.021, 3 * i, flueSoot)
  }
}

export function retention(s: Shop) {
  const { g, fine, theme } = s
  if (theme === 'alpine') wetWeather(s)
  else if (theme === 'ice') coldWeather(s)
  else dryWeather(s)
  if (!fine) return
  // Rear inventory plates and hot-work traces keep the service side legible.
  const c: V = [-0.583, 0.861, -2.336]
  presswork(s, zinc, c, rear, 0.308, 0.157, 0.024, 0.01, 0.003)
  numerals(s, '1298', [-0.583, 0.873, -2.348], 0.063, black, rear)
  for (const a of sides) rivet(s, add(c, [0.126 * a, 0, -0.012]), rear, 0.009)
  weld(g, [-0.708, 0.938, -2.333], [-0.465, 0.938, -2.333], [0, 0, -1], 0.006, 5)
  for (let i = 0; i < 8; i++) {
    const x = -1.17 + i * 0.308
    scuff(
      g,
      [x, 1.073, 1.302],
      [x + 0.077 + 0.059 * Math.cos(4.56 * i), 1.073, 1.305],
      Y,
      0.006,
      19 + i,
      shade(zinc, 0.847),
    )
  }
}
