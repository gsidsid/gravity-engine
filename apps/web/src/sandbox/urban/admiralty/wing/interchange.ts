import {
  type V,
  type Yard,
  sides,
  ink,
  zinc,
  rib,
  inscription,
  plinth,
  windows,
  loading,
  sweep,
  tile,
} from './framing'
import { gardens } from './gardens'
import { vault } from './vault'

const doors = ['BAGGAGE', 'REGIONAL', 'ORBITAL', 'CUSTOMS']

// The undersides of the four departure decks are low enough for a
// two-storey aircraft bridge. Each bridge ends in a pressure vestibule.
function gate(d: Yard, x: number, w: number, index: number) {
  const { g, t, box, mid, fine, p, hull, lip, spine, service, feature, light, glass, fire } = d
  const z = index === 1 || index === 2 ? 144.4 : 141.3
  plinth(d, service, x, (z + 118) / 2, w, (z - 118) / 2, 17.31, 4.936)
  box(glass, x, 8.238, z + 0.458, w * 1.681, 15.293, 1.739)
  box(ink, x, 12.744, z + 1.161, w * 1.704, 5.447, 0.864)
  box(light, x, 9.84, z + 1.579, w * 1.551, 0.443, 0.233)
  const hood = (u: number, y: number, v: number): V[] => [
    [x - u, y, 117],
    [x + u, y, 117],
    [x + u, y, v - 8.208],
    [x + u - 7.273, y, v],
    [x - u + 7.273, y, v],
    [x - u, y, v - 8.208],
  ]
  sweep(
    g,
    [
      hood(w - 0.384, 16.285, z + 1.742),
      hood(w + 2.126, 18.431, z + 6.83),
      hood(w + 2.248, 20.14, z + 6.717),
    ],
    [spine, lip, feature, hull, feature, lip],
    hull,
  )
  for (const s of sides) {
    const a = x + s * (w - 4.26)
    box(hull, a, 1.431, z + 1.266, 5.487, 2.862, 5.077)
    t.beam(spine, [a, 1.55, z + 1.722], [x + s * (w - 7.42), 17.455, z + 4.19], 2.941, 3.673)
  }
  if (!mid) return
  const q = z + 1.561
  inscription(g, doors[index], [x, 12.963, q + 0.158], w * 1.035, 3.264, hull, fine, true)
  box(lip, x, 16.392, z + 3.379, w * 1.477, 0.791, 4.642)
  box(ink, x, 15.963, z + 4.437, w * 1.413, 0.311, 1.533)
  for (const s of sides) {
    const a = x + s * w * 0.654
    box(feature, a, 12.79, q + 0.082, w * 0.185, 4.948, 0.34)
    inscription(g, 'ABCD'[index], [a, 12.868, q + 0.339], 3.29, 3.51, light, fine, true)
    t.beam(zinc, [a, 4.183, z + 1.27], [a, 9.789, z + 2.356], 1.326, 1.311)
    g.lamp([a, 12.923, q + 0.646], light[0], 3.816, -1)
  }
  const stride = w * 0.347
  for (let j = -1; j <= 1; j++) {
    const a = x + stride * j
    box(lip, a, 4.886, q, stride - 0.341, 9.772, 0.837)
    box(glass, a, 4.657, q + 0.417, stride - 0.994, 9.314, 0.298)
    box(hull, a, 4.896, q + 0.683, stride - 0.437, 1.441, 0.529)
    box(service, a, 2.105, q + 0.787, 6.682, 4.21, 0.859)
    box(fire, a, 3.723, q + 1.153, 6.488, 0.171, 0.381)
    box(light, a, 15.782, z + 4.57, stride * 0.863, 0.162, 0.775)
    if (!fine) continue
    const k = q + 1.172
    for (const side of sides) {
      const h = a + 1.388 * side
      box(zinc, h, 1.701, k + 0.114, 2.712, 3.402, 0.183)
      box(d.sheen, h, 1.88, k + 0.219, 2.467, 2.809, 0.086)
      box(p.frame, h, 1.91, k + 0.264, 2.356, 2.738, 0.042)
      box(glass, h, 1.921, k + 0.298, 2.281, 2.621, 0.034)
      box(hull, h, 1.362, k + 0.329, 2.303, 0.073, 0.029)
      box(feature, h, 1.227, k + 0.329, 2.297, 0.152, 0.035)
      const y = a + side * 0.337
      t.pipe(zinc, [y, 0.905, k + 0.499], [y, 1.751, k + 0.499], 0.039, 8)
      for (const high of [0.91, 1.746])
        t.pipe(zinc, [y, high, k + 0.299], [y, high, k + 0.499], 0.04, 8)
      const scan = a + side * 2.942
      box(ink, scan, 1.354, k + 0.248, 0.485, 0.718, 0.591, 0.034)
      box(light, scan, 1.491, k + 0.57, 0.237, 0.102, 0.071)
      box(d.sheen, scan, 1.209, k + 0.55, 0.314, 0.182, 0.037)
      const end = a + side * 3.654
      box(service, end, 0.593, k + 2.381, 0.496, 1.186, 2.037, 0.091)
      box(hull, end, 1.148, k + 2.414, 0.528, 0.349, 2.106, 0.117)
      box(ink, end, 1.309, k + 2.812, 0.393, 0.102, 0.743)
      box(light, end, 1.371, k + 2.891, 0.328, 0.037, 0.195)
      box(p.rib, end, 0.676, k + 3.416, 0.411, 0.744, 0.077)
    }
    for (const s of sides) box(light, a + s * 2.538, 7.584, q + 0.593, 3.757, 0.122, 0.089)
    box(lip, a, 5.636, q + 1.471, 6.289, 0.311, 2.69)
    box(ink, a, 5.445, q + 2.018, 5.781, 0.092, 0.886)
    box(d.fire, a, 5.368, q + 2.132, 5.412, 0.069, 0.493)
    g.lamp([a, 5.222, q + 2.294], 0xffe9ce, 2.699, -1)
  }
  // Hot-air curtain plant and rain collection on the rear of the hood.
  for (const s of sides) {
    const a = x + s * w * 0.517
    box(lip, a, 20.793, 130, 11.774, 1.579, 11.972)
    g.roof(tile.vent, a, 21.65, 130, 10.174, 10.373)
    if (fine) for (let j = -2; j <= 2; j++) box(ink, a + j * 2.126, 21.718, 130, 0.241, 0.32, 10.974)
  }
  if (!fine) return
  for (let j = 0; j < 12; j++) {
    const a = x + w * (j - 5.5) * 0.119
    box(lip, a, 20.177, 142, 0.121, 0.165, 12.53)
    box(lip, a, 4.734, q + 1.042, 0.074, 0.999, 0.147)
  }
}

