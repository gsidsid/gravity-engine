import { exchange } from '../../citykit/fabric/freight'
import { arrivals, shaftAxis } from '../../citykit/fabric/arrivals'
import { type V, sub, cross, mul } from '../../vessel/geometry'
import { metal, formedTube } from '../../port/metalwork'
import { tile } from '../../port/kit'
import { inscription } from '../estates/front'
import { sweep } from '../terminal/profiles'
import {
  type Yard,
  zinc,
  milk,
  ink,
  front,
  sides,
  blade,
} from './works'
import { arcade } from '../../citykit/fabric/transom'

const labels = ['ARRIVALS', 'DEPARTURES', 'TRANSFER']

// A folded bird set into the terminal wall. Its two wings pick up the
// direction of travel, and the pierced return exposes the dark backing.
function seal(d: Yard, x: number, y: number, z: number, size: number) {
  const { t, feature, light, mid } = d
  for (const s of sides) {
    const at = (u: number, v: number, d = 0): V => [x + s * size * u, y + v * size, z + d]
    const wing = (h: number) => [
      at(0.021, -0.432, h),
      at(0.53, 0.353, h),
      at(0.132, 0.154, h),
      at(0.021, -0.174, h),
    ]
    const p = wing(0.077)
    t.face(p, feature, front)
    if (mid)
      for (let i = 0; i < 4; i++) {
        const a = p[i],
          b = p[(i + 1) % 4],
          e = wing(-0.064)
        t.face([a, b, e[(i + 1) % 4], e[i]], zinc, mul(cross(sub(b, a), front), s))
      }
    t.face([at(0.071, 0.182, 0.05), at(0.403, 0.351, 0.05), at(0.037, 0.354, 0.05)], light, front)
  }
}

function doors(d: Yard, x: number, m: number) {
  const { t, g, box, hull, alum, lip, spine, light, feature, glass, p, mid, fine } = d
  const z = m === 1 ? 151 : 146.5
  const width = m === 1 ? 32 : 25
  const s = m === 1 ? 1.17 : 1
  // Each gate has a recessed pressure lobby, an outer windbreak and
  // a sloping illuminated canopy. The customer doors are 3.2 m high.
  box(lip, x, 5.41, (z + 129) / 2, width, 10.82, z - 129)
  box(p.frame, x, 5.67, z, width - 0.37, 10.52, 0.875)
  box(glass, x, 3.11, z + 0.333, width - 1.87, 6.22, 0.418)
  box(hull, x, 10.81, z - 4.009, width + 5.72, 1.67, 17.83)
  box(feature, x, 10.39, z + 4.887, width + 5.58, 0.483, 0.276)
  box(ink, x, 7.337, z + 0.557, width - 0.866, 3.112, 0.44)
  box(light, x, 5.722, z + 0.662, width - 1.37, 0.211, 0.446)
  if (!mid) return
  for (const side of sides) {
    const a = x + side * (width * 0.5 - 0.149)
    t.beam(alum, [a, 0.23, z + 0.419], [a + side * 1.879, 10.773, z + 2.69], 1.414, 1.503)
    box(spine, a, 0.413, z + 0.319, 2.21, 0.826, 3.041)
    box(ink, a, 1.081, z + 1.446, 1.881, 0.692, 0.337)
    box(light, a, 1.246, z + 1.647, 1.688, 0.114, 0.137)
    box(hull, a - side * 2.198, 3.028, z + 0.369, 1.603, 6.056, 1.327)
    box(p.dark, a - side * 2.198, 2.748, z + 1.087, 1.226, 3.359, 0.253)
    box(d.sheen, a - side * 2.198, 2.747, z + 1.222, 0.97, 3.143, 0.055)
    if (!fine) continue
    const sx = a - side * 2.198
    for (let j = 0; j < 5; j++) {
      const y = 3.692 - 0.267 * j
      box(j === 0 ? light : p.flank, sx, y, z + 1.253, 0.731, 0.069, 0.022)
      box(j === 0 ? feature : d.fire, sx - 0.212 * side, y - 0.096, z + 1.265, 0.32, 0.029, 0.024)
    }
    box(zinc, sx, 1.871, z + 1.272, 1.071, 0.063, 0.067)
    for (const q of sides) {
      const post = sx + 0.313 * q
      t.pipe(ink, [post, 0.081, z + 1.71], [post, 1.206, z + 1.71], 0.059, 8)
      t.pipe(steel, [post, 1.187, z + 1.71], [post, 1.221, z + 1.71], 0.092, 8)
    }
  }
  inscription(g, labels[m], [x, 7.503, z + 0.81], width * 0.643, 1.268, light, fine, true)
  seal(d, x - width * 0.404, 7.472, z + 0.805, 1.92)
  for (let j = -1; j <= 1; j++) {
    const a = x + j * 5.566 * s
    box(p.frame, a, 2.58, z + 0.562, 5.36 * s, 5.16, 0.413)
    box(glass, a, 2.345, z + 0.76, 5.08 * s, 4.69, 0.213)
    box(ink, a, 3.574, z + 0.867, 5.187 * s, 0.517, 0.382)
    box(d.fire, a, 3.562, z + 1.075, 2.675, 0.077, 0.071)
    box(steel, a, 0.061, z + 1.246, 3.512, 0.122, 1.191)
    for (const dir of sides) {
      const h = a + dir * 0.819
      box(zinc, h, 1.697, z + 0.896, 1.619, 3.25, 0.158)
      box(d.sheen, h, 1.831, z + 0.977, 1.49, 2.813, 0.047)
      box(p.frame, h, 1.899, z + 1.012, 1.452, 2.513, 0.031)
      box(p.glass, h, 1.887, z + 1.037, 1.398, 2.437, 0.034)
      if (!fine) continue
      box(steel, h, 0.314, z + 1.051, 1.566, 0.418, 0.068)
      box(milk, h, 1.345, z + 1.059, 1.401, 0.048, 0.016)
      box(zinc, h, 1.391, z + 1.067, 1.393, 0.013, 0.009)
      const x = a + dir * 0.204
      formedTube(
        t,
        zinc,
        [
          [x, 0.851, z + 1.016],
          [x, 0.851, z + 1.24],
          [x, 1.773, z + 1.24],
          [x, 1.773, z + 1.016],
        ],
        0.027,
        0.096,
        8,
      )
      box(ink, h + dir * 1.128, 1.543, z + 0.845, 0.259, 0.412, 0.234, 0.034)
      box(d.light, h + dir * 1.128, 1.635, z + 0.975, 0.153, 0.169, 0.033)
      for (let i = 0; i < 4; i++)
        box(steel, h + dir * 1.128, 1.434 + i * 0.022, z + 0.974, 0.157, 0.009, 0.029)
    }
    if (!fine) continue
    for (const k of sides) {
      const post = a + k * 1.771
      box(p.frame, post, 0.635, z + 3.144, 0.296, 1.27, 1.969, 0.086)
      box(hull, post, 1.222, z + 3.103, 0.321, 0.267, 2.049, 0.034)
      box(ink, post, 1.356, z + 3.727, 0.262, 0.043, 0.638)
      box(light, post, 1.384, z + 3.761, 0.207, 0.024, 0.157)
      box(d.light, post, 0.215, z + 4.104, 0.179, 0.072, 0.046)
    }
    box(ink, a, 9.968, z + 2.35, 4.984, 0.061, 1.188)
    box(milk, a, 9.94, z + 2.35, 4.593, 0.036, 0.843)
    g.lamp([a, 9.822, z + 2.392], 0xffdda8, 3.7, -1)
  }
}
const steel = metal.satin(0x626b69)

