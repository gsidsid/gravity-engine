import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'

// The apron starts where the public walk meets the first bay. Store its
// station and climate on bare, opaque stock. No new vertex streams, and no
// interference with the measured facade faces or the indoor/weather bit.
// Family 99/100/101 have half-depths of 20/23/26 m respectively.
export function tagCourt(g:Works,first:number,v:number,theme:PortTheme) {
  const last=g.g.pos.length/3,previous=g.chartStock
  const station=-(384+(theme==='ice'?32:theme==='badlands'?64:0)+v)
  g.chartStock=(positions,faces)=>{
    previous?.(positions,faces)
    for(let i=first*4;i<last*4;i+=4){
      if(faces[i]>0||faces[i+1]!==0)continue
      const id=faces[i+2]
      if((id>=64&&id<=68)||id===72||id===74)faces[i+1]=station
    }
  }
}
