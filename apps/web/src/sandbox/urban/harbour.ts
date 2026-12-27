import type { PortTheme } from '../berths/reserve'
import type { Works } from '../port/kit'
import basins from './basins.json' with { type: 'json' }
import { type Wing, construct } from './harbour/shop'
import { berths } from './harbour/berths'
import { control } from './harbour/command'
import { railHall } from './harbour/rail'
import { housing } from './harbour/gardens'
import { works } from './harbour/works'

const programs: readonly ((b:Wing)=>void)[]=[berths,control,railHall,housing,works]

// Basin-local coordinates and finished grade are also used by the rim
// deck and collider. A second, additive pass supplies close approach
// details without changing the lower resolution silhouette or lamp set.
export function harbour(g: Works, theme: PortTheme, site: number, detail: boolean) {
  for(const row of basins[site].wings)construct(g,theme,site,detail,row,programs[row[5]])
}
