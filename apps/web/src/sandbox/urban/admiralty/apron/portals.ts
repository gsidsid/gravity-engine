import { type V } from '../../../vessel/geometry'
import { tile } from '../../../port/kit'
import { metal } from '../../../port/metalwork'
import { fieldPlant } from '../../../citykit/harbours/fieldPlant'
import { sweep } from '../../terminal/profiles'
import { type Yard, sides, rib, ink, zinc, bronze, ruby, milk } from '../works'
import boxes from './clearance.json' with { type: 'json' }

// Lateral broken-beam approach markers. A pair of isolated pylons
// supports the sighting rack, with the lamps trained towards +Z.
function marker(d: Yard, row: number) {
  const { g, box, t, ice, dry, mid, fine, service, spine, feature, p, glass, hull, lip, light, fire } =
    d
  const [x, z, u, v, h] = boxes[row],
    s = Math.sign(x),
    high = h > 24
  const A = (a: number, b: number, c: number): V => [x + s * a, b, z + c]
  const mast = high ? v * 0.483 : v * 0.363
  const sea = metal.optic(0x74ebcd)
  const sight = high ? sea : fire
  box(rib, x, 0.52, z, 2 * u - 0.16, 1.04, 2 * v - 0.27)
  const ring = (a: number, b: number, c: number, r: number, k: number, e: number) => [
    A(a - r + e, b, c - k),
    A(a + r - e, b, c - k),
    A(a + r, b, c - k + e),
    A(a + r, b, c + k - e),
    A(a + r - e, b, c + k),
    A(a - r + e, b, c + k),
    A(a - r, b, c + k - e),
    A(a - r, b, c - k + e),
  ]
  sweep(
    g,
    [
      ring(0, 0.83, 0, u - 0.34, v - 0.51, 2),
      ring(0, 4.7, -1, u - 1.22, v - 2.89, 3.32),
      ring(0, 5.83, -1, u - 1.86, v - 3.29, 2.85),
    ],
    [lip, p.frame, service, lip, p.frame, service, spine, lip],
    hull,
  )
  const base = ice ? -1.97 : dry ? 2.73 : -1.33
  const top = ice ? 3.87 : dry ? -2.13 : 1.28
  const head = h - 3.87
  for (const q of sides) {
    const a = A(5.3 * q, 4.76, -mast),
      b = A(top + q * 2.92, head, mast * 0.33)
    t.beam(dry ? feature : hull, a, b, 2.17, 3.744)
    t.beam(rib, A(5.03 * q, 4.97, mast), A(top + q * 2.93, head, mast * 0.363), 1.88, 2.917)
    if (mid) {
      t.beam(
        d.feature,
        A(5.3 * q, 6.41, -mast + 2.52),
        A(top + q * 2.92, head, mast * 0.33),
        0.857,
        2.844,
      )
      t.beam(
        zinc,
        A(5.04 * q, 6.08, mast + 1.28),
        A(top + q * 2.93, head, mast * 0.363 + 1.164),
        0.314,
        0.878,
      )
    }
  }
  // An insulated arch for the ice field, solid pressed plate for the
  // valley, open gusseted rack for the refinery.
  if (!dry) {
    const post = [ring(base, 5.638, -mast * 0.18, 3.214, mast * 0.714, 1.273)]
    if (ice) post.push(ring(1.089, head * 0.621, -mast * 0.239, 3.94, mast * 0.711, 1.462))
    post.push(ring(top, head - 0.364, mast * 0.32, 2.573, 3.628, 1.49))
    sweep(g, post, [service, lip, hull, lip, service, lip, hull, lip], p.frame)
  } else if (mid) {
    for (let k = 0; k < 4; k++) {
      const j = k % 2 ? 1 : -1
      const brace = (a: number, q: number): V => {
        const r = a / 4
        return A(r * top + q * (4.69 - r * 2.7), 5.71 + r * (head - 5.71), -mast + r * mast * 1.33)
      }
      t.beam(lip, brace(k, j), brace(k + 1, -j), 1.143, 1.25)
    }
  }
  const q = z + mast * 0.34
  box(rib, x, head, q, 17.183, 3.647, 8.776, mid ? 0.681 : 0)
  box(dry ? feature : hull, x, head + 1.572, q + 0.62, 18.292, 1.208, 10.051, mid ? 0.254 : 0)
  box(glass, x, head - 0.174, q + 4.319, 16.514, 1.782, 0.58)
  for (let i = -2; i <= 2; i++) {
    const w = x + i * 3.148
    if (mid) box(i === 0 ? milk : sight, w, head - 0.213, q + 4.609, 2.62, 1.093, 0.214)
    else
      t.face(
        [
          [w - 1.313, head - 0.76, q + 4.716],
          [w + 1.313, head - 0.76, q + 4.716],
          [w + 1.313, head + 0.334, q + 4.716],
          [w - 1.313, head + 0.334, q + 4.716],
        ],
        i === 0 ? milk : sight,
        [0, 0, 1],
      )
    if (i % 2 === 0)
      g.lamp([w, head - 0.21, q + 4.812], i === 0 ? 0xffe6ba : sight[0], high ? 6.883 : 5.03, 3)
    if (mid) {
      box(lip, w, head - 0.961, q + 4.66, 3.006, 0.211, 1.265)
      for (let k = -1; k <= 1; k++)
        box(ink, w + k * 0.762, head - 0.226, q + 4.741, 0.126, 1.144, 0.097)
    }
  }
  for (const q0 of sides) {
    const a = x + q0 * 7.066
    box(p.frame, a, head + 2.642, q, 1.734, 1.026, 1.931)
    box(ruby, a, h - 0.421, q, 1.581, 0.76, 1.745)
    g.lamp([a, h - 0.016, q], 0xff4338, 4.96, 1)
  }
  if (!mid) return
  const access = x - 8.68 * s
  box(ink, access, 2.359, z - 4, 1.188, 2.328, 12.156)
  g.face(tile.vent, access - 0.604 * s, 2.386, z - 4, 11.358, 2.069, -s, 0x899194)
  box(service, x, 4.008, z + v - 1.52, 12.781, 2.454, 1.619)
  box(light, x, 4.448, z + v - 0.683, 11.941, 0.347, 0.14)
  if (!fine) return
  for (const side of sides) {
    const r = x + side * 6.217
    for (const k of [-1, 1])
      t.pipe(zinc, [r + 0.34 * k, 5.61, z - 0.94], [r + 0.34 * k, 6.92, z - 0.94], 0.127, 8)
    for (let i = 0; i < 5; i++) {
      const u = z + v - 5.718 - i * 1.274
      box(ink, r, 5.838, u, 1.99, 0.074, 0.778)
      for (let j = -1; j <= 1; j++) box(lip, r, 5.937, u + 0.215 * j, 1.89, 0.156, 0.149)
    }
    const fork = A(side * 5.67, 5.24, mast * 0.814)
    t.pipe(ink, fork, A(top + side * 2.98, head - 1.527, mast * 0.275), 0.172, 8)
    t.pipe(
      bronze,
      A(side * 5.94, 5.24, mast * 0.814),
      A(top + side * 3.21, head - 1.527, mast * 0.275),
      0.131,
      8,
    )
  }
}

