import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import type { Streets } from '../../urban/batches'
import { buildingWorks } from '../fabric/surfaces'
import { shop } from './shop'
import { blocks, sanctuary, winch, bastion, optic } from './plant'
import { traffic } from './circle'
import { apron } from './apron'
import { returns } from './returns'
import type { Plaza } from './survey'
import type { Brand } from './plan'

export function drawProjector(g: Works, theme: PortTheme, id: Brand, lod: number) {
  // Share a single mesh. Only architectural faces acquire the metric
  // climate chart. The street deck, vehicles and iris keep their own UVs.
  const street = shop(g, theme, id, lod)
  const q = { ...street, t: buildingWorks(g, theme).g }
  blocks(q,street)
  traffic(street)
  apron(street)
  if (id === 'serevin') sanctuary(q)
  else if (id === 'tenrib') winch(q)
  else bastion(q)
  returns(q)
  optic(street)
}

/** Stream a complete machine and transfer deck in a single handoff.
 * The optical volume itself belongs to the media pass. */
export function projectorDraw(streets: Streets, theme: PortTheme, sites: readonly Plaza[]) {
  const model = (p: Plaza, level: number) =>
    streets.part('projector exchange '+p.id+'/'+level, g => drawProjector(g,theme,p.id,level))
  for (const p of sites) model(p, 0)
  return (p: Plaza, distance: number) => {
    const ready = (i: number) => {
      const k=model(p,i)
      return streets.request(k,distance+i*6) && k
    }
    const k=(distance<246 && ready(2)) || (distance<1370 && ready(1)) || model(p,0)
    streets.stand(k,p.x,p.base,p.z,p.c,p.s)
  }
}
