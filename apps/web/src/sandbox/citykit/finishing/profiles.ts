import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { finishedWorks } from '../surface.ts'
import { outline } from './outline.ts'
import { roofPlant, type RoofProfile } from './roofs.ts'
import { furniture, type FurnitureProfile } from './furniture.ts'
import { planting, type GardenProfile } from './planting.ts'
import { markets, type MarketProfile } from './markets.ts'
import { traffic, type TrafficProfile } from './traffic.ts'
import { utilities, type UtilityProfile } from './utility.ts'

export type StreetProfile=RoofProfile|FurnitureProfile|GardenProfile|MarketProfile|TrafficProfile|UtilityProfile

/** Normalized distant representations. Keep the real item's role, access
 * opening and wheel arrangement while close hardware streams. A survey
 * stretches only an outline, never a complete drawing of a building. */
export function streetProfile(w:Works,theme:PortTheme,type:StreetProfile,p:Parameters<typeof outline>[2]){
  const a=outline(finishedWorks(w,theme,'street-'+type),theme,p)
  switch(type) {
    case 'relay':case 'exhaust':case 'beacon':case 'vent':case 'cistern':
    case 'collector':case 'rail':case 'pump':
      return roofPlant(a,type)
    case 'bin':case 'return':case 'bench':case 'table':case 'counter':
    case 'post':case 'clock':case 'machine':case 'drum':
      return furniture(a,type)
    case 'tree':case 'shade':case 'shade-fork':case 'garden':case 'trellis':case 'nursery':
      return planting(a,type)
    case 'shop':case 'repair':case 'stall':case 'shelf':case 'court':
    case 'forum':case 'instrument':
      return markets(a,type)
    case 'wheel':case 'trike':case 'cycle':case 'tug':case 'pod':
    case 'rack':case 'cart':
      return traffic(a,type)
    default:return utilities(a,type)
  }
}
