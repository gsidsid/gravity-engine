import type { PortTheme } from '../../berths/reserve'
import type { Piece } from '../../urban/fittings'
import { towpath } from './plan'
import { groundworks } from './groundworks'

// Long catchments, deep interior basins and three small single
// beds in narrow courts. Shared prototypes let the street renderer batch
// all of the courts in view without scaling the trees or kerbs.
const plans=[
  [96,46],[86,44],[71,39],[66,31],[52,27],[47,23],[39,18],[33,14],[28,12],
  [84,60],[65,58],[54,41],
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
