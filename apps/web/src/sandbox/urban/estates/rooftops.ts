// The roof has its own programme. A narrow tower gets a wind tower
// or protected mast, a deep production floor gets north lights, and a
// housing co-op can put a shade house and growing beds over its court.
import { exchanger } from '../../citykit/crown/exchanger'
import { serviceDeck } from '../../citykit/crown/deck'
import { garden } from '../../citykit/crown/collector'
import { windtower } from '../../citykit/crown/signal'
import type { Drawing } from './drawing'
import type { Crown } from './sections'
import type { Plot } from '../../citykit/crown/shop'
import { lightwell } from '../../citykit/crown/lightwell'

// The lowest nursery is a 1.24 m strip of glass on the Orchard. A taller
// general threshold here would quietly substitute a pavilion in its place.
export function rooftop(site: Drawing, frame: Plot, h: number, kind: Crown) {
  const minimum = kind === 'nursery' ? 1.2 : kind === 'condenser' ? 1.5 : 1.6
  if (h < minimum || frame.length < 5.8 || frame.width < 3.5) return false
  if (kind === 'pavilion') return serviceDeck(site, frame, h)
  if (kind === 'signal' || kind === 'belfry') windtower(site, frame, h, kind === 'signal')
  else if (kind === 'screens' || kind === 'condenser') exchanger(site, frame, h, kind === 'screens')
  else if (kind === 'pergola' || kind === 'collector') garden(site, frame, h, kind === 'collector')
  else if (
    kind === 'sawtooth' || kind === 'nursery' || kind === 'clerestory' ||
    kind === 'ribbon' || kind === 'sunroom'
  ) lightwell(site, frame, h, kind)
  else return false
  return true
}
