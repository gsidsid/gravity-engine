import { type Yard, ink, rib, sides, zinc } from '../../../urban/admiralty/works'
import { legend, pad, slab, weld } from '../../fabric/armour'
import { type Book, interval } from '../plan'
import { amber, basalt, brass, breaker, inspection, nickel, pallet, porcelain, quartz,
  receiver, riser, shade, tag, trace, walk } from './plant'

const hanger = [-1102, -878, -666]
export function shorePlant(book: Book) {
  book('Shore traction room', [
    interval(-3512, -3431, -1168, -596, -187, -105),
    interval(-3486, -3387, -645, -603, -183, -141),
    ...hanger.map(z => interval(-3506, -3434, z - 31, z + 31, -162, 89)),
  ], traction)
  book('Shore bunker hoses', [
    interval(-3297, -3119, -412, 86, -125, 48),
    ...[-341, -27].map(z => interval(-3288, -3127, z - 21, z + 21, 21, 88)),
  ], fuel)
  book('Inshore relief winch', [
    interval(-2071, -1968, -913, -667, -204, -118),
    interval(-2078, -1964, -915, -661, -141, 27),
    interval(-2085, -1965, -921, -657, 16, 29),
  ], stores)
}

// Load the two sides of the saddle through an independent transfer box.
// Each roof hanger descends from the actual underside of the long keel.
function traction(d: Yard) {
  const { t, box, fine, mid } = d
  pad(d, -3470, -883, 72, 562, -176, -158, 7, basalt, 1.47)
  box(d.spine, -3437, -162, -625, 93, 23, 34, 2.9)
  box(rib, -3472, -178, -886, 61, 9.79, 549, 4)
  for (const z of hanger) {
    for (const s of sides) {
      const x = -3470 + 24 * s
      box(d.service, x, -38, z, 12.7, 248, 17.1, 1.12)
      box(d.spine, x, 79.73, z, 21.28, 14, 33.41, 2.17)
      t.beam(weld, [x, -117, z], [x - s * 22, -139, z], 6.18, 9.363, .641)
      if (mid) riser(d, x + s * 5.16, z - 4.77, -146, 77, 2.197, nickel)
    }
    box(ink, -3470, -138.26, z, 57, 6.54, 11.6)
    if (!mid) continue
    for (const y of [-88, -14, 56]) {
      box(shade, -3470, y, z, 63, 8.49, 20.32, 1.1)
      box(d.lip, -3470, y, z + 9.73, 44, 3.741, 2.14)
      if (fine) for (const s of sides)
        t.pipe(zinc, [-3470 + s * 18, y, z + 10.22], [-3470 + s * 18, y, z + 12.872], 1.491, 6)
    }
  }
  for (const s of sides) {
    const x = -3470 + s * 14.3
    for (const z of [-1051, -1008, -965, -922, -823, -779, -731]) breaker(d, x, -158, z, d.service)
    t.pipe(brass, [x + 4.63, -131.674, -1064], [x + 4.63, -131.674, -711], 1.179, fine ? 12 : 6)
  }
  walk(d, -3470, -157.16, -600.721, 61)
  tag(d, 'HV', -3418.5, -162, -608, 37, 11.86)
  inspection(d, -3470, -168, -602, 22.93)
}

function fuel(d: Yard) {
  const { t, box, mid, fine } = d
  const x = -3207
  pad(d, x, -166, 162, 482, -94, -77.4, 13, d.service, 1.347)
  for (const z of [-341, -27]) {
    for (const s of sides) {
      const u = x + s * 63
      box(weld, u, -1.643, z, 14.19, 173.492, 22.019, 1.27)
      box(d.spine, u, 79.787, z, 26.891, 12.218, 37.711, 2.34)
      if (mid) riser(d, u + s * 7.17, z, -83.74, 74.29, 3.172, nickel)
    }
    box(ink, x, 31.47, z, 145.96, 14.544, 28.59, 2.71)
  }
  for (const s of sides) {
    const u = x + s * 31
    for (const z of [-299, -219, -139, -59]) {
      receiver(d, u, -80, z, 106, 21.693, s < 0 ? porcelain : d.lip, d.service)
      box(weld, u, 30.422, z, 22.403, 11.139, 24.113, 1.03)
    }
    t.pipe(trace, [u, 34.79, -369], [u, 34.79, 14], 5.631, fine ? 18 : 9)
  }
  // The hose cassette hangs beneath its own deep beam. A heavy cast
  // guard faces the apron so the outer edge cannot foul the line drum.
  box(rib, x, -96.473, 24.61, 127.381, 11.077, 68.797, 1.998)
  for (const s of sides) {
    const u = x + s * 36.86
    box(basalt, u, -95.16, 31, 44.69, 40.57, 34.891, 4.82)
    t.pipe(ink, [u, -103.16, 41], [u, -103.16, 65], 18.77, fine ? 28 : 14)
    if (mid) {
      t.pipe(d.hull, [u, -103.16, 61], [u, -103.16, 68.733], 16.31, fine ? 26 : 12)
      t.pipe(weld, [u, -103.16, 67.01], [u, -103.16, 73.587], 6.65, 12)
      box(quartz, u, -81, 48.18, 22.71, 1.394, 1.869)
    }
  }
  walk(d, x, -77.17, 75.95, 126.3)
  tag(d, 'LOX', x, -86.29, 75, 28.54, 9.13)
  for (const s of sides) inspection(d, x + s * 40.3, -86.11, 75, 15.66)
}

function stores(d: Yard) {
  const { box, t, mid, fine } = d
  const x = -2021
  pad(d, x, -789, 109, 231, 14, 26.28, 9.36, d.spine, 1.397)
  pad(d, x, -788, 91, 227, -182, -167, 11.63, rib, 1.14)
  for (const s of sides) {
    const u = x + s * 39
    for (const z of [-886, -690]) {
      box(weld, u, -78, z, 7.91, 196.845, 9.012, .915)
      if (mid) {
        t.pipe(brass, [u + 2.1, -181, z + 4.17], [u + 2.1, 19.63, z + 4.17], 1.586, fine ? 12 : 7)
        box(d.service, u, -159, z, 11.528, 35.412, 17.156, 1.732)
      }
    }
    box(ink, u, -188, -788, 9.317, 20.33, 212.479, 1.123)
    if (mid) box(amber, u, -188, -681.148, 6.464, 8.931, 2.171)
  }
  slab(d, [x, -171.37, 57, 14.059, 2.083], -677, -671.48, d.hull, 1.02)
  legend(d, 'LIFT', x, -171.37, -671.46, 28.61, 8.27, shade)
  for (const s of sides) inspection(d, x + s * 21.07, -171.37, -671.48, 6.24)
  for (const [i, z] of [-869, -813, -734].entries()) for (const s of sides)
    pallet(d, x + (i === 1 ? 19 : 11) * s, -167, z, i === 1 ? trace : d.hull, s > 0)
}
