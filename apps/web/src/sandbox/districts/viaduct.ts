import { X, Y, Z, type Shell } from '../vessel/geometry'
import {
  sides,
  steel,
  graphite,
  glass,
  white,
  insulated,
  loam,
  brass,
  lantern,
  truss,
  type Region,
} from './engineering'

// Longitudinal axis is local X. Each surveyed connection is a complete
// station, with bearings embedded in the parent walls, a box girder,
// service walkways and rails that disappear into the two receiving halls.
// The lower faces sweep out from the piers, leaving the court visible.
export function viaduct(g: Shell, region: Region) {
  const snow = region === 'ice',
    mineral = region === 'badlands'
  const cap = snow ? insulated : mineral ? loam : white
  const rim = mineral ? brass : steel
  const level = snow ? 15.1 : 16.68
  g.loft(
    graphite,
    [
      [-10, 5.12, 8.7, 0.26, 11.61],
      [-6.8, 3.3, 8.12, 0.39, 13.07],
      [-4.6, 1.66, 6.19, 0.61, level - 0.97],
      [4.6, 1.66, 6.19, 0.61, level - 0.97],
      [6.8, 3.3, 8.12, 0.39, 13.07],
      [10, 5.12, 8.7, 0.26, 11.61],
    ],
    [0, 0, 0],
    [X, Y, Z],
  )
  g.box(glass, [0, (level + 19.26) * 0.5, 0], [20, 19.26 - level, 16.32])
  g.box(rim, [0, level - 0.27, 0], [20, 0.69, 18.45])
  g.box(cap, [0, 19.46, 0], [20, 1.08, 19.91])
  for (const s of sides) {
    g.box(rim, [0, 19.86, s * 7.86], [20, 0.28, 1.36])
    g.box(lantern, [0, level - 0.16, s * 9.28], [19.89, 0.124, 0.112])
    g.box(cap, [0, level - 0.61, s * 8.81], [20, 0.34, 2.21])
    g.beam(rim, [s * 9.32, 3.26, 0], [s * 7, 12.26, 0], 1.07, 1.32)
    g.box(graphite, [s * 9.08, 5.83, 0], [1.73, 11.66, 12.11])
    if (mineral) truss(g, brass, [-8.87, level, s * 8.81], [8.87, level, s * 8.81], 2.44, 7, 0.19)
    else
      for (const t of sides) {
        g.beam(cap, [s * 9.39, 8.89, t * 8.63], [s * 4.62, level - 0.43, t * 8.6], 0.71, 0.82)
        g.box(cap, [s * 7.07, 17.08, t * 8.24], [0.91, 4.06, 2.07])
      }
  }
}
