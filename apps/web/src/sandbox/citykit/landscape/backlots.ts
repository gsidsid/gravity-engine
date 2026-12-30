import type { PortTheme } from '../../berths/reserve'
import type { Piece } from '../../urban/fittings'
import { towpath } from './plan'
import { groundworks } from './groundworks'

// Two long catchments, four shorter double cells, three small single
// beds in narrow courts. Shared prototypes let the street renderer batch
// all of the courts in view without scaling the trees or kerbs.
const plans=[
  [96,46],[86,39],[71,35],[62,27],[52,26],[47,20],[39,17],[33,14],[28,12],
] as const
const family={alpine:'rain garden',badlands:'wadi',ice:'thermal court'}
export function backlots(theme:PortTheme):Piece[] {
  return plans.map(([width,depth],i)=>({
    id:family[theme]+' '+i,
    width,depth,height:14,
    clear:[towpath,towpath,towpath,0],radius:645,
    far:g=>groundworks(g,theme,width,depth,i,0),
    build:(g,near)=>groundworks(g,theme,width,depth,i,near?2:1),
  }))
}
