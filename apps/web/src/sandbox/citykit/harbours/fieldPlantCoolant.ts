import { ink, rib, zinc } from '../../urban/admiralty/works'
import { metal } from '../../port/metalwork'
import { type Cradle, seat } from './fieldPlantFrame'

const ceramic = metal.ceramic(0xa89d89)
const returnLine = metal.enamel(0x48595b)
const steel = metal.satin(0x736b61)

// A chilled supply, the primary return and a smaller bleed line terminate
// inside unequal filter heads. The smaller head faces the opposite end on
// the other side of the yard, matching the return path around the stands.
export function coolant(c: Cradle) {
  const { d, at, bar, plate, s } = c
  const { t, service, spine, lip, hull, mid, fine, dim, feature } = d
  const a = s < 0 ? -38.88 : -47.54, b = s < 0 ? 47.54 : 38.88
  for (const [l, r] of [[-62.71, a], [b, 62.71]]) {
    const deep = r - l > 19
    const v = (l + r) / 2, high = deep ? 14.83 : 13.62
    plate(spine, 0, seat - .082, 9.576, l, r, 13.38, 2.24, .31, lip)
    plate(hull, 0, 9.367, high - .66, l + .37, r - .37, 12.39, 2.07, .562, service)
    plate(rib, 0, high - .83, high - .34, l + 1.49, r - 1.49, 9.77, 1.18, 0, steel)
    const count = deep ? 5 : 3
    const pitch = (r - l - 4.85) / count
    for (let i = 0; i < count; i++) {
      const z = l + 2.425 + pitch * (i + .5)
      bar(deep ? ceramic : steel, 0, high - .25, z, 8.97, .5, pitch * .57)
      if (fine) {
        bar(lip, 0, high - .036, z + .22, 7.617, .175, .327)
        bar(rib, -6.211, 11.18, z, .267, 2.363, pitch * .58)
      }
    }
    if (mid) {
      bar(feature, -6.156, 10.17, v, .42, .54, r - l - 5.47)
      for (const side of [-1, 1]) {
        const u = side * 5.18
        bar(lip, u, high - .593, v, .584, .784, r - l - 4.51)
        if (fine) bar(zinc, u, high - .23, v, .271, .211, r - l - 6.33)
      }
    }
  }

  // Leave 126 mm of lateral clearance even at the two widest collars.
  const lines = [
    [-3.71, 10.824, 1.271, ceramic],
    [-.18, 11.036, 1.501, returnLine],
    [3.32, 10.592, 1.124, steel],
  ] as const
  for (const [u, y, radius, coat] of lines) {
    t.pipe(coat, at(u, y, a - 2.21), at(u, y, b + 2.21), radius, fine ? 20 : mid ? 12 : 8)
    if (!mid) continue
    for (const v of [a + 2.33, (a + b) / 2, b - 2.33]) {
      t.pipe(lip, at(u, y, v - .74), at(u, y, v + .74), radius + .218, fine ? 16 : 10)
      if (fine) for (const q of [v - .49, v + .49])
        t.pipe(service, at(u, y, q - .095), at(u, y, q + .095), radius + .316, 16)
    }
  }
  // Through-bolted saddles frame each run. Keep the centre coupling
  // free for replacement without lifting either adjacent support.
  for (const k of [.131, .367, .633, .869]) {
    const v = a + k * (b - a)
    bar(spine, 0, 9.041, v, 13.016, 1.414, 2.122)
    for (const side of [-1, 1])
      bar(service, side * 5.807, 11.257, v, .927, 3.883, 1.644)
    bar(steel, 0, 13.192, v, 12.878, .742, 1.437)
    if (mid) {
      bar(hull, 0, 13.607, v, 8.618, .219, 1.059)
      bar(ink, -6.276, 11.628, v, .531, 1.984, 1.266)
      bar(dim, -6.538, 11.745, v, .152, .31, .867)
    }
    if (!fine) continue
    for (const side of [-1, 1]) {
      const p = side * 5.806
      for (const q of [v - .371, v + .371])
        t.pipe(zinc, at(p, 13.448, q), at(p, 13.829, q), .212, 8)
      bar(lip, p, 10.286, v + .821, .679, 1.721, .225)
    }
  }
}
