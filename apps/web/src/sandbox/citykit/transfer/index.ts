import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { plan, signed } from './plan'
import { abutment, pressureSpine } from './piers'
import { operations } from './dispatch'
import { portal } from './portal'
import { stand } from './stand'
import { shoulders } from './shoulders'
import { plant } from './plant'
import { towers } from './towers'

/** Local to the positive terminal wing, in metres above its slab. */
export function transfer(g: Works, theme: PortTheme, lod: number, halfWidth: number) {
  const d = plan(g, theme, lod, halfWidth)
  for (const p of d.portals) {
    portal(d, p)
    operations(d, p)
    stand(d, p)
    shoulders(d, p)
  }
  if (d.ice) pressureSpine(d)
  for (const side of signed) {
    const q = abutment(d, side)
    towers(d, q)
    plant(d, q)
  }
}
