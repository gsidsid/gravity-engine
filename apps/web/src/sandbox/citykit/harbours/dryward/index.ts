import type { Book } from '../plan'
import { beamZ, bridge, east, fitting as fittingPlan, foundations, hoist, northLock,
  rolling, shell, southLock, station, support, transfer, west } from './map'
import { foot, stationHall } from './lower'
import { crossing, tower } from './bridge'
import { dryDock, supply } from './decks'
import { section, winch } from './cradle'
import { charge, dispatch, fitting, terminal } from './shops'

// The approach remains open between the two elevated arms. Only the
// cross-travel crane spans the rear. Split contracts let the renderer
// discard a pier or a winch independently of a kilometre-long quay.
export function dryward(book: Book) {
  for (const [i, [x, z]] of foundations.entries())
    book('copper caisson ' + (i + 1), support(x, z), d => foot(d, x, z))
  book('copper interchange', station, stationHall)
  book('copper fitting pit', west, dryDock)
  book('copper billet yard', east, supply)
  book('fitting headstock', [...fittingPlan.slice(0, 5), ...fittingPlan.slice(7)], fitting)
  book('keel dispatch', fittingPlan.slice(5, 7), dispatch)
  book('transfer lifts', transfer, terminal)
  book('billet store', rolling, charge)
  book('keel side hoist', northLock, d => tower(d, true))
  book('plate side hoist', southLock, d => tower(d, false))
  for (const z of beamZ)
    book(z < -2230 ? 'inland runway' : 'approach runway', bridge(z), d => crossing(d, z))
  book('rib trolley', hoist, winch)
  book('pressure bulkhead', shell, section)
}
