import type { Book } from '../plan'
import { western, assembly } from './assembly'
import { eastern, carriage } from './carriage'
import { west, east, westSolids, eastSolids } from './bearings'

// The dispatch and rail blocks are timed independently of their bearings
// so entering a lower service route does not stream an entire upper hall.
export function lofts(book:Book) {
  book('carrier springing',westSolids,west)
  book('high assembly hall',western,assembly)
  book('rail springing',eastSolids,east)
  book('east city line',eastern,carriage)
}
