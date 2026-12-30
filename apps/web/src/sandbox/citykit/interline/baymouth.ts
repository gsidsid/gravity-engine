import { type Bay, alloy, guide, glow } from './bayframe'
import { ash, boot, hands, ochre, steel, tar, tie } from './section'

// The municipal tunnel keeps a full 8 m vehicle inside the station
// while it transfers to the local route. X=-34 is the grade-only limit.
export function bayMouth(d: Bay, through = false) {
  const { p, block, ground, lanes, floor, narrow, mid, fine, edge } = d
  const width = narrow ? 6.488 : 13.78
  const y = ground
  floor(tar, -34, -21, y, -width, width)
  block(d.body, -27.135, y + 5.761, 0, 13.674, 1.437, 2 * width + 3.041, .417)
  if (!through) block(p.frame, -33.94, y + 2.622, 0, .12, 5.244, 2 * width + 2.166)
  for (const s of hands) {
    block(p.frame, -27.179, y + 2.736, (width + .445) * s, 13.397, 5.472, 1.461, .217)
    block(d.body, -21.363, y + 2.971, (edge - .128) * s, 2.874, 5.942, 3.507, .427)
  }
  for (const z of lanes) {
    if (!through) block(boot, -33.869, y + 2.274, z, .101, 4.548, 4.889)
    if (!mid) continue
    if (through) {
      // At a belt junction the pocket stays in the ceiling, leaving
      // the full width of each lane open down to its asphalt seam.
      block(boot, -33.52, y + 4.985, z, .73, .27, 4.76)
      block(z > 0 ? guide : glow, -33.861, y + 4.971, z, .131, .12, 3.961)
    } else {
      block(alloy, -33.822, y + 2.303, z, .069, 4.471, 4.611)
      block(z > 0 ? guide : glow, -33.783, y + 2.997, z, .052, .136, 4.014)
    }
    for (const s of hands)
      block(z > 0 ? ash : ochre, -27.39, y + .014, z + s * 1.964, 12.86, .028, .136)
    if (!fine) continue
    if (!through) for (let i = 0; i < 7; i++)
      block(tie, -33.786, y + .523 + i * .54, z, .041, .064, 4.396)
    for (const x of [-29.738, -23.299]) {
      block(steel, x, y + 4.989, z, .614, .358, 4.318)
      block(guide, x, y + 4.807, z, .164, .068, 3.623)
    }
  }
}
