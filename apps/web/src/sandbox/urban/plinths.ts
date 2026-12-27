import type { PortTheme } from '../berths/reserve'
import type { Works } from '../port/kit'
import { building } from './vaults/station'
import { forksAt } from './plinths/frame'
import { arcade } from './plinths/arcade'
import { exchange, relay } from './plinths/exchange'
import { gate } from './plinths/gate'

// Bearings extend down from a pair of 7 x 8 m sockets on the last
// hanging district. Only the relay can take a second element below it.
const drawings = [arcade, exchange, gate, relay]
export function plinth(g: Works, theme: PortTheme, style: number, lod: number) {
  const b = building(g, theme, style, lod)
  forksAt(b)
  drawings[style](b)
}
