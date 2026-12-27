import { walkingLanes } from '../../citykit/kerbs/walk'
import { octagon, type Plan } from '../../frontage/inlay'
import { Lines as Inlay } from './lines'
import { finish } from '../../frontage/stock'
import type { Works } from '../../port/kit'
import { way, across, hands, mix, stop, type Paint } from './surface'
import { pocket } from './sections'
import { course, lay } from './finish'
import { crossing, detector, turn } from './crossing'
import { mouths, spans, type Gap } from './loading'
import type { Footprint } from './survey'

// Draw one approach from the crosswalk toward its actual end. The other
// half of the road is rotated 180 degrees, including its queue lane.
function transfer(d: Inlay, p: Paint, u: number, link: number) {
  const end = u - (link ? 13.4 : 0)
  const centre = end - 10.18
  d.cut(octagon(centre, 0, 9.41, 5.93, 0.88), p.seam, finish.drainage)
  d.cut(octagon(centre, 0, 9.09, 5.61, 0.79), p.trim)
  d.cut(octagon(centre, 0, 8.77, 5.27, 0.58), mix(p.track, p.paver, 0.36), finish.refractory)
  // Wheel locks below the service positions, safety hatching only on
  // the entry side. The two shutters gather at the centre of the bed.
  d.stroke([centre - 8.77, 0], [centre + 8.77, 0], 0.115, p.seam, finish.drainage)
  for (const s of hands) {
    d.stroke([centre - 6.51, s * 4.86], [centre + 7.66, s * 4.86], 0.321, p.seam, finish.drainage)
    d.stroke([centre - 3.33, s * 4.86], [centre + 0.51, s * 4.86], 0.124, p.caution, finish.signal)
    for (const b of [-0.88, 0.88]) {
      const z = s * (2.35 + b)
      d.stroke([centre - 2.33, z], [centre + 3.96, z], 0.29, p.track, finish.drainage)
    }
    d.stroke([centre + 5.71, s * 0.54], [centre + 5.71, s * 4.09], 0.244, p.paint)
  }
  for (let i = -4; i <= 4; i++)
    d.stroke([centre - 8.03, i * 1.055 + 0.39], [centre - 6.9, i * 1.055 - 0.23], 0.37, p.trim)
  if (!link) return
  // A pedestrian gallery behind the lift needs a separate clear path.
  // Both edges feed the promenade from behind the queue pocket.
  d.cut(
    [
      [end - 0.39, -way],
      [u, -way],
      [u, way],
      [end - 0.39, way],
    ],
    p.walk,
    finish.nonslip,
  )
  for (const s of hands) {
    d.stroke([end + 1.51, s * 3.77], [u, s * 3.77], 0.47, p.dye[1])
    d.stroke([end + 2.51, s * 3.77], [end + 4.36, s * 3.77], 0.125, p.lamp, finish.guide)
  }
}

function approach(
  g: Works,
  p: Paint,
  dir: number,
  u: number,
  link: number,
  main: boolean,
  lots: readonly Footprint[],
) {
  const d = new Inlay(
    [
      [stop, -way],
      [u, -way],
      [u, way],
      [stop, way],
    ],
    p.asphalt,
  )
  d.cells[0].treatment = course.traffic
  const through = link === 2
  const end = u - pocket(link)
  const length = through ? u - 14.36 : end
  const edge = through ? u : length
  const queue = mouths(lots, dir, dir)
  // Stop distance is measured to the vehicle pivot. Leave room for
  // the nose of the longest tug before the give-way line.
  for (const s of hands) {
    d.stroke([stop, s * 5.92], [length, s * 5.92], 0.3, p.seam, finish.drainage)
    const gaps = s > 0 ? queue : mouths(lots, dir, -dir)
    spans(stop, length, gaps, (a, b) => d.stroke([a, s * 5.57], [b, s * 5.57], 0.169, p.paint))
    d.stroke([14.08, s * 0.133], [edge, s * 0.133], 0.134, p.trim)
    // Used asphalt has a compacted wheelpath and a darker crown.
    for (const offset of [-0.849, 0.849]) {
      const z = s * (2.35 + offset)
      d.stroke([stop, z], [length, z], 0.57, mix(p.asphalt, p.track, 0.32), course.polish)
    }
    if (through) {
      // Bridge centre stripes lie at 65..200 mm from the crown. The
      // lane opens to four lanes, meeting the matching bridge stripes.
      d.stroke([length, s * 0.766], [u, s * 4.225], 0.115, p.paint)
      // Continuation on the flanking corner begins exactly at z=way.
      mouth(d, p, u, s, gaps)
    }
    for (let x = s < 0 ? 22.9 : 34.4; x < length - 2.2; x += main ? 27.8 : 38.9)
      if (!gaps.some(([a, b]) => x < b && x + 1.438 > a))
        d.stroke([x, s * 5.92], [x + 1.438, s * 5.92], 0.131, x < 32 ? p.caution : p.lamp, finish.guide)
  }
  detector(d, p)
  if (length > 27) turn(d, p, 22.38, -1)
  if (through && length > 48) turn(d, p, length - 11.35, 1)

  if (!through) {
    transfer(d, p, u, link)
    // Mark a finite number of waiting positions on the inbound lane.
    // Larger lorries still have the full turning envelope at the lift.
    const count = Math.min(main ? 4 : 2, Math.floor((end - 21) / 9.41))
    for (let i = 0; i < count; i++) {
      const x = end - 2 - i * 9.41
      d.stroke([x, 0.58], [x, 1.59], 0.173, p.trim)
      d.stroke([x, 3.17], [x, 4.18], 0.173, p.trim)
      d.stroke([x, 4.18], [x - 2.32, 4.18], 0.173, p.trim)
      spans(x - 1.46, x, queue, (a, b) =>
        d.stroke([a, 5.92], [b, 5.92], 0.127, i ? p.trim : p.caution, i ? finish.paint : finish.signal),
      )
    }
    if (count > 0) d.stroke([end - 0.57, 0.29], [end - 0.57, 4.96], 0.28, p.paint)
  }
  lay(g, d, dir, dir)
}

