import { perimeter, type Perimeter } from '../simulation/perimeter.ts'
import type { RoadPlan } from '../simulation/roadPlan.ts'
import { decodeSite, supplyPerimeter, urbanStructures, type SitePlan } from '../simulation/sites.ts'

type Drawing = { site: SitePlan; blocks: string; perimeter?: Perimeter }
// A chart replacement can overlap the same city's outgoing survey.
// Share only a live drawing from the very same flight packet. Holding the
// flight's latest observation must not pin a retired city's JS arrays.
const drawings = new WeakMap<RoadPlan,WeakRef<Drawing>>()
export function paving(plan: RoadPlan): Drawing | undefined {
  if (!plan.site || !plan.terrain) return
  const live = drawings.get(plan)?.deref()
  if (live) return live
  const site = decodeSite(plan.site), city = site.capital
  let blocks = site, packed: Perimeter | undefined
  if (city) {
    // Tiny sites need no separate buffer. Keep a JSON path for sparse,
    // outlying or older regions that do not fit the dense perimeter grid.
    if (city.wards.length >= 1024) {
      const estimate = city.wards.length + city.walks.length + (city.galleries?.length??0) + (site.urban?.length??0) + 4096
      packed = perimeter(urbanStructures(site,true),estimate)
    }
    if (packed) {
      supplyPerimeter(site,packed)
      blocks = { ...site, capital:undefined }
    } else {
      blocks = { ...site, capital:{ ...city, houses:[], frontage:[], bearings:[], vaults:[], plinths:[],
        wards:city.wards.map(([x,z,u,v,y,d,c,s,,,use,seed]) => [x,z,u,v,y,d,c,s,0,0,use,seed]) } }
    }
  }
  const drawing = { site, blocks:JSON.stringify(blocks), perimeter:packed }
  if (typeof WeakRef !== 'undefined') drawings.set(plan,new WeakRef(drawing))
  return drawing
}
