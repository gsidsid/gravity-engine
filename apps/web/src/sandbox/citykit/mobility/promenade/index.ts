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
  // divide() appends new vertices after the original heated ranges
  // have closed. Carry the de-icing mask across the diagonal without
  // heating the handrail or the exposed suspension hardware.
  if(s.theme==='ice'){
    const initial=g.g.pos.length,previous=g.chartStock
    g.chartStock=(pos,faces)=>{
      previous?.(pos,faces)
      for(let k=initial;k<pos.length;k+=3){
        if(Math.abs(pos[k+1])>.0001||g.g.norm[k+1]<.7)continue
        const i=k/3*4
        if(!faces[i])faces[i]=-1
      }
    }
  }
}