export function hall(d: Yard) {
  const { t, g, box, mid, fine, ice, dry, p, glass, lip, hull, service, spine, feature, alum, light } =
    d
  for (const s of sides) exchange(d, s)
  // Keep the window survey out of the two working lift wells. The same
  // columns take the free ends of the shelter at the pavement.
  const frontWall = 139.24
  box(p.frame, 0, 28.32, -1.279, 312.41, 56.64, 279.474)
  box(lip, 0, 33.96, -141.541, 304.13, 63.28, 4.721)
  for (const s of sides) {
    const z = s > 0 ? frontWall : -144.044
    const n: V = [0, 0, s]
    const sections = s > 0
      ? [-155, -101, -shaftAxis-9, -shaftAxis+9, -23, 16, shaftAxis-9, shaftAxis+9, 101, 154]
      : [-155, -101, -46, 16, 86, 154]
    for (let j = 1; j < sections.length; j++) {
      const x = sections[j - 1],
        u = sections[j]
      if (s > 0 && Math.abs(x + u) === 2 * shaftAxis) continue
      const at = (x: number, y: number): V => [x, y, z + 1.71 * s]
      const a = at(x, 15),
        b = at(u, 15),
        c = at(u, 48.38),
        e = at(x, 48.38)
      arcade(d, a, b, c, e, n, j, s > 0 ? 'public' : 'hangar')
      if (mid && !(s > 0 && Math.abs(x - 9) === shaftAxis))
        blade(d, spine, a, e, n, 1.896, 3.821)
    }
    box(dry ? service : alum, 0, 14.223, z, 316, 3.317, 6.179)
    box(dry ? hull : spine, 0, 49.513, z, 317, 3.848, 8.449)
    box(feature, 0, 47.77, z + s * 4.23, 310, 0.668, 0.513)
    box(p.dark, 0, 47.116, z + s * 4.057, 306, 0.412, 0.613)
    for (const x of [-96, 0, 96])
      box(light,x,47.113,z+s*4.371,12.46,.207,.117)
    for (let j = 0; j < 9; j++) {
      const x = -141.44 + j * 35.36
      const width = s > 0 ? 28.83 : 31.65
      box(s > 0 ? glass : p.dark, x, 6.824, z + 0.063 * s, width, 13.648, 1.313)
      if (!mid) continue
      if (s < 0)
        g.sheet(
          tile.shutter,
          0x9c968b,
          [
            [x + 12, 11.628, z - 0.78],
            [x - 12, 11.628, z - 0.78],
            [x - 12, 0.287, z - 0.78],
            [x + 12, 0.287, z - 0.78],
          ],
          n,
        )
      for (const a of sides) box(lip, x + a * width * 0.49, 6.8, z + s * 0.791, 1.335, 13.6, 1.588)
      box(p.frame, x, 10.361, z + s * 0.829, width - 0.582, 1.734, 1.573)
      box(light, x, 9.652, z + s * 1.648, width * 0.731, 0.158, 0.083)
      if (!fine) continue
      for (let i = -3; i <= 3; i++) {
        box(zinc, x + i * 3.601, 4.794, z + s * 0.875, 0.157, 9.588, 0.361)
        if (s > 0) box(d.sheen, x + i * 3.601 + 1.77, 3.277, z + 0.762, 3.29, 5.71, 0.052)
      }
    }
  }
  for (const [i, x] of [-96, 0, 96].entries()) doors(d, x, i)
  // A low shelter joins all three pressure lobbies. White eaves turn
  // upwards into a deeper breakwater at the icy port.
  for (const s of sides) {
    const arch = (v: number): V[] => {
      const q = v / 159,
        z = ice ? 154.131 + 3.745 * Math.sin(q * 5) : dry ? 154.78 : 156.52 - 4.813 * q
      const a = ice ? 11.784 + 4.107 * q : dry ? 12.496 : 11.975 + 1.411 * q
      return [
        [v * s, a - 1, 134.4],
        [v * s, a - 1.7, z - 2.39],
        [v * s, a - 0.981, z],
        [v * s, a + 0.351, z - 0.076],
        [v * s, a + 1.814, 141.338],
        [v * s, a + 1.166, 134.4],
      ]
    }
    for (const sections of [[14, 34, shaftAxis-8.3], [shaftAxis+8.3, 98, 126, 159]])
      sweep(g, sections.map(arch), [ink, lip, feature, hull, alum, spine], lip)
    for (const v of [29, 124, 151]) {
      const x = s * v
      t.beam(spine, [x, 1, 145.57], [x + s * 1.928, 14.411, 148.51], 2.024, 2.42)
      box(p.frame, x, 1.329, 145.57, 3.272, 2.658, 3.561)
      box(feature, x, 2.317, 145.57, 3.481, 0.584, 3.832)
      if (!mid) continue
      t.beam(steel, [x, 2.292, 146.182], [x + s * 0.716, 12.945, 142.747], 0.687, 0.756)
      box(light, x, 0.887, 147.403, 1.615, 0.169, 0.192)
      if (!fine) continue
      // Passenger seats, wind screen, luggage rail and floor lights.
      const a = x - s * 6.711
      box(ink, a, 0.243, 144.512, 6.145, 0.486, 1.878)
      box(hull, a, 0.473, 144.955, 6.217, 0.115, 0.872, 0.041)
      box(d.sheen, a, 1.489, 144.31, 6.103, 2.187, 0.12)
      box(lip, a, 2.601, 144.31, 6.233, 0.123, 0.166)
      for (let i = -2; i <= 2; i++) {
        box(service, a + 1.178 * i, 0.526, 144.961, 1.112, 0.082, 0.787, 0.021)
        box(hull, a + 1.178 * i, 0.977, 144.493, 1.118, 0.794, 0.138, 0.035)
        box(zinc, a + 1.174 * i, 1.486, 144.31, 0.079, 2.191, 0.167)
      }
      for (const h of sides) {
        const b = a + h * 2.994
        formedTube(
          t,
          zinc,
          [
            [b, 0.478, 144.965],
            [b, 0.828, 144.965],
            [b, 0.828, 144.467],
            [b, 0.466, 144.467],
          ],
          0.038,
          0.13,
          7,
        )
        box(light, b, 0.288, 145.453, 0.098, 0.075, 0.053)
      }
    }
  }
  arrivals(d)
  // Port insignia and wayfinding at two scales, readable from both
  // the dispatch apron and the ground transport platforms.
  box(p.dark, 0, 34.714, 143.207, 94.838, 16.134, 5.516)
  box(service, 0, 34.764, 145.997, 93.978, 15.101, 0.276)
  seal(d, -36.621, 34.541, 146.15, 13.735)
  inscription(g, 'FLIGHT OPERATIONS', [6.743, 35.179, 146.167], 68.227, 5.18, alum, mid, true)
  box(light, 6.533, 30.972, 146.183, 65.221, 0.377, 0.121)
  if (fine) {
    for (let i = -13; i <= 13; i++) box(lip, 3.229 * i, 42.076, 146.113, 0.289, 1.427, 0.791)
    g.lamp([0, 29.398, 146.42], 0xf0c488, 5, -1)
  }
}
