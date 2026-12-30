import type { PortTheme } from '../../berths/reserve'
import type { Capital, Ward } from '../../urban/chart'
import { roll, routeKey } from '../mobility/abrasion/places.ts'

// District membership is fixed by the survey. Filtering one distant ward
// out of view must never change the use or appearance of its neighbours.
type District = { line: number; purpose: number; mode: number }
const regions = new WeakMap<Capital, WeakMap<Ward, District>>()
function district(city: Capital, w: Ward) {
  let map = regions.get(city)
  if (!map) {
    map = new WeakMap()
    for (const [line, first, count, , purpose, mode] of city.districts ?? []) {
      const group = { line, purpose, mode }
      for (let i = first; i < first + count; i++) {
        if (city.wards[i]) map.set(city.wards[i], group)
      }
    }
    regions.set(city, map)
  }
  return map.get(w)
}

export function conditions(theme: PortTheme, city: Capital, w: Ward) {
  const [x, z, , , , , , , , , use, packed] = w
  const zone = district(city, w)
  const [gx, gz] = city.gate ?? [0, 0]
  const distance = Math.hypot(x - gx, z - gz)
  const sector = routeKey(Math.floor(x / 781), Math.floor(z / 781))
  const key = (Math.floor(packed / 4) ^ routeKey(x, z)) >>> 0
  const yard = zone?.mode === 3 || zone?.purpose === 5 || zone?.purpose === 7
  const satellite = !!zone && zone.line > 0
  const managed = zone?.purpose === 1 || zone?.purpose === 2 || !!(packed & 2)
  // A laboratory campus and the transfer core have more maintenance
  // cover than an isolated freight yard. Share age across adjacent blocks
  // but allow individual leases to be renewed. Frost's sealed walkways
  // receive removable heat and brine trays, never tags or loose refuse.
  const outskirts = satellite || distance > (theme === 'badlands' ? 4700 : 7100)
  const local = .67 * roll(sector, 6) + .33 * roll(key, 15)
  const freight = yard || use === 7 || use === 11
  const salt = theme === 'ice'
  const dry = theme === 'badlands'
  const pressure = (dry ? .23 : .035) + (freight ? .22 : 0) + (outskirts ? .18 : 0)
    + .52 * (local - .38) - (managed ? .21 : 0)
  const wear = salt || distance < 1120 ? 0 : Math.min(1, Math.max(0, pressure))
  return { key, freight, managed, satellite, outskirts, wear, salt, dry, distance }
}

export type Block = ReturnType<typeof conditions>
