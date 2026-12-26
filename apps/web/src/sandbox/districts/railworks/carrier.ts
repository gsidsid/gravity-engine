import type { Shell } from '../../vessel/geometry'
import { sides, up, type Region } from '../engineering'
import { wheel, journal } from './rollers'
import {
  across,
  amber,
  brass,
  caution,
  chrome,
  fleet,
  intake,
  lamp,
  rim,
  rubber,
  seal,
  serial,
  steel,
  voltage,
  web,
  stop,
} from './stock'

// A single standard 1.15 m, dual-ended drive unit. Its deck interlocks
// with sealed freight trays at the airlocks. Cornering radar, status
// repeaters and tow saddles face both ways along a straight transfer beam.
export function carrier(g: Shell, region: Region, detail: boolean) {
  const { paint, trim } = fleet[region]
  if (!detail) {
    g.loft(web, [
      [-2.593, 0.099, 0.372, 0.041, 0.315],
      [-2.215, 0.229, 0.519, 0.068, 0.309],
      [2.215, 0.229, 0.519, 0.068, 0.309],
      [2.593, 0.099, 0.372, 0.041, 0.315],
    ])
    g.loft(trim, [
      [-2.574, 0.063, 0.371, 0.041, 0.417],
      [-2.214, 0.168, 0.543, 0.068, 0.498],
      [-1.928, 0.213, 0.53, 0.068, 0.531],
      [1.928, 0.213, 0.53, 0.068, 0.531],
      [2.214, 0.168, 0.543, 0.068, 0.498],
      [2.574, 0.063, 0.371, 0.041, 0.417],
    ])
    g.loft(paint, [
      [-1.842, 0.291, 0.331, 0.047, 0.997],
      [-1.721, 0.471, 0.478, 0.068, 1.137],
      [1.721, 0.471, 0.478, 0.068, 1.137],
      [1.842, 0.291, 0.331, 0.047, 0.997],
    ])
    return
  }

  // The yoke has an open underside for four rail wheels. A shoulder on
  // each axle carries the side frame above the crowned running surface.
  g.loft(
    web,
    [
      [-2.602, 0.082, 0.367, 0.038],
      [-2.151, 0.101, 0.472, 0.053],
      [-1.943, 0.102, 0.491, 0.067],
      [1.943, 0.102, 0.491, 0.067],
      [2.151, 0.101, 0.472, 0.053],
      [2.602, 0.082, 0.367, 0.038],
    ],
    [0, 0.528, 0],
  )
  for (const s of sides) {
    const drive = 1.603 * s
    for (const t of sides) {
      const x = drive + t * 0.339
      wheel(g, x)
      for (const k of sides) journal(g, x, 0.382 * k)
    }
    for (const t of sides) {
      const z = t * 0.296
      g.loft(
        web,
        [
          [-0.621, 0.091, 0.064, 0.025, 0.329],
          [-0.457, 0.201, 0.078, 0.032, 0.277],
          [0.457, 0.201, 0.078, 0.032, 0.277],
          [0.621, 0.091, 0.064, 0.025, 0.329],
        ],
        [drive, 0, z],
      )
      g.loft(
        steel,
        [
          [-0.316, 0.07, 0.039, 0.029, 0.338],
          [0, 0.147, 0.049, 0.027, 0.281],
          [0.316, 0.07, 0.039, 0.029, 0.338],
        ],
        [drive, 0, t * 0.397],
      )
      g.band(chrome, [drive, 0.279, t * 0.437], -0.022, 0.022, 0.09, 0, 0.009, 14, across)
      g.band(web, [drive, 0.279, t * 0.457], -0.024, 0.024, 0.057, 0, 0.008, 14, across)
      g.box(trim, [drive, 0.439, t * 0.479], [1.285, 0.097, 0.131], 0.017)
      g.box(caution, [drive, 0.46, t * 0.55], [0.761, 0.064, 0.021])
    }
    // Buffers with recessed rubber contact, amber edge light and two
    // sensor eyes. Asymmetric service side has a fused disconnect.
    g.box(seal, [2.47 * s, 0.35, 0], [0.203, 0.149, 0.624], 0.029)
    g.box(rubber, [2.567 * s, 0.351, 0], [0.146, 0.097, 0.512], 0.022)
    g.box(caution, [2.584 * s, 0.505, 0], [0.093, 0.151, 0.707], 0.021)
    g.loft(
      steel,
      [
        [-0.247, 0.106, 0.296, 0.043],
        [-0.107, 0.249, 0.373, 0.061, 0.115],
        [0.142, 0.249, 0.373, 0.061, 0.115],
        [0.247, 0.182, 0.297, 0.052, 0.051],
      ],
      [s * 2.17, 0.762, 0],
    )
    g.box(seal, [s * 2.17, 0.978, 0], [0.553, 0.128, 0.781], 0.033)
    g.box(trim, [s * 2.17, 1.062, 0], [0.537, 0.063, 0.744], 0.022)
    g.box(web, [s * 2.17, 1.13, 0], [0.311, 0.117, 0.418], 0.027)
    g.band(seal, [s * 2.17, 0, 0], 1.157, 1.248, 0.12, 0, 0.011, 14, up)
    g.band(stop, [s * 2.17, 0, 0], 1.235, 1.317, 0.088, 0, 0.016, 14, up)
    for (const t of sides) {
      g.band(steel, [s * 2.398, 0.971, t * 0.216], -0.074, 0.074, 0.068, 0, 0.012, 12)
      g.band(lamp, [s * 2.455, 0.971, t * 0.216], -0.024, 0.024, 0.044, 0, 0.012, 12)
      g.box(amber, [s * 2.413, 0.742, t * 0.32], [0.13, 0.067, 0.092], 0.012)
      g.box(rim, [s * 2.171, 0.738, t * 0.388], [0.332, 0.089, 0.068], 0.012)
    }
  }
  g.box(seal, [0, 0.332, 0], [1.696, 0.294, 0.482], 0.051)
  g.box(steel, [0, 0.688, 0], [3.906, 0.151, 1.081], 0.029)
  g.box(web, [0, 0.769, 0], [3.778, 0.071, 1.049], 0.012)
  for (const s of sides) {
    g.loft(
      trim,
      [
        [-0.937, 0.067, 0.047, 0.016, 0.456],
        [-0.744, 0.161, 0.059, 0.018, 0.338],
        [0.744, 0.161, 0.059, 0.018, 0.338],
        [0.937, 0.067, 0.047, 0.016, 0.456],
      ],
      [0, 0, 0.444 * s],
    )
    g.box(intake, [-0.429, 0.36, 0.505 * s], [0.467, 0.189, 0.041])
    g.box(web, [0.306, 0.358, 0.507 * s], [0.651, 0.187, 0.036], 0.007)
    g.mark(0, [0.306, 0.358, 0.526 * s], [s * 0.377, 0, 0], [0, 0.17, 0], voltage)
    g.pipe(brass, [-0.889, 0.545, 0.511 * s], [0.924, 0.545, 0.511 * s], 0.022, 8)
    for (const x of [-0.832, -0.223, 0.833])
      g.band(rim, [x, 0.545, 0.51 * s], -0.029, 0.029, 0.037, 0, 0, 8)
  }
  // Airside cassettes have reinforced corner locks. Polar stores use
  // two insulated short trays that can pass through a pressure lock.
  const n = region === 'ice' ? 2 : 1
  const width = 3.572 / n
  for (let i = 0; i < n; i++) {
    const x = width * (i + 0.5 - 0.5 * n),
      h = width * 0.5 - 0.036
    g.loft(
      paint,
      [
        [-h, 0.304, 0.396, 0.059],
        [-h + 0.143, 0.382, 0.471, 0.082],
        [h - 0.143, 0.382, 0.471, 0.082],
        [h, 0.304, 0.396, 0.059],
      ],
      [x, 1.151, 0],
    )
    g.loft(
      web,
      [
        [-h + 0.018, 0.052, 0.397, 0.028],
        [-h + 0.142, 0.081, 0.482, 0.037],
        [h - 0.142, 0.081, 0.482, 0.037],
        [h - 0.018, 0.052, 0.397, 0.028],
      ],
      [x, 1.503, 0],
    )
    g.box(trim, [x, 1.579, 0], [h * 2 - 0.281, 0.082, 0.726], 0.029)
    for (const s of sides) {
      g.box(steel, [x, 0.874, 0.473 * s], [h * 2 - 0.264, 0.074, 0.034])
      g.box(web, [x, 1.184, 0.471 * s], [0.702, 0.349, 0.042], 0.014)
      g.mark(0, [x, 1.184, 0.494 * s], [s * 0.676, 0, 0], [0, 0.319, 0], serial)
      for (const t of sides) {
        const p = x + t * (h - 0.19)
        g.box(web, [p, 1.148, s * 0.475], [0.09, 0.714, 0.049], 0.009)
        g.box(rim, [p, 0.94, s * 0.508], [0.051, 0.206, 0.033], 0.007)
        g.box(chrome, [p, 0.992, s * 0.531], [0.065, 0.074, 0.028], 0.006)
        if (s === 1) g.box(steel, [p, 1.589, 0], [0.096, 0.088, 0.771], 0.013)
      }
    }
  }
}