function departures(d: Yard, w: number) {
  const { t, g, box, mid, fine, hull, lip, service, glass, light } = d
  const z = 123,
    span = w - 22.67
  // The exposed split between the boarding fingers and roof garden
  // shows the long high-level bypass concourse.
  windows(d, [-span, 22.546, z], [span, 22.546, z], 12.441, 30, 1, 2)
  box(lip, 0, 37.274, z, span * 2.042, 2.65, 5.72)
  box(light, 0, 36.14, z + 2.876, span * 1.93, 0.297, 0.301)
  for (const s of sides) {
    const x = s * (w - 2.81)
    windows(d, [x + s * 2.81, 11.611, 96 * s], [x + s * 2.81, 11.611, -118 * s], 19.943, 17, 4, 2)
    box(hull, x, 34.314, -18, 11.972, 4.86, 231.22)
    const k = span * s * 0.496
    for (let j = 0; j < 3; j++) {
      const a = k + s * (j - 1) * 10.623
      box(glass, a, 9.004, z + 1.729, 9.188, 16.689, 3.795)
    }
    if (!mid) continue
    // A pair of external lift banks links the forecourt and garden.
    const A = k - 4.474 * s
    box(service, A, 23.483, 119, 14.779, 46.966, 17.953)
    box(glass, A, 23.897, 128.287, 12.499, 44.982, 0.843)
    box(hull, A, 46.818, 119, 16.813, 2.052, 21.113)
    for (const q of sides) {
      const a = A + q * 3.191
      box(d.p.frame, a, 22.758, 128.728, 0.46, 45.516, 0.772)
      box(lip, a, q * s < 0 ? 17.83 : 31.327, 128.281, 5.473, 6.969, 3.35)
      box(d.sheen, a, q * s < 0 ? 18.43 : 31.927, 130.079, 5.167, 4.521, 0.366)
      box(light, a, q * s < 0 ? 15.523 : 29.02, 130.091, 5.35, 0.373, 0.668)
    }
    if (!fine) continue
    g.face(tile.door, A + 7.477, 41.792, 115.731, 6.648, 4.233, 1)
    for (let i = 0; i < 10; i++) {
      const y = 2.254 + 4.38 * i
      box(ink, A, y, 128.714, 12.272, 0.159, 0.129)
      t.pipe(zinc, [A - 7.126, y, 128.164], [A + 7.126, y, 128.164], 0.087, 6)
    }
  }
  for (const [i, k] of [-0.766, -0.241, 0.241, 0.766].entries()) gate(d, span * k, span * 0.174, i)
  // A clear central gate at the foot of the lift bank. Its passenger
  // canopy frames a double-height pressure lobby below the main sign.
  const v = span * 0.059
  box(d.hull, 0, 8.034, 126.187, v * 2, 16.068, 6.638)
  box(d.glass, 0, 7.428, 129.554, v * 1.853, 14.856, 0.427)
  box(d.feature, 0, 15.627, 131.824, v * 2.143, 1.194, 12.618)
  box(d.hull, 0, 16.641, 131.024, v * 2.19, 1.563, 14.126)
  box(light, 0, 15.127, 138.171, v * 1.974, 0.274, 0.302)
  for (const s of sides) {
    const x = s * (v - 1.319)
    t.beam(d.service, [x, 0.628, 133.494], [x + 0.756 * s, 15.88, 135.6], 1.293, 1.479)
    box(d.hull, x, 1.261, 133.463, 1.739, 2.522, 2.016)
  }
  if (!mid) return
  box(rib, 0, 6.179, 129.841, v * 1.79, 0.616, 2.641)
  for (let i = -2; i <= 2; i++) {
    const a = i * v * 0.311
    box(lip, a, 2.471, 130.268, v * 0.288, 4.942, 0.751)
    box(d.sheen, a, 2.369, 130.693, v * 0.246, 4.738, 0.348)
    box(light, a, 4.356, 130.911, v * 0.228, 0.153, 0.118)
    box(ink, a, 1.416, 130.922, v * 0.248, 0.122, 0.084)
    if (!fine) continue
    box(zinc, a, 2.064, 130.949, 0.141, 4.128, 0.122)
    for (const s of sides)
      t.pipe(zinc, [a + s * 0.317, 0.81, 131.133], [a + s * 0.317, 1.713, 131.133], 0.041, 8)
    const k = a + 0.129 * v
    box(ink, k, 0.624, 131.766, 0.347, 1.248, 1.282)
    box(light, k, 1.301, 132.018, 0.219, 0.118, 0.35)
  }
  g.lamp([0, 15.041, 136.522], light[0], 4.08, -1)
  box(ink, 0, 29.066, 127.364, 37.217, 10.17, 5.56)
  box(service, 0, 29.146, 130.237, 36.536, 9.443, 0.486)
  inscription(g, 'TRANSFER', [0, 29.737, 130.586], 31.17, 4.24, hull, fine, true)
  box(light, 0, 26.44, 130.659, 28.97, 0.325, 0.316)
}

export function interchange(d: Yard, u: number) {
  const w = u - 31
  plinth(d, d.p.frame, 0, -11, w, 134, 39.62, 19.53)
  vault(d, u)
  departures(d, w)
  gardens(d, w - 14)
  const rear = w - 22
  for (let i = -3; i <= 3; i++) loading(d, i * rear * 0.278, -144.778, rear * 0.211, 16, i + 3, -1)
  windows(d, [rear, 20.264, -145], [-rear, 20.264, -145], 11.71, 23, 3, 2)
}
