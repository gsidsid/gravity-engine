import { terminalEnd } from '../../citykit/fabric/terminalEnds'
import { exchange } from '../../citykit/fabric/freight'
import { arrivals, shaftAxis } from '../../citykit/fabric/arrivals'
import { type V, sub, cross, mul } from '../../vessel/geometry'
import { metal, formedTube } from '../../port/metalwork'
import { tile } from '../../port/kit'
import { flightLabel as inscription } from '../../citykit/letterpress/cast'
import { dispatchFace } from '../../citykit/fabric/dispatchFace'
import { awning, pier } from '../../citykit/fabric/awning'
import { vestibule, signTray } from '../../citykit/fabric/vestibule'
import { streetRoom } from '../../citykit/fabric/streetRooms'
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
  const { t, feature, light } = d
  for (const s of sides) {
    const at = (u: number, v: number, h: number): V => [x + s * size * u, y + v * size, z + h]
    const wing = [at(0.021, -0.432, 0.077), at(0.53, 0.353, 0.077),
      at(0.132, 0.154, 0.077), at(0.021, -0.174, 0.077)]
    const lamp = [at(0.071, 0.182, 0.05), at(0.403, 0.351, 0.05), at(0.037, 0.354, 0.05)]
    for (const p of [wing, lamp]) {
      t.face(p, p === wing ? feature : light, front)
      const e: V[] = p.map(([u, v]) => [u, v, z - 0.064])
      for (let i = 0; i < p.length; i++) {
        const j = (i + 1) % p.length
        t.face([p[i], p[j], e[j], e[i]], zinc, mul(cross(sub(p[j], p[i]), front), s))
      }
    }
  }
}

function doors(d: Yard, x: number, m: number) {
  const { t, g, box, hull, alum, spine, light, feature, p, mid, fine } = d
  const z = m === 1 ? 151 : 146.5
  const width = m === 1 ? 32 : 25
  vestibule(d, x, z, width, m)
  box(hull, x, 10.81, z - 4.009, width + 5.72, 1.67, 17.83)
  box(feature, x, 10.39, z + 4.887, width + 5.58, 0.483, 0.276)
  signTray(d, x, z, width)
  inscription(g, labels[m], [x, 7.503, z + 0.81], width * 0.643, 1.268, light, true, true, .069)
  seal(d, x - width * 0.404, 7.472, z + 0.805, 1.92)
  if (!mid) return
  for (const side of sides) {
    const a = x + side * (width * 0.5 - 0.149)
    box(alum,a,5.266,z+1.039,1.481,10.469,1.693,.128)
    t.beam(d.service,[a,8.151,z+1.276],[a,10.661,z+3.786],1.086,1.063)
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
      box(j === 0 ? feature : d.fire, sx - 0.212 * side, y - 0.096, z + 1.259, 0.32, 0.029, 0.024)
    }
    box(zinc, sx, 1.871, z + 1.272, 1.071, 0.063, 0.067)
    for (const q of sides) {
      const post = sx + 0.313 * q
      box(spine, post, 0.066, z + 1.71, 0.196, 0.132, 0.219)
      t.pipe(ink, [post, 0.081, z + 1.71], [post, 1.206, z + 1.71], 0.059, 8)
      t.pipe(steel, [post, 1.187, z + 1.71], [post, 1.221, z + 1.71], 0.092, 8)
    }
  }
  if (!fine) return
  for (let j = -1; j <= 1; j++) {
    const a = x + j * 5.566 * (m === 1 ? 1.17 : 1)
    box(ink, a, 9.968, z + 2.35, 4.984, 0.061, 1.188)
    box(milk, a, 9.94, z + 2.35, 4.593, 0.036, 0.843)
    g.lamp([a, 9.822, z + 2.392], 0xffdda8, 3.7, -1)
  }
}
const steel = metal.satin(0x626b69)

export function hall(d: Yard) {
  const { t, g, box, mid, fine, dry, p, glass, lip, hull, service, spine, feature, alum, light } =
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
      ? [-126, -101, -shaftAxis-9, -shaftAxis+9, -23, 16, shaftAxis-9, shaftAxis+9, 101, 126]
      : [-155, -101, -46, 16, 86, 154]
    for (let j = 1; j < sections.length; j++) {
      const x = sections[j - 1],
        u = sections[j]
      if (s > 0 && (Math.abs(x + u) === 2 * shaftAxis || (x>=-55&&u<=55))) continue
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
      const bay = s > 0 && (j === 0 || j === 3 || j === 5 || j === 8) ? j : null
      if (bay !== null) streetRoom(d, x, bay)
      else box(s > 0 ? glass : p.dark, x, 6.824, z + 0.063 * s, width, 13.648, 1.313)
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
      if (!fine || bay !== null) continue
      for (let i = -3; i <= 3; i++) {
        box(zinc, x + i * 3.601, 4.794, z + s * 0.875, 0.157, 9.588, 0.361)
        if (s > 0) box(d.sheen, x + i * 3.601 + 1.77, 3.277, z + 0.762, 3.29, 5.71, 0.094)
      }
    }
  }
  for (const [i, x] of [-96, 0, 96].entries()) doors(d, x, i)
  for (const s of sides) {
    terminalEnd(d,s)
    awning(d,s)
    for (const v of [29, 124, 151]) {
      const x = s * v
      pier(d,x)
      if (!fine) continue
      // Passenger seats, wind screen, luggage rail and floor lights.
      const a = x - s * 6.711
      box(ink, a, 0.243, 144.512, 6.145, 0.486, 1.878)
      box(hull, a, 0.473, 144.955, 6.217, 0.115, 0.872, 0.041)
      box(d.sheen, a, 1.489, 144.31, 6.103, 2.187, 0.12)
      box(lip, a, 2.601, 144.31, 6.233, 0.123, 0.166)
      // Continuous hanger spanning the five uprights behind the seat backs.
      box(steel, a, 0.861, 144.401, 5.676, 0.216, 0.114)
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
  dispatchFace(d)
}
