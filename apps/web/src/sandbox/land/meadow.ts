import { globe } from '../simulation/body.ts'
import { seatOf } from '../simulation/stations.ts'
import type { Place } from '../simulation/worlds.ts'

// All five fields, including their 3/5 and 4/5 turns, advance whole cells
// over this interval. Splitting off these blocks before converting to f32
// keeps centimetre detail even on the other side of the planet.
export const fieldBlock = 15_360
export const fieldScale = 1.36

export function meadowFrame(place?: Place, northSummer = 1) {
  const { east, north, up } = seatOf(place)
  function project(sign: number) {
    // Only the near hemisphere and a narrow overlap are ever drawn.
    // Bound the unused projection even when the chart is at its antipode.
    const scale = fieldScale * globe.radius_m / Math.max(.5, 1 + sign * up[2])
    const xy = sign > 0 ? [up[0], up[1]] : [-up[1], up[0]]
    const metres = xy.map(v => v * scale)
    const blocks = metres.map(v => Math.round(v / fieldBlock))
    return [...metres.map((v, i) => v - blocks[i] * fieldBlock), ...blocks]
  }
  return {
    fieldEast: [...east, northSummer],
    fieldSouth: [...north.map(v => -v), 0],
    fieldNorthPole: project(1),
    fieldSouthPole: project(-1),
  }
}
