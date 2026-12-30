import { ink, rib, zinc } from '../../urban/admiralty/works'
import { sweep } from '../../urban/terminal/profiles'
import { type Cradle, seat } from './fieldPlantFrame'

// The open slots drain to a collector below the pitched vanes. One
// continuous folded beam carries the outboard return duct and supports
// the service walkway between independently removable plenum banks.
export function rain(c: Cradle) {
  const { d, at, bar, plate, s } = c
  const { g, mid, fine, feature, spine, service, lip, hull, alum } = d
  const section = (v: number) => [
    at(3.95, 12.38, v), at(6.02, 12.38, v), at(6.75, 13.11, v),
    at(6.75, 14.17, v), at(6.21, 14.71, v), at(3.84, 14.71, v),
    at(3.17, 14.04, v), at(3.17, 13.16, v),
  ]
  sweep(g, [section(-62.48), section(62.48)],
    [ink, spine, feature, lip, alum, lip, feature, service], service)
  const divide = s < 0 ? 6.1 : -8.61
  for (const v of [-55.3, -28.1, divide, 31.4, 56.73]) {
    bar(spine, 5.13, 10.54, v, 2.12, 4.57, 2.476)
    if (mid) {
      plate(service, 5.16, seat - .116, 9.26, v - 2.34, v + 2.34, 3.34, .63)
      bar(rib, 5.154, 14.713, v, 1.49, .226, 1.12)
    }
  }
  for (const [a, b, n] of [[-61.42, divide - 3.43, s < 0 ? 8 : 6],
    [divide + 3.43, 61.42, s < 0 ? 6 : 8]]) {
    plate(ink, -1.1, seat - .08, 9.68, a, b, 10.11, 1.428, .24)
    const v = (a + b) / 2, length = b - a
    bar(service, -5.14, 11.12, v, 1.17, 3.12, length - 1.91)
    bar(rib, 2.81, 10.97, v, 1.12, 3.16, length - 1.72)
    for (const k of [a + 1.286, b - 1.286])
      bar(spine, -1.071, 10.87, k, 7.61, 2.61, 1.513)
    const pitch = (length - 4.36) / n
    for (let j = 0; j < n; j++) {
      const start = a + 2.24 + j * pitch
      const end = start + pitch * .669
      const blade = (u: number) => [
        at(u, 11.354, start), at(u, 12.21, start), at(u, 13.17, start + .96),
        at(u, 13.17, end), at(u, 12.324, end), at(u, 11.354, end - .97),
      ]
      sweep(g, [blade(-4.78), blade(2.52)], [spine, lip, feature, rib, service, ink], spine)
      if (mid) bar(lip, -1.13, 13.198, end - .264, 6.91, .12, .259)
      if (!fine) continue
      bar(ink, -5.724, 11.47, start + .63, .297, 1.865, 1.39)
      bar(zinc, -5.897, 11.6, start + .612, .114, .717, .716)
      bar(service, -.72, 13.213, start + 1.37, 4.51, .141, .273)
    }
    if (mid) {
      bar(hull, -5.24, 12.77, v, 1.418, .38, length - 2.62)
      bar(lip, -5.68, 9.888, v, .873, .457, length - 4.76)
      // Deep drain channel under the louvres, plumb to the inlet boxes.
      for (const u of [-3.21, .74])
        bar(lip, u, 9.796, v, .71, .484, length - 4.53)
    }
  }
  if (!mid) return
  plate(hull, -1.249, seat - .08, 9.36, divide - 2.774, divide + 2.774, 9.11, .97, .179)
  bar(ink, -1.41, 9.453, divide, 6.54, .319, 4.13)
  if (fine) for (let i = -4; i <= 4; i++)
    bar(zinc, -1.41, 9.64, divide + i * .409, 6.191, .17, .147)
}
