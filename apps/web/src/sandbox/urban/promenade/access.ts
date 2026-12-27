import type { Address } from '../chart'
import type { Footprint } from '../pavement/survey'

const cos = [1, 0, -1, 0]
const sin = [0, 1, 0, -1]

// The adjoining sidewalk can run along either street. Keep the front
// landing and both mouths of glazed passages free of fixtures and queues.
export function frontage(
  homes: Footprint[],
  doors: Footprint[],
  [x, z, a, b, , family, , turn]: Address,
) {
  const aisle = turn % 2 !== 0
  homes.push({ x, z, u: aisle ? b : a, v: aisle ? a : b })
  const door = (t: number) =>
    doors.push({
      x: x + sin[t] * (b + 2.4),
      z: z + cos[t] * (b + 2.4),
      u: aisle ? 2.4 : 3.68,
      v: aisle ? 3.68 : 2.4,
    })
  door(turn)
  if (family >= 90 && family < 102) door((turn + 2) % 4)
}
