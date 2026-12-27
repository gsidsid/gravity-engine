import { tile } from '../../port/kit'
import { type Point, plate, rail, rect } from '../transfer/folds'
import { signed } from '../transfer/plan'
import { pocket } from '../transfer/recess'
import { beacon, type Station } from './station'

const bed = 1.117

// Preserve the 2.34 m induction gauge all the way into both bump stops.
export function induction(d: Station, z: number) {
  const { top, dark, steel, seal, stripe, glow, mid, fine } = d
  plate(top, rect(-291, 291, -z - 3.995, -z + 3.995, 2.414), 0, 0.618, dark, steel)
  for (const s of signed) {
    const v = -z + s * 1.17
    rail(top, [[-287, v], [287, v]], 0.469, 0.451, bed, steel, seal)
    const x = s * 281
    const f = d.end(-s)
    const a = s * z
    const stop: Point[] = [
      [a - 6.133, 0], [a + 6.133, 0], [a + 6.133, 8.332],
      [a + 3.617, 10.848], [a - 3.617, 10.848], [a - 6.133, 8.332],
    ]
    plate(f, stop, -289.181, -273.516, d.leg, steel, mid ? 0.813 : 0, dark, seal)
    rail(f, [[a - 4.711, 6.921], [a + 4.711, 6.921]], 1.811, -273.729, -272.363, stripe, dark)
    if (s > 0 && z > 130) beacon(d, x, z, 10.848, 14.671, true)
    if (!mid) continue
    pocket(d, f, a - 3.572, a + 3.572, 0.628, 5.414, -273.516, tile.rib, 1.411)
    const n = fine ? 39 : 15
    for (let j = 0; j < n; j++) {
      const u = (j + 0.5) * 536 / n - 268
      const q = -z + s * 3.348
      rail(top, [[u - 4.242, q], [u + 4.242, q]], 0.613, 0.523, 0.824, j % 3 ? steel : glow, dark)
    }
  }
  if (!fine) return
  for (let i = -63; i <= 63; i++) {
    const x = i * 4.191
    rail(top, [[x, -z - 2.883], [x, -z + 2.883]], 0.456, 0.471, 0.838,
      i % 7 ? seal : stripe, steel)
  }
}

// Sealed intermodal boxes. Indented long side, rear lock, corner posts
// and lift sockets all stay within the two stacking planes.
export function container(d: Station, x: number, z: number, y: number, mark: number) {
  const { front: f, leg, stripe, dark, steel, edge, seal, mid, fine, hull, ice } = d
  const face = [ice ? hull : leg, steel, stripe, dark][mark % 4]
  const w = 9.186, h = y + 7.192
  const l = x - w, r = x + w, q = z + 3.428
  const side = rect(l, r, y, h, 0.832)
  plate(f, side, z - 3.428, q, face, face, mid ? 0.281 : 0, steel, face)
  for (const s of signed) {
    const u = x + s * 7.723
    rail(f, [[u, y + 0.198], [u, h - 0.187]], 0.88, q - 0.385, q + 0.369, dark, steel)
  }
  if (!mid) return
  f.applique(tile.rib, ice ? 0x6c8187 : 0x73614e, l + 2.14, r - 2.14,
    y + 0.886, h - 0.836, q + 0.094)
  for (const s of signed) {
    const a = -s * z
    const F = d.end(s)
    F.applique(tile.shutter, 0x798083, a - 2.756, a + 2.756, y + 1.113, h - 1.147, s * x + w + 0.118)
    rail(F, [[a, y + 0.831], [a, h - 0.812]], 0.348, s * x + w - 0.141, s * x + w + 0.279, edge, dark)
  }
  if (!fine) return
  for (let i = -5; i <= 5; i++) {
    const u = x + i * 1.296
    rail(f, [[u, y + 0.716], [u, h - 0.602]], 0.278, q - 0.176, q + 0.209, face, seal)
  }
  for (const u of [x - 7.716, x + 7.716]) {
    for (const a of [y + 0.712, h - 0.748])
      plate(f, rect(u - 0.656, u + 0.656, a - 0.473, a + 0.473, 0.171),
        q + 0.22, q + 0.613, edge, steel, 0.163)
    rail(f, [[u, y + 1.589], [u, y + 2.722]], 0.361, q + 0.274, q + 0.484, stripe, seal)
  }
}

