import { type Yard, ink, rib, sides, zinc } from '../../../urban/admiralty/works'
import { pad, slab, weld } from '../../fabric/armour'
import { stores } from './sling'
import { feeder, suspension } from './bank'
import { type Book, interval } from '../plan'
import { returnWall } from '../reveal'
import { bunkering, oxygenHeader } from './drums'
import { basalt, inspection, nickel, porcelain, receiver, riser, shade, tag, walk } from './plant'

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
    for (const s of sides) suspension(d, -3470 + 24*s, z, s)
    box(ink, -3470, -117.92, z, 57, 6.54, 11.6)
    if (!mid) continue
    for (const y of [-88, -14, 56]) {
      box(shade, -3470, y, z, 63, 8.49, 20.32, 1.1)
      box(d.lip, -3470, y, z + 9.73, 44, 3.741, 2.14)
      if (fine) for (const s of sides)
        t.pipe(zinc, [-3470 + s * 18, y, z + 10.22], [-3470 + s * 18, y, z + 12.872], 1.491, 6)
    }
  }
  for (const s of sides) feeder(d, s)
  walk(d, -3470, -157.16, -600.721, 61)
  tag(d, 'HV', -3418.5, -162, -608, 37, 11.86)
  inspection(d, -3470, -168, -602, 22.93)
}

function fuel(d: Yard) {
  const { box, mid } = d
  const x = -3207
  // Leave the full cylinder of each reel free below its overhanging hood.
  pad(d, x, -166, 162, 482, -84.18, -77.4, 13, d.service, 1.347)
  pad(d, x, -189, 157, 427, -94, -82.32, 10.59, rib, .924)
  slab(d, [x, -86.34, 146.7, 14.625, 3.73], 73.67, 75.247, d.spine, .475, d.lip)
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
    oxygenHeader(d, x, s)
    if (mid) {
      const out = returnWall(d, x + 81*s, -167, s < 0 ? -1 : 1)
      walk(out, 0, -77.21, -2.39, 444)
      for (const z of [-276, -183, -93, 2]) {
        inspection(out, -s*(z+167), -81.17, 0, 13.08)
        box(weld, x + s*76.93, -87.79, z, 8.918, 14.694, 4.863, .881)
      }
    }
  }
  bunkering(d, x)
  walk(d, x, -77.17, 75.95, 126.3)
  tag(d, 'LOX', x, -86.29, 75.247, 28.54, 9.13)
  for (const s of sides) inspection(d, x + s * 40.3, -86.11, 75.247, 15.66)
}
