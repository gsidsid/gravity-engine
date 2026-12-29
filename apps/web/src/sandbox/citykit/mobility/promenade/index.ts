import type { Works } from '../../../port/kit'
import type { Section } from '../../../urban/viaducts/sections'
import { crashWall } from './divider'
import { parapet } from './guard'
import { paving } from './paving'
import { dark, sideworks } from './work'

// The crossing is drawn in the survey's 100 m profile. Its two
// transverse seats and the split through the diagonal remain common
// to the carriageway, sidewalks, crash beams and protective rails.
export function promenadeDeck(g:Works,s:Section,near:boolean){
  const {w,skin,frame}=s
  for(const d of [-1,1]){
    const a=sideworks(g,s,near,d)
    g.heatedFloor(()=>paving(a))
    crashWall(a)
    parapet(a)
    // Exact seat and lower return of viaducts/bearings.joint.
    a.web(w-.14,0,w-.14,-.04,dark)
    a.web(w-.14,-.04,w,-.12,frame)
    a.web(w,-.12,w,-.53,skin)
    a.web(w,-.53,w-1.26,-1.31,frame)
    a.web(w-1.26,-1.31,w-2.52,-1.31,dark)
    a.web(w-2.52,-1.31,w-2.89,-.77,frame)
    a.web(w-2.89,-.77,0,-.77,dark)
  }
}
