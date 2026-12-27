import { ink, rib, bronze, zinc } from '../../urban/admiralty/works'
import { type Cradle, seat } from './fieldPlantFrame'

// A narrow hot service trench prevents a drift from covering both halves
// of a bank. Leave the coil headers visible between the insulated caps.
// Access is on the pad side under the overhanging lip of the inner cap.
export function coils(c: Cradle) {
  const { d, at, bar, plate, s } = c
  const { t, mid, fine, service, spine, lip, hull, alum, dim, light } = d
  const joint = 3.7 * s
  for (const [a, b, top] of [
    [-61.2, -24.82 + joint, s < 0 ? 14.25 : 13.87],
    [-19.44 + joint, 17.49 + joint, 14.86],
    [23.26 + joint, 61.16, s < 0 ? 13.94 : 14.15],
  ]) {
    const length = b - a, v = (a + b) / 2
    plate(spine, 0, seat - .084, 9.69, a, b, 11.27, 1.83, .31, hull)
    plate(service, .11, 9.54, 12.39, a + .86, b - .86, 9.04, 1.32, 0, lip)
    plate(ink, 0, 12.27, 12.64, a + 1.21, b - 1.21, 5.01, 1.14)
    const h = top - .72
    for (const side of [-1, 1]) {
      // These two continuous caps form the snow tables. Their exposed
      // shoulders have a broad 45 degree nose for the restraint shoes.
      plate(side < 0 ? alum : hull, side * 3.83, 12.09, top, a + .57, b - .57,
        4.71, 1.37, .477, lip)
      if (mid) {
        const u = side * .688
        t.pipe(bronze, at(u, 12.969, a + 1.7), at(u, 12.969, b - 1.7), .39, fine ? 14 : 8)
        if (fine) {
          for (const q of [a + 4.82, b - 4.64])
            t.pipe(zinc, at(u, 12.969, q - .337), at(u, 12.969, q + .337), .51, 12)
          bar(lip, side * 6.182, h, v, .188, .42, length - 5.93)
        }
      }
    }
    bar(ink, -5.27, 10.925, v, 1.914, 1.68, length - 6.27)
    bar(light, -6.263, 11.247, v, .222, .343, length - 7.26)
    if (!mid) continue
    for (const q of [a + 2.41, b - 2.41]) {
      bar(lip, 0, 13.19, q, 2.926, 1.39, 2.04)
      bar(service, 0, 13.87, q, 2.54, .281, 1.741)
      bar(ink, -5.067, 10.954, q, 2.29, 2.57, 1.36)
    }
    bar(lip, -5.458, 11.961, v, 2.12, .428, length - 6.917)
    bar(zinc, -5.322, 10.043, v, 2.074, .329, length - 6.441)
    const rows = Math.max(3, Math.round((length - 8.32) / 6.78))
    for (let k = 0; k < rows; k++) {
      const q = a + 4.16 + ((length - 8.32) * (k + .5)) / rows
      bar(rib, -6.403, 10.984, q, .385, 1.82, .48)
      if (fine) {
        bar(lip, -6.554, 11.106, q, .334, 1.042, .246)
        bar(dim, -6.722, 10.837, q, .142, .227, .168)
        bar(spine, 0, 13.351, q, 2.371, .38, .462)
      }
    }
  }
}
