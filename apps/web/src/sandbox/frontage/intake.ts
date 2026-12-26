import { type Works, tile } from '../port/kit'
import { captive, metal, milled } from '../port/metalwork'
import { legend, label } from '../port/legends'
import { facade } from '../port/fabrication'
import { sides, stock } from './stock'

// A service cassette sits on the retaining wall, tucked under the bearing
// ledge. Four removable filter packs flank a single differential regulator.
// All openings are behind the apron wall's leading edge.
export function intake(g: Works, fine: boolean) {
  const air = g.g
  const y = 0.547
  g.box(stock.ebonite, [0, y, 0.051], [9.972, 1.012, 0.137])
  if (!fine) {
    g.box(stock.alloy, [0, 1.043, 0.173], [10.112, 0.144, 0.414])
    g.box(stock.alloy, [0, 0.054, 0.169], [10.112, 0.108, 0.385])
    for (const s of sides) {
      facade(g, tile.vent, [s * 2.727, y, 0.237], 4.422, 0.867, 'z', 1, stock.satin)
    }
    g.box(stock.satin, [0, y, 0.241], [0.916, 0.89, 0.194])
    g.lamp([0, 0.849, 0.532], 0xffcf92, 1.64, -0.872)
    return
  }
  g.relief = { width: 10.21, height: 1.247, top: 0.612, bottom: -0.038 }
  const finish = metal.enamel(stock.alloy)
  milled(air, finish, [0, 1.043, 0.173], 10.112, 0.144, 0.414, 0.034, 0.012)
  milled(air, metal.satin(), [0, 0.054, 0.169], 10.112, 0.108, 0.385, 0.042, 0.012)
  // Each pack is independent. The outer rails stand proud of the
  // pitched louvres, which expose real gaps into the dark filter bed.
  for (const s of sides) {
    for (let pack = 0; pack < 2; pack++) {
      const x = s * (1.596 + 2.241 * pack)
      for (let j = 0; j < 8; j++) {
        const h = 0.153 + j * 0.109
        const rim = metal.satin(0x808585)
        air.beam(finish, [x - 1.066, h, 0.31], [x + 1.066, h, 0.31], 0.026, 0.048, 0.006)
        for (const k of [0, 1]) {
          const a = x + (k - 1) * 1.068,
            b = x + k * 1.068
          air.face(
            [
              [a, h, 0.318],
              [b, h, 0.318],
              [b, h + 0.074, 0.156],
              [a, h + 0.074, 0.156],
            ],
            rim,
            [0, 1, 1],
          )
        }
      }
      const x2 = x + s * 1.111
      milled(air, finish, [x2, y, 0.219], 0.139, 0.936, 0.281, 0.033, 0.013)
      for (const h of [0.198, 0.883]) captive(air, [x2, h, 0.358], 0.074)
      g.box(stock.deep, [x, 0.55, 0.22], [0.056, 0.887, 0.123])
    }
    milled(air, finish, [s * 0.491, y, 0.219], 0.134, 0.936, 0.281, 0.034, 0.012)
    for (const h of [0.198, 0.883]) captive(air, [s * 0.491, h, 0.358], 0.074)
  }
  milled(air, metal.ceramic(0x949993), [0, 0.539, 0.236], 0.861, 0.866, 0.261, 0.072, 0.021)
  milled(air, metal.carbon(), [0, 0.588, 0.377], 0.692, 0.354, 0.042, 0.038, 0.009)
  legend(air, label.regulator, [0, 0.601, 0.401], 0.631, 0.162, 0.412)
  legend(air, label.isolation, [0, 0.257, 0.37], 0.576, 0.143, 0.131)
  for (const x of [-0.34, 0.34]) for (const h of [0.171, 0.883]) captive(air, [x, h, 0.367], 0.043)
  g.box(stock.ebonite, [0, 0.948, 0.419], [0.931, 0.117, 0.218], 0.021)
  air.face(
    [
      [-0.38, 0.914, 0.534],
      [0.38, 0.914, 0.534],
      [0.38, 0.876, 0.481],
      [-0.38, 0.876, 0.481],
    ],
    metal.optic(0xe7bf8c),
    [0, -1, 1],
  )
}
