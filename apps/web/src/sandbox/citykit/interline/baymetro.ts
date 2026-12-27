import { type Bay, alloy, glow, guide, pearl } from './bayframe'
import { boot, hands, ochre, rim, steel, tie } from './section'
import { label, legend } from '../../port/legends'

const start = -8.136
const center = (start + 21) * .5
const span = 21 - start
const level = -14

// The head car lands opposite the side lifts. The remaining consist
// continues back into the approach gallery beyond the bearing plane.
export function passenger(d: Bay) {
  const { post, block, t, body, p, cold, dry, mid, fine, ground, trim, skin } = d
  block(body, -8.158, -10.144, 0, .971, 14.276, 28.931, .218)
  block(p.frame, center, -5.9095, 0, span, 1.315, 29.384)
  block(tie, center, -15.8815, 0, span, 2.863, 25.684)
  block(body, center, -17.462, 0, span, .622, 24.141)
  for (const s of hands) {
    const z = s * 8
    // Per-way motor, contact lands and platform threshold share the
    // same rail head, gauge and X station as the incoming line.
    block(alloy, center, -14.339, z, span, .31, 1.497)
    block(steel, center, -14.176, z, span, .148, .614)
    for (const q of hands) block(rim, center, level - .225, z + q * 2.08, span, .45, .44)
    skin(body, start, s * 12.842, -17.773, s * 14.953, -15.662, [0, -1, s])
    skin(p.frame, start, s * 12.071, -17.773, s * 12.842, -17.773, [0, -1, 0])
    block(boot, -7.474, -12.218, z, 1.386, 4.686, 8.267, .263)
    block(trim, -6.814, -11.537, z, .369, 2.172, 6.891, .217)
    block(glow, -6.625, -11.363, z, .183, .323, 5.998)
    // Public deck and enclosed banks. The lower corridor leaves the
    // lift in +X on the far side of the main pier, away from the cars.
    block(p.frame, center, -15.428, 16.264 * s, span, 2.844, 6.951)
    // The entry lip on the 22 m coach is 2.7225 m from track centre.
    // Set the platform 87.5 mm clear at exactly the +1.35 m door sill.
    // The raised centre apron links both lifts without a step. Shallow
    // runs at either end descend to the flanking service passages.
    block(alloy, center, -13.398, s * 12.211, span, 1.496, 2.802)
    block(steel, 5.424, -13.41, s * 15.6975, 9.256, 1.52, 4.171)
    for (const x of [-3.511, 14.391]) for (let j = 0; j < 8; j++) {
      const h = .15 * (8 - j)
      block(j % 2 ? alloy : p.rib, x, -14.073 + h / 2, s * (13.728 + j * .35),
        4.13, h + .146, .35)
    }
    for (const x of [.076, 10.724]) {
      block(boot, x, -12.663, s * 11.513, 2.752, .073, .337)
      block(guide, x, -12.627, s * 11.511, 2.012, .027, .144)
    }
    block(ochre, center, -12.672, s * 11.059, span, .076, .277)
    post(p.frame, 5.156, s * 20.279, ground, -4.641, 13.639, 5.118, .765)
    block(body, 6.871, -5.885, s * 17.765, 27.816, 2.175, 7.709, .168)
    block(steel, 7.362, ground + .117, s * 19.558, 27.234, .234, 6.72)
    block(body, 7.246, ground + 5.754, s * 19.506, 27.436, 1.413, 6.891, .192)
    block(p.frame, 7.192, ground + 2.672, s * 22.615, 27.532, 5.344, .631)
    // The side structure is ribbed for heat exchange in ice. A deep
    // visor protects the outboard opening on the dry side.
    const height = -ground - 16.419
    for (const x of [-.189, 10.544]) {
      post(body, x, s * 18.412, ground, -4.073, 1.709, 3.239, .453)
      if (mid) post(trim, x, s * 16.808, ground + 4.921, -7.557, .736, .631, .117)
    }
    if (!mid) continue
    for (const x of [2.818, 7.391]) {
      // Platform doors and the street lobby below share the same shafts.
      const w = 3.66
      block(boot, x, -9.808, s * 17.632, w, 5.961, .599, .207)
      for (const q of hands) {
        block(cold ? pearl : p.flank, x + q * .753, -10.264, s * 17.363, 1.46, 4.772, .22)
        block(guide, x + q * 1.577, -10.144, s * 17.311, .085, 4.739, .176)
      }
      block(guide, x, -7.395, s * 17.261, 2.944, .138, .259)
    }
    block(boot, 11.948, ground + 2.651, s * 19.64, .471, 5.058, 4.053)
    block(p.rib, 12.19, ground + 2.432, s * 19.64, .229, 4.764, 3.697)
    block(guide, 12.298, ground + 2.457, s * 19.64, .217, 4.383, .132)
    block(tie, 20.594, ground + 5.828, s * 19.639, .576, 1.122, 5.565)
    legend(t, label.transit, [20.914, ground + 5.824, s * 19.639], 4.483, .896, .73, [0, 0, -1])
    for (const v of [-.456, .456])
      block(steel, 20.902, ground + 5.824 + v, s * 19.639, .116, .046, 4.674)
    const count = Math.ceil(height / (cold ? 27 : 39))
    for (let i = 0; i < count; i++) {
      const y = ground + 4.676 + (i + .5) * height / count
      block(p.rib, 5.131, y, s * 17.328, 11.178, cold ? 3.081 : 1.522, 1.014)
      block(alloy, 5.132, y - .291, s * 16.821, 8.817, .561, .674)
    }
    if (dry) block(trim, 6.239, -7.246, s * 20.184, 24.614, 1.968, 2.197, .226)
    if (!fine) continue
    for (let j = 0; j < 9; j++) {
      const x = -6.914 + 3.197 * j
      block(tie, x, -12.663, s * 12.586, .083, .048, 1.398)
      block(boot, x, -6.683, s * 12.632, 2.889, .299, .918)
      block(guide, x, -6.845, s * 12.632, 2.313, .079, .388)
      for (const q of hands) {
        const u = z + q * 2.299
        block(tie, x, -14.381, u, .492, .199, .631)
        block(steel, x, -14.296, u + .237 * q, .21, .119, .169)
      }
    }
  }
}
