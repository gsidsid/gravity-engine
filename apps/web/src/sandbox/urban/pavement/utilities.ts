import type { PortTheme } from '../../berths/reserve'
import { octagon } from '../../frontage/inlay'
import { finish } from '../../frontage/stock'
import { course } from './finish'
import type { Lines } from './lines'
import { across, hands, mix, type Paint, way } from './surface'

// Flush street cabinets on the service side of the clear walk. The
// detector lead in the road kerf ends inside its removable lid. Other
// corners serve the local civil works, with different exposed hardware.
export function service(
  d: Lines,
  p: Paint,
  theme: PortTheme,
  inbound: boolean,
  street: number,
  major: boolean,
) {
  if (street < way + 1.88) return
  const x = inbound ? 14.84 : major ? 11.15 : 16.45
  const z = way + 0.76
  const width = inbound ? 0.488 : theme === 'ice' ? 0.793 : 0.91
  const lip = mix(p.trim, p.paver, 0.61)
  const frame = mix(p.track, p.walk, 0.37)
  if (street > way + 2.46) {
    // Guide studs turn along the open pedestrian apron at the corner.
    // Stop short of the signage bank and the traffic-signal pedestal.
    d.stroke([across, way + 1.97], [9.25, way + 1.97], 0.206, p.trim, course.stud)
    d.stroke([9.25, way + 1.97], [9.86, way + 1.97], 0.526, p.trim, course.stud)
  }
  if (inbound) d.stroke([x, way], [x, z], 0.052, mix(p.asphalt, p.seam, 0.89), course.traffic)
  d.cut(octagon(x, z, width, 0.376, 0.092), p.seam, finish.plate)
  d.cut(octagon(x, z, width - 0.031, 0.345, 0.079), frame, finish.extrusion)
  if (inbound) {
    d.cut(octagon(x, z, 0.389, 0.283, 0.044), mix(p.dye[2], p.seam, 0.29), finish.refractory)
    d.stroke([x - 0.385, z + 0.195], [x + 0.382, z + 0.195], 0.026, lip, finish.machined)
    for (const k of hands)
      d.stroke([x + k * 0.29, z - 0.115], [x + k * 0.29, z + 0.03], 0.044, p.seam, finish.plate)
    return
  }
  if (theme === 'ice') {
    // Interlocked supply and return. A clear diagonal distinguishes
    // the hot branch even when the marker dye has weathered.
    for (const k of hands) {
      const q = x + k * 0.358
      d.cut(octagon(q, z, 0.291, 0.276, 0.048), k === 1 ? p.dye[2] : p.dye[3], finish.extrusion)
      d.stroke(
        [q - 0.134 * k, z - 0.164],
        [q + 0.134 * k, z + 0.164],
        0.071,
        k === 1 ? p.paint : p.trim,
      )
    }
  } else if (theme === 'badlands') {
    // A shallow settling basket with a hinged, ribbed screen.
    d.stroke([x - 0.744, z], [x + 0.46, z], 0.513, p.seam, finish.drainage)
    d.stroke([x + 0.64, z - 0.19], [x + 0.64, z + 0.19], 0.098, lip, finish.extrusion)
    d.stroke([x - 0.759, z + 0.215], [x + 0.53, z + 0.215], 0.066, lip, finish.machined)
  } else {
    // Two grate bays protect a shared stormwater interceptor.
    for (const k of hands)
      d.stroke([x + k * 0.048, z], [x + k * 0.783, z], 0.552, p.seam, finish.drainage)
    d.stroke([x, z - 0.28], [x, z + 0.28], 0.044, lip, finish.machined)
  }
}
