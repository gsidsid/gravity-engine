import type { Plan } from '../../frontage/inlay'
import { finish } from '../../frontage/stock'
import type { Lines } from '../../urban/pavement/lines'
import { course } from '../../urban/pavement/finish'
import { hands, mix, palette, way, type Paint } from '../../urban/pavement/surface'

// Leading joint aligns with the central gap in the statutory crossing.
// Braided metal heaters are buried in the polar deck. Alpine drainage
// runs along the length of the slope, while the quarry side has paired
// inspection pads for removing compacted fines.
export function walkingLanes(d: Lines, p: Paint, open: number, direction: number) {
  const ice = p === palette('ice'),
    dry = p === palette('badlands')
  const expansion = mix(p.seam, p.track, 0.24)
  const plate = mix(p.walk, p.paver, 0.5)
  const reach = Math.min(open - 1.48, way + 29)
  if (reach < way + 4) return
  d.stroke(
    [0, way],
    [0, open],
    ice ? 0.218 : dry ? 0.32 : 0.296,
    ice ? p.trim : expansion,
    ice ? finish.extrusion : finish.drainage,
  )
  for (const h of hands) {
    const low = ice ? h * direction < 0 : h > 0
    const first = way + (low ? 1.811 : 3.518)
    const gap = ice ? 5.63 : dry ? 6.202 : 4.742
    for (let x = first, i = 0; x < reach; x += gap, i++) {
      const fall = ice ? 0 : dry ? 0.272 : 0.117
      // Terminate joints exactly at the two wing edges. Extending a seam
      // even slightly into a neighbour would split every adjoining slab.
      const w = i % 3 === 0 ? 0.064 : 0.032
      const start = (z: number): Plan => [h * (0.238 + (0.3 * (z - way)) / (open - way)), z]
      const end = (z: number): Plan => [h * (3.51 - (0.04 * (z - way)) / (open - way)), z]
      d.cut(
        [start(x), end(x + fall), end(x + fall + w), start(x + w)],
        expansion,
        ice ? finish.extrusion : finish.nonslip,
      )
    }
    // Detectable warnings end in three straight guides. Split the
    // leader from the transverse studs so a wheel can turn between
    // them. An unpainted bar remains usable with the lanterns off.
    const guide = h * (low ? 1.26 : 2.43)
    const face = ice ? mix(p.trim, p.walk, .37) : mix(p.shade, p.trim, .57)
    for (const i of [-1, 0, 1]) {
      const u = guide + i * .135
      d.stroke([u, way + .944], [u, first - .18], .065, face, course.stud)
    }
    if (open > way + 9.14) {
      // Direction is relative to the departure bank. The two inlaid
      // chevrons direct opposing foot traffic onto its own side.
      const a = way + 5.42, x = h * 1.89, sign = h * direction
      for (const s of hands) {
        const edge = x + s * .39
        d.cut(
          [
            [x, a + .149 * sign], [edge, a - .241 * sign],
            [edge, a - .404 * sign], [x, a - .014 * sign],
          ],
          p.dye[2],
          finish.nonslip,
        )
      }
    }
    // Flush, directional corner wedges in the walkway. No physical
    // obstruction over the heated plate or in the 10.44 m opening.
    const f = way + 1.237
    if (dry) {
      d.stroke([4.61 * h, way + 0.953], [4.61 * h, f + 0.523], 0.777, expansion, finish.drainage)
      d.stroke([4.61 * h, f + 0.074], [4.61 * h, f + 0.155], 0.73, plate, finish.extrusion)
    } else {
      d.stroke([4.52 * h, f - 0.37], [4.52 * h, f + 0.371], 0.966, plate, finish.nonslip)
      d.stroke(
        [4.127 * h, f],
        [4.91 * h, f],
        0.112,
        ice ? p.caution : p.trim,
        ice ? finish.guide : course.stud,
      )
    }
  }
}
