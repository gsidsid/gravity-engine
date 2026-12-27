import type { Yard } from './framing'
import { transfer } from '../../../citykit/transfer/index'

// The positive wing inherits the departures slab, gate positions and
// central connection. Every drawing carries the same portal and stand.
export function vault(d: Yard, u: number) {
  transfer(d.g, d.theme, d.lod, u)
}