// Driverless freight shuttle with a wedge cab and powered bogie.
function tractor(d: Station, x: number, z: number, heading: number) {
  const { front: f, top, seal, steel, edge, leg, glow, yellow, dark, stripe, mid, fine, screen } = d
  const s = heading, q = z + 3.287
  const outline: Point[] = [
    [-9, 2.281], [8, 2.281], [10, 4.281], [10, 6.125],
    [3.683, 12.442], [-7.2, 12.442], [-9, 10.642],
  ]
  const shape = outline.map(([u, v]): Point => [x + s * u, v])
  if (s < 0) shape.reverse()
  plate(f, shape, z - 3.287, q, leg, steel, mid ? 0.613 : 0, edge, dark)
  const a = x + s * 0.267
  const window: Point[] = [
    [-6, 7], [7.233, 7], [3.247, 10.986], [-6, 10.986],
  ].map(([u, h]): Point => [x + s * u, h])
  if (s < 0) window.reverse()
  plate(f, window, q - 0.119, q + 0.434, screen, dark)
  rail(f, [[a - 7, 4.737], [a + 7, 4.737]], 1.244, q - 0.136, q + 0.496, stripe, seal)
  const nose = d.end(s), v = -z * s
  rail(nose, [[v - 2.642, 5.394], [v + 2.642, 5.394]], 0.74,
    s * x + 9.853, s * x + 10.317, glow, seal)
  if (!mid) return
  const a0 = (u: number, y: number): [number, number, number] => [x + s * (16.224 - y), y, z + u]
  const glass = [a0(-2.62, 6.932), a0(2.62, 6.932), a0(2.62, 11.648), a0(-2.62, 11.648)]
  d.t.face(glass, screen, [s, 1, 0])
  for (let i = 0; i < 4; i++) {
    const [a, b, c] = glass[i], [u, v, w] = glass[(i + 1) % 4]
    d.t.face([glass[i], glass[(i + 1) % 4], [u - 0.168 * s, v, w], [a - 0.168 * s, b, c]],
      dark, [0, i === 0 ? -1 : 1, i === 1 ? 1 : -1])
  }
  plate(top, rect(x - 2.818, x + 2.818, -z - 2.291, -z + 2.291, 0.643),
    12.245, 13.367, dark, steel, 0.293)
  top.applique(tile.vent, 0x647176, x - 1.82, x + 1.82, -z - 1.43, -z + 1.43, 13.434)
  for (let i = -1; i <= 1; i++) {
    const u = x + s * (i * 3.163 - 0.286)
    rail(f, [[u, 6.681], [u, 11.335]], 0.223, q - 0.114, q + 0.537, steel, dark)
  }
  if (fine) {
    const u = x - s * 7.389
    rail(f, [[u, 4.437], [u, 10.131]], 0.542, q - 0.082, q + 0.634, dark, steel)
    rail(f, [[u, 7.362], [u, 9.868]], 0.214, q + 0.513, q + 0.769, yellow, seal)
  }
}

export function train(d: Station, x: number, z: number, heading: number) {
  const { top, dark, leg, steel, stripe, fine, mid } = d
  for (let i = 0; i < 4; i++) {
    const u = x - heading * i * 22.684
    const y = i === 0 ? 2.436 : 3.181
    plate(top, rect(u - 10.526, u + 10.526, -z - 3.234, -z + 3.234, 1.716),
      bed - 0.079, y, steel, dark, mid ? 0.287 : 0)
    if (!i) tractor(d, u, z, heading)
    else {
      container(d, u, z, y - 0.087, i + (heading > 0 ? 1 : 0))
      const a = u + heading * 11.333
      rail(top, [[a - 1.571, -z], [a + 1.571, -z]], 2.256, 1.446, 2.376, steel, leg, dark)
    }
    if (!mid) continue
    for (const s of signed) {
      const q = u + 6.424 * s
      plate(d.front, rect(q - 2.616, q + 2.616, 0.948, 2.64, 0.462),
        z + 2.842, z + 3.637, dark, steel, 0.218)
      if (!fine) continue
      for (const k of signed) {
        const v = q + k * 1.354
        rail(d.front, [[v - 0.534, 1.926], [v + 0.534, 1.926]], 0.511,
          z + 3.416, z + 3.768, stripe, leg)
      }
    }
  }
}
