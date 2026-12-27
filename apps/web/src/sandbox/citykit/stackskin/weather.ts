import type { Face, Opening } from '../../urban/estates/elevation'
import { rainRooms } from './rainRooms'
import { iceRooms } from './iceRooms'
import { sunRooms } from './sunRooms'

export type { Face as WeatherFace, Opening as WeatherOpening } from '../../urban/estates/elevation'

// The returns at either end and the two sides of the services shaft
// carry the same load at every distance. A narrow or leased street wall
// retains the building's own canopy. Do not carry fittings onto a rear
// return or a blank party wall.
export function weatherRooms(f: Face, o: Opening, bearings?: number[]) {
  if (!f.home || !f.front || f.n[2] < .999 || !bearings || bearings.length < 4) return false
  const build = f.site.cold ? iceRooms : f.site.hot ? sunRooms : rainRooms
  return build(f, o, bearings)
}