// Louvered outer galleries carry coolant exchange and the launch buses.
function plant(d: Yard, row: number) {
  const [x, z, u, v] = boxes[row]
  fieldPlant(d, x, z, u, v)
}

function threshold(d: Yard, row: number) {
  const { g, box, t, mid, fine, p, feature } = d
  const [x, z, u, v, h] = boxes[row]
  box(rib, x, 0.113, z, 2 * u - 0.41, 0.226, 2 * v - 0.22)
  for (let i = -1; i <= 1; i++) {
    const q = z + i * 5.11,
      y = h - 0.493
    box(i ? feature : p.frame, x, 0.67, q, 3.484, 1.064, 2.291, mid ? 0.224 : 0)
    box(ink, x, y, q, 3.131, 0.849, 1.451)
    box(milk, x, y, q + 0.725, 2.663, 0.57, 0.14)
    g.lamp([x, y, q + 0.842], 0xffe9ca, 4.61, 3 + (1 - i) * 0.193)
    if (!mid) continue
    box(d.alum, x, y + 0.393, q + 0.313, 3.454, 0.167, 2.546)
    if (!fine) continue
    for (let k = -3; k <= 3; k++) box(ink, x + k * 0.362, y, q + 0.822, 0.038, 0.607, 0.074)
    for (const s of sides) {
      t.pipe(zinc, [x + s * 1.677, 0.656, q], [x + s * 1.49, 0.656, q], 0.261, 8)
      box(d.lip, x + s * 1.693, 0.412, q, 0.163, 0.81, 0.359)
    }
  }
}

export function portals(d: Yard) {
  for (const i of [1, 2, 5, 6]) marker(d, i)
  for (const i of [3, 4]) plant(d, i)
  for (let i = 13; i <= 16; i++) threshold(d, i)
}
