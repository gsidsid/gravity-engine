import { specify, standardOf } from '../../citykit/letterpress/measure'
import { type Pose, slab, type Yard } from '../../port/fabrication'
import type { Works } from '../../port/kit'
import { metal as stock } from '../../port/metalwork'
import {
  Rig,
  alloy,
  brake,
  carbon,
  chrome,
  gasket,
  graphite,
  metal,
  signs,
  steel,
  up,
} from '../../motorpool/shop'
import { gauge, type Guide } from './survey'
import { letters } from '../../frontage/sign'
import { blue, brass, iron, oxide, silver, slate } from './structure'

// Local +X goes from the end sill to the train. The rear strut of each
// oil ram bears on a separate cast rail chair, never on the end wall.
function arrestors(g: Works, detail: boolean, shoe: number) {
  const r = new Rig(g, 'carrier', { detail: detail ? 'near' : 'road' })
  slab(g, blue, [0.389, -1.138, 0], [0.942, 1.838, 12.89], 0.249)
  slab(g, iron, [0.232, -0.388, 0], [0.644, 0.593, 12.84], 0.111)
  for (const s of signs) {
    const c = s * gauge
    for (const t of signs) {
      const z = c + shoe * t
      slab(g, slate, [2.411, 0.128, z], [4.047, 0.329, 0.672], 0.067)
      r.beam(blue, [0.651, 0.117, z], [2.903, 1.054, z], 0.494, 0.696)
      slab(g, iron, [2.843, 0.671, z], [1.042, 0.963, 0.827], 0.164)
      r.pipe(oxide, [1.54, 1.007, z], [3.735, 1.007, z], 0.331, detail ? 24 : 9)
      r.pipe(chrome, [3.697, 1.007, z], [5.288, 1.007, z], 0.174, detail ? 18 : 8)
      r.box(graphite, 5.403, 1.007, z, 0.397, 0.671, 0.869, 0.071)
      if (!detail) continue
      r.disc(
        steel,
        [3.672, 1.007, z],
        [1, 0, 0],
        [
          [0, 0.395],
          [0.085, 0.395],
          [0.154, 0.312],
          [0.165, 0.233],
          [0.082, 0.172],
        ],
        24,
      )
      for (const u of [1.575, 2.42, 3.227])
        r.pipe(iron, [u, 1.007, z], [u + 0.085, 1.007, z], 0.361, 22)
      for (const q of signs) {
        for (const x of [1.96, 3.779, 4.201]) r.socket(iron, [x, 0.291, z + q * 0.242], up, 0.061)
        r.hose(
          brass,
          [
            [2.688, 0.321, z + q * 0.414],
            [2.434, 0.582, z + q * 0.454],
            [2.221, 0.914, z + q * 0.447],
            [2.042, 1.016, z + q * 0.385],
            [1.91, 1.016, z + q * 0.304],
          ],
          0.044,
          10,
        )
        for (const j of signs) {
          r.screw([5.613, 1.007 + 0.212 * j, z + 0.279 * q], [1, 0, 0], 0.044)
          r.screw([3.799, 1.007 + 0.227 * j, z + 0.227 * q], [1, 0, 0], 0.027)
        }
      }
      for (let i = -2; i <= 2; i++) r.box(iron, 5.596, 1.007 + i * 0.101, z, 0.072, 0.042, 0.443, 0.009)
    }
    r.box(blue, 1.434, 0.561, c, 0.733, 1.923, 1.812, 0.142)
    r.box(gasket, 1.806, 1.018, c, 0.164, 0.859, 1.547, 0.062)
    for (const t of signs) {
      r.strip([1.907, 1.272, c + t * 0.323], [1.907, 1.272, c + t * 0.588], [1, 0, 0], 0.111, brake)
      g.lamp([1.939, 1.266, c + t * 0.477], 0xff3417, 2.54, -0.71)
    }
    if (!detail) continue
    r.cheek(
      oxide,
      -1,
      1.049,
      [
        [c - 0.697, 0.234],
        [c + 0.697, 0.234],
        [c + 0.697, 1.291],
        [c - 0.697, 1.291],
      ],
      0.033,
      0.013,
      metal,
      0.05,
    )
    r.cover(
      steel,
      1.582,
      [
        [0.969, c - 0.801],
        [1.943, c - 0.801],
        [2.08, c - 0.663],
        [2.08, c + 0.663],
        [1.943, c + 0.801],
        [0.969, c + 0.801],
      ],
      0.143,
      0.025,
      carbon,
    )
    letters(g, s < 0 ? '01' : '02', [1.894, 0.914, c], [0, 0, -1], [0, -1, 0], 0.369, silver, false, standardOf(g))
    letters(g, 'AC', [1.042, 0.913, c], [0, 0, 1], [0, -1, 0], 0.246, silver, false, standardOf(g))
    for (const t of signs) {
      const z = c + t * 0.687
      for (let j = 0; j < 6; j++) r.box(alloy, 1.978, 0.371 + j * 0.083, z, 0.344, 0.028, 0.126)
      r.box(steel, 1.786, 0.536, z, 0.206, 1.101, 0.104, 0.021)
      r.box(iron, -0.073, -1.128, c + t * 1.225, 0.27, 0.991, 0.884, 0.046)
    }
    for (let i = -5; i <= 5; i++) {
      const z = c + i * 0.363
      g.g.beam(stock.amber(brass), [-0.09, -0.646, z], [-0.09, -0.189, z + 0.227], 0.159, 0.05)
    }
  }
}

export function terminals(yard: Yard, guides: Guide[], shoe: number) {
  const poses: Pose[] = []
  for (const guide of guides)
    for (const u of [0, guide.length]) {
      const p = guide.at(u)
      poses.push([p.x, p.y, p.z, (u ? 2 : 0) - (2 * Math.atan2(p.s, p.c)) / Math.PI])
    }
  if (!poses.length) return
  const key = 'Intercity • oil buffers'
  yard.order(key, (g) => arrestors(g, false, shoe), ...poses)
  yard.detail(key, (g) => arrestors(specify(g, standardOf(yard)), true, shoe), 157)
}
