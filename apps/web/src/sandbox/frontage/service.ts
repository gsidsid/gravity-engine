import { metal, captive, milled } from '../port/metalwork'
import { legend, label } from '../port/legends'
import { type Works, coat, tile } from '../port/kit'
import { course, facade } from '../port/fabrication'
import { type V, along } from '../vessel/geometry'
import { stock, clad, finish, sides } from './stock'

// The removable side armor encloses the oil circuit feeding the lighting
// trough. Supply and return have separate clamps, shoulder seals and ends.
// The deck beam bears on two insulated shoes, clear of the hose recess.
export function pier(g: Works, height: number, fine: boolean) {
  const hi = height - 1.82
  if (!fine) {
    // Keep the cast footing and tapered load paths in silhouette at range.
    course(g, stock.mineral, [0, 0, -2.23], [-0.13, 2.94, 2.16, 0.34], [0.62, 2.43, 1.68, 0.34])
    g.box(stock.deep, [0, (hi + 0.53) * 0.5, -2.53], [3.83, hi - 0.53, 2.84])
    for (const s of sides) {
      const x = s * 1.362
      course(
        g,
        stock.casing,
        [x, 0, -1.18],
        [0.613, 0.738, 0.767, 0.148],
        [1.114, 0.612, 0.569, 0.125],
        [hi - 1.12, 0.617, 0.595, 0.128],
        [hi - 0.37, 0.814, 0.851, 0.183],
      )
      g.box(stock.alloy, [x, hi - 0.223, -1.44], [2.047, 0.447, 1.77])
    }
    return
  }
  g.relief = { width: 5.92, height: hi + 0.057, top: 0, bottom: -3.15 }
  clad(g, finish.plate, () => {
    course(
      g,
      stock.mineral,
      [0, 0, -2.23],
      [-0.13, 2.94, 2.16, 0.34],
      [0.23, 2.94, 2.16, 0.34],
      [0.62, 2.43, 1.68, 0.34],
    )
    course(
      g,
      stock.deep,
      [0, 0, -2.45],
      [0.57, 2.14, 1.77, 0.28],
      [0.82, 2.04, 1.41, 0.28],
      [hi - 0.78, 1.86, 1.41, 0.26],
      [hi - 0.21, 2.54, 1.88, 0.21],
      [hi, 2.6, 1.91, 0.21],
    )
    for (const s of sides) {
      const x = s * 1.362
      course(
        g,
        stock.casing,
        [x, 0, -1.18],
        [0.613, 0.738, 0.767, 0.148],
        [0.738, 0.741, 0.796, 0.153],
        [1.114, 0.612, 0.569, 0.125],
        [hi - 1.12, 0.617, 0.595, 0.128],
        [hi - 0.612, 0.794, 0.851, 0.183],
        [hi - 0.37, 0.814, 0.851, 0.183],
      )
      g.box(stock.alloy, [x, hi - 0.223, -1.44], [2.047, 0.349, 1.77], 0.096)
      g.box(stock.ebonite, [x, hi - 0.064, -1.71], [2.53, 0.161, 1.864], 0.034)
      g.box(stock.safety, [x, 0.84, -0.469], [0.735, 0.061, 0.21], 0.021)
    }
  })
  clad(g, finish.machined, () => {
    for (const s of sides) {
      const x = s * 1.362
      const high = hi - 1.26
      milled(
        g.g,
        metal.enamel(stock.alloy),
        [x, (high + 1.18) * 0.5, -0.569],
        0.447,
        high - 1.18,
        0.164,
        0.051,
        0.021,
      )
      for (const y of [1.29, high - 0.108]) {
        captive(g.g, [x, y, -0.487], 0.273)
      }
      const a = s * 0.307
      const end = hi - 0.621
      const origin: V = [a, 0.77, -0.784]
      const axis = along(origin, [a, end, -0.784])
      const sleeve = (m: number, y: number, d: number, r: number) => {
        g.g.band(coat(m), origin, y - 0.77, y + d - 0.77, r, 0, 0.013, 18, axis)
      }
      sleeve(stock.satin, 0.77, end - 0.77, 0.115)
      for (const t of [0.77, end - 0.31]) {
        sleeve(stock.ebonite, t, 0.29, 0.153)
        sleeve(stock.bronze, t + 0.018, 0.074, 0.169)
        sleeve(stock.satin, t + 0.181, 0.061, 0.177)
      }
      const clamps = Math.ceil((end - 1) / 1.9)
      for (let i = 1; i <= clamps; i++) {
        const y = 1.107 + (i * (end - 1.449)) / (clamps + 1)
        sleeve(stock.ebonite, y, 0.131, 0.148)
        sleeve(stock.alloy, y + 0.018, 0.097, 0.164)
        g.box(stock.deep, [a, y + 0.066, -0.977], [0.224, 0.071, 0.279])
      }
      g.box(stock.shell, [a, 0.736, -0.928], [0.364, 0.241, 0.432], 0.043)
      g.box(stock.satin, [a, end + 0.024, -0.872], [0.436, 0.133, 0.569], 0.036)
    }
  })
  for (const s of sides) {
    const x = s * 1.362,
      high = hi - 1.26
    legend(
      g.g,
      s < 0 ? label.interlock : label.return,
      [x, (high + 1.18) * 0.5, -0.484],
      0.386,
      0.097,
      0.178,
    )
    facade(g, tile.checker, [s * 1.362, 0.951, -0.44], 0.683, 0.11, 'z', 1)
  }
}
