import { type Coating, type Shell } from '../../vessel/geometry'
import { sides, up, type Region } from '../engineering'
import { amber, chrome, fleet, intake, rim, seal, serial, steel, voltage, web } from './stock'

// Replaceable 3.4 x 2.48 m air-side cassettes. Pier shoes, saddles,
// landing points and the crane head all reference one lock spacing.
export const boxHeight = 2.38
export const head = 0.723
export function cassette(g: Shell, region: Region, detail: boolean, pitched = false) {
  const { paint, trim } = fleet[region]
  const face: Coating = [
    region === 'badlands' ? 0x70635b : region === 'ice' ? 0xacb9b9 : 0x7e8b88,
    0.508,
    57,
  ]
  if (!detail) {
    g.loft(
      face,
      [
        [0, 1.607, 1.212, 0.108],
        [boxHeight, 1.703, 1.227, 0.108],
      ],
      [0, 0, 0],
      up,
    )
    if (pitched) {
      for (const t of sides) {
        for (const y of [0.118, boxHeight - 0.118]) {
          g.box(steel, [0, y, 1.202 * t], [3.316, 0.174, 0.083])
          g.box(web, [1.671 * t, y, 0], [0.093, 0.172, 2.311])
        }
        for (const s of sides)
          g.box(trim, [1.596 * t, boxHeight * 0.5, 1.177 * s], [0.181, boxHeight - 0.107, 0.164])
        g.box(web, [0, 1.574, 1.226 * t], [0.892, 0.459, 0.051])
        g.mark(0, [0, 1.574, 1.255 * t], [0.806 * t, 0, 0], [0, 0.398, 0], serial)
        g.box(trim, [-1.66, 1.181, 0.524 * t], [0.117, 1.884, 0.977])
        for (const k of [0.294, 0.771]) g.box(steel, [-1.738, 1.179, t * k], [0.046, 2.03, 0.048])
      }
    }
    return
  }
  // The corrugations stop inside the edge extrusions. Only the door end
  // gets rods; the far end receives either a grille or a pressure unit.
  g.loft(
    face,
    [
      [0.083, 1.591, 1.174, 0.104],
      [0.243, 1.616, 1.204, 0.082],
      [boxHeight - 0.069, 1.616, 1.204, 0.082],
    ],
    [0, 0, 0],
    up,
  )
  for (const t of sides) {
    for (const y of [0.126, boxHeight - 0.117]) {
      g.box(steel, [0, y, t * 1.173], [3.25, 0.159, 0.141], 0.013)
      g.box(web, [1.612 * t, y, 0], [0.146, 0.168, 2.298], 0.012)
    }
    for (const s of sides) {
      const x = t * 1.581,
        z = s * 1.134
      g.box(trim, [x, boxHeight * 0.5, z], [0.164, boxHeight - 0.109, 0.194], 0.017)
      for (const y of [0.104, boxHeight - 0.104]) {
        g.box(web, [1.49 * t, y, s * 1.064], [0.419, 0.208, 0.373], 0.019)
        g.box(seal, [1.691 * t, y, s * 1.069], [0.029, 0.066, 0.167], 0.012)
        g.box(amber, [1.589 * t, y, s * 1.257], [0.109, 0.051, 0.021])
      }
      g.box(paint, [x, 0.604, 1.233 * s], [0.143, 0.681, 0.022])
    }
    g.box(web, [0, 1.574, t * 1.218], [0.876, 0.442, 0.051], 0.017)
    g.mark(0, [0, 1.574, t * 1.248], [0.806 * t, 0, 0], [0, 0.398, 0], serial)
    g.box(seal, [-1.626, 1.181, 0.524 * t], [0.093, 1.953, 1.031])
    g.box(trim, [-1.649, 1.181, 0.524 * t], [0.071, 1.883, 0.973], 0.024)
    for (const y of [0.361, 1.012, 2.02])
      g.box(steel, [-1.689, y, 0.947 * t], [0.094, 0.123, 0.297], 0.014)
    for (const k of [0.294, 0.771]) {
      g.band(chrome, [-1.716, 0, t * k], 0.149, 2.211, 0.028, 0, 0, 8, up)
      for (const y of [0.188, 0.629, 1.826, 2.161])
        g.band(web, [-1.717, 0, t * k], y - 0.049, y + 0.049, 0.047, 0, 0, 8, up)
    }
    g.box(web, [-1.74, 0.887, t * 0.473], [0.101, 0.194, 0.491], 0.022)
    g.box(rim, [-1.807, 0.878, t * 0.526], [0.058, 0.054, 0.487], 0.014)
  }
  g.box(steel, [1.613, 1.166, 0], [0.126, 1.957, 1.908], 0.031)
  if (region === 'ice') {
    g.box(web, [1.658, 1.139, -0.159], [0.127, 1.778, 1.084], 0.046)
    g.box(intake, [1.716, 1.343, -0.159], [0.054, 1.033, 0.891])
    g.mark(0, [1.726, 0.647, -0.159], [0, 0, -0.523], [0, 0.261, 0], voltage)
  } else {
    for (let i = -3; i <= 3; i++) g.box(web, [1.691, 1.139, i * 0.237], [0.092, 1.697, 0.097], 0.016)
  }
}
