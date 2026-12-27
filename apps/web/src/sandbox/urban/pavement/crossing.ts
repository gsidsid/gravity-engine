import { finish } from '../../frontage/stock'
import type { Works } from '../../port/kit'
import { ladder, stopWear } from '../../citykit/kerbs/ladder'
import { course, lay } from './finish'
import { Lines } from './lines'
import { across, hands, mix, type Paint, stop, way } from './surface'

// The promenade goes straight through the intersection. A single ladder
// connects the two detectable-warning pads; the break down its centre
// separates foot traffic. The broad bars keep a constant width in metres.
export function crossing(g: Works, p: Paint) {
  ladder(g, p)
  for (const s of hands) {
    // Place the loop and the stop line in the incoming lane only.
    const d = new Lines(
      [
        [across, -way],
        [stop, -way],
        [stop, way],
        [across, way],
      ],
      p.asphalt,
    )
    d.cells[0].treatment = course.traffic
    for (const z of hands) {
      d.stroke([across, z * 5.92], [stop, z * 5.92], 0.3, p.seam, finish.drainage)
      d.stroke([across, z * 5.57], [stop, z * 5.57], 0.169, p.paint)
    }
    d.stroke([across + 0.21, -5.31], [across + 0.21, 5.31], 0.146, p.trim)
    d.stroke([12.09, -5.29], [12.09, -0.24], 0.39, p.paint)
    d.stroke([11.76, -5.29], [11.76, -0.24], 0.084, p.trim)
    for (const z of [-4.88, -0.68]) {
      d.stroke([across + 0.54, z], [across + 1.41, z], 0.197, p.caution, finish.guide)
    }
    // A pair of survey bars on the entry side protects the line of
    // the detector saw cut. Both lie outside the polished wheel paths.
    for (const z of [-4.86, -.74]) {
      d.stroke([9.71, z], [10.97, z], .213, p.seam, finish.drainage)
      for (const x of [9.83, 10.54])
        d.stroke([x, z], [x + .306, z], .148, p.trim, finish.paint)
    }
    stopWear(d, p)
    lay(g, d, s, s)
  }
}

// A narrow kerf loop at the approach plus the two lines in the tarmac
// that feed its detector. Keep clear of the forward vehicle axles.
export function detector(d: Lines, p: Paint) {
  const tint = mix(p.asphalt, p.seam, 0.89)
  d.stroke([14.84, -way], [14.84, -3.75], 0.052, tint, course.traffic)
  for (const x of [13.59, 16.09]) d.stroke([x, -3.75], [x, -1.09], 0.046, tint, course.traffic)
  for (const z of [-3.75, -1.09]) d.stroke([13.567, z], [16.113, z], 0.046, tint, course.traffic)
}

// Flush, long retroreflective direction arrow. Its measured dimensions
// leave the compacted tracks and avoid the queue beside a lift.
export function turn(d: Lines, p: Paint, at: number, hand: number) {
  const z = hand * 2.35
  const ink = mix(p.paint, p.asphalt, 0.17)
  const point = at + hand * 2.47,
    neck = at + hand * 0.17,
    end = at - hand * 2.35
  d.cut(
    [
      [point, z],
      [neck, z - 0.713],
      [neck, z + 0.713],
    ],
    ink,
  )
  d.stroke([neck, z], [end, z], 0.322, ink)
  // Two short overrun bars are set across the shank. They retain
  // a dark pocket without introducing a second layer over the arrow.
  const bar = at - hand * 1.52
  for (const a of hands)
    d.stroke([bar, z + a * .234], [bar, z + a * .537], .154, p.trim, finish.paint)
  d.stroke([end - hand * 0.27, z], [end - hand * 0.56, z], 0.322, p.trim)
}
