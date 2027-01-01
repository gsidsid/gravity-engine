import { coupeLamps } from '../../citykit/mobility/workshop/coupePlan'
import { chassis } from '../../citykit/mobility/workshop/identity'
import { campLamps } from './bodyworkCampFrame'
import { lamps } from './schedule'

// One optical drawing for the visible far lenses, their haze and the
// diffuse pools on wet pavement. The latter use the common axle gauge,
// while the source is on the actual die for each head and stop lamp.
function aperture(slot: number, frontX: number, frontY: number, stopX: number, stopY: number,
  span: number, guide = false, chart: readonly number[] = lamps[chassis(slot)]) {
  const [gap, h, front, back] = chart
  // A lit strip's horizontal variance is span²/12. The soft core uses
  // radius²/2. Keep the short lenses above the 130 mm point-marker mode.
  return { gap, h, front, back, headX: frontX, headY: frontY, stopX, stopY, span, guide,
    radius: Math.max(.131, span / Math.sqrt(6)) }
}

const ito = aperture(1, .653, .626, .653, .626, .093)
const tug = aperture(2, .677, .688, .690, .681, .371)
const strip = (id: number) => aperture(id, .552, .594, .552, .594, .37, true)
export const roadLights = [
  aperture(0, .552, .6328, .552, .618, .37, true),
  ito, tug,
  aperture(3, .6425, .6875, .679, .739, .422),
  aperture(4, .552, .6685, .552, .611, .37, true),
  aperture(5, .714, .712, .714, .651, .366),
  ito, tug,
  aperture(8, .665, .634, .637, .716, .294),
  aperture(9, .5435, .658, .5825, .732, .321),
  strip(10), strip(11),
  aperture(12, .526, .711, .634, .565, .108),
  aperture(13, .6395, .642, .6395, .642, .493),
  aperture(14, .550, .7646, .7355, .7815, .219),
  aperture(15, .696, .7345, .666, .6885, .139),
  aperture(16, .6395, .661, .6975, .676, .319),
  aperture(17, .552, .594, .552, .605, .43, true, coupeLamps),
]

// Regional slots 6 and 7 belong to camp trucks, never municipal variants.
export const regionalLights = roadLights.slice(0, 6).concat(
  campLamps.map(([x, y], i) => aperture(i, x, y, x, y, .100, false, campLamps[i])),
)
