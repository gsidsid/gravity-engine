import type { PortTheme } from '../berths/reserve'
import type { Works } from '../port/kit'
import { address, block, down, face } from './stacks/frame'
import { elevation } from './stacks/elevation'
import { brackets } from './stacks/braces'
import { roof } from './stacks/roof'
import { lobby } from './stacks/lobby'

// All three drawings use the same bearing floors, slopes and equipment
// ridgelines. A streamed replacement can be made in a single mesh swap.
export function stack(g: Works, theme: PortTheme, index: number, lod: number) {
  const site = address(g, theme, index, lod)
  for (const mass of site.masses) {
    const b = block(site, mass)
    const low = b.ring(b.lo),
      high = b.ring(b.head)
    for (let k = 0; k < low.length; k++) {
      const j = (k + 1) % low.length
      elevation(face(b, low[k], low[j], high[k], high[j]))
    }
    if (b.lo > site.base) g.g.face(b.at(b.lo), site.eaves, down)
    brackets(b)
    roof(b)
  }
  // Room identities depend on the glazing order, so detail the street last.
  lobby(site)
}
