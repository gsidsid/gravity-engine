import type { Yard } from '../../urban/admiralty/works'
import reservations from '../../urban/admiralty/apron/clearance.json' with { type: 'json' }
import { unit } from './work'
import { water } from './water'
import { station } from './shelter'

// The collision survey owns both reservations and the apron datum.
export function response(d:Yard) {
  const bay=unit(d,reservations[19],0)
  station(bay)
  water(unit(d,reservations[20],1))
}
