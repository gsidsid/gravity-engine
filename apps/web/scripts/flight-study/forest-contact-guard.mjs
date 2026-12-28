// Lab only. Reuse the production tiled predicate on conservative extrema
// of the final floating-point data (including every blended rim vertex).
import { permits } from '../../src/sandbox/land/climate.ts'
import { alpineContact } from '../../src/sandbox/land/contactClimate.ts'

export function forestContact(patch) {
  const {state,mineral,burnt,nested,indices}=patch
  if(nested!==true||!(indices instanceof Uint32Array)||indices.length!==6*256*256||
      ![state,mineral,burnt].every(a=>a instanceof Float32Array&&a.length===4*257*257))return null
  let clay=0,ice=0,desert=0,snow=0,lava=0,year=1
  for(let k=0;k<state.length;k+=4){
    const c=state[k],i=state[k+1],y=state[k+3],d=mineral[k+1],s=mineral[k+2],l=burnt[k]
    if(!(c>=0&&c<=1&&i>=0&&i<=1&&y>=0&&y<=1&&d>=0&&d<=1&&s>=0&&s<=1&&l>=0&&l<=1))return null
    clay=Math.max(clay,c);ice=Math.max(ice,i);year=Math.min(year,y)
    desert=Math.max(desert,d);snow=Math.max(snow,s);lava=Math.max(lava,l)
  }
  // Round away from eligibility. Ice is strictly below .3, snow is
  // identically zero and mean temperature is at least 272.5 K on a pass.
  // Contact has no parent morph. Duplicate the same extreme for both ends.
  const up=x=>Math.ceil(x*255),arid=Uint8Array.of(0,up(desert),up(snow),0)
  const local=Uint8Array.of(up(clay),up(ice),0,Math.floor(year*255))
  const eligible=permits('ALPINE_TILE',{state:local,arid,burnt:Uint8Array.of(up(lava),0,0,0)},
    {farState:local,farArid:arid})
  if(alpineContact(patch)!==eligible)throw Error('Live contact guard disagrees with conservative extrema')
  return {eligible,clay,ice,desert,snow,lava,lowK:200+127.5*year}
}
