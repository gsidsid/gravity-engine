import type { Book } from '../plan'
import { western, assembly } from './assembly'
import { eastern, carriage } from './carriage'
import { weatherLegs } from './bearings'

// The dispatch and rail blocks are timed independently of their bearings
// so entering a lower service route does not stream an entire upper hall.
export function lofts(book:Book) {
  weatherLegs(book)
  book('high assembly hall',western,assembly)
  book('east city line',eastern,carriage)
}