// The shared oblique marking gets cut by each adjoining pavement
// polygon. No offset decal is carried across their joint.
export function mouth(d: Inlay, p: Paint, u: number, side: number, gaps: Gap[] = []) {
  d.cut(
    [
      [u - 14.36, side * 5.72],
      [u, side * 8.94],
      [u, side * 8.75],
      [u - 14.36, side * 5.52],
    ],
    p.seam,
    finish.drainage,
  )
  const line = (x: number) => (8.33 + ((x - u) * (8.33 - 5.57)) / 14.36) * side
  spans(u - 14.36, u, gaps, (a, b) => d.stroke([a, line(a)], [b, line(b)], 0.161, p.paint))
}

export function roads(
  g: Works,
  p: Paint,
  u: number,
  v: number,
  mask: number,
  main: boolean,
  street: number,
  lots: readonly Footprint[] = [],
) {
  g.heatedFloor(() => {
    crossing(g, p)
    for (const dir of hands) {
      const link = (mask >> (dir < 0 ? 2 : 0)) & 3
      approach(g, p, dir, u, link, main, lots)
      const path = (mask >> (dir < 0 ? 6 : 4)) & 3
      const box: Plan[] = [
        [-across, way],
        [across, way],
        [across, v],
        [-across, v],
      ]
      const walk = new Inlay(box, mix(p.walk, p.shade, 0.35))
      walk.cells[0].treatment = finish.nonslip
      // Broad bands of aggregate on the two desire lines. The darker
      // centre runs through the break in the crossing bars. At grade
      // the ribbed leading pad spans both routes, with no step up.
      const open = path ? v : v - 10.52
      for (const k of hands) {
        walk.stroke([4.58 * k, way], [4.58 * k, v], 1.28, p.dye[2], finish.nonslip)
        walk.stroke([3.73 * k, 9.76], [3.73 * k, open], 0.157, p.trim, course.stud)
        walk.cut(
          [
            [k * 0.238, way],
            [k * 3.51, way],
            [k * 3.47, open],
            [k * 0.538, open],
          ],
          mix(p.walk, p.paver, 0.36),
          finish.nonslip,
        )
        walk.stroke(
          [k * 0.238, way + 0.49],
          [k * 5.11, way + 0.49],
          0.64,
          mix(p.trim, p.walk, 0.16),
          course.stud,
        )
        walk.stroke([k * 3.73, 9.76], [k * 3.73, way + 0.81], 0.157, p.trim, course.stud)
        if (street > way + 2.46)
          walk.stroke([k * 3.73, way + 1.97], [k * across, way + 1.97], 0.206, p.trim, course.stud)
        for (let j = k > 0 ? 21.1 : 34.2; j < v - 8; j += 38.9)
          walk.stroke([k * 4.6, j], [k * 4.6, j + 1.07], 0.19, p.lamp, finish.guide)
      }
      walkingLanes(walk, p, open, dir)
      if (!path) {
        walk.cut(octagon(0, v - 4.11, 4.9, 3.79, 0.63), p.track, finish.refractory)
        for (let k = 0; k < 4; k++)
          walk.stroke(
            [-3.78, v - 8.2 - k * 0.54],
            [3.78, v - 8.2 - k * 0.54],
            0.2,
            k === 0 ? p.caution : p.trim,
            k === 0 ? finish.signal : finish.paint,
          )
      }
      lay(g, walk, dir, dir)
    }
  })
}
