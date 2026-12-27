import type { Batch } from '../../urban/media/optics'
import { type Addressed, panes } from './survey.ts'

// Signed glass lives in a single transparent draw, after the fully
// opaque steel and spacecraft have written depth. Keep the eight true
// planes, including the small diagonal lights around the corner posts.
export function windows(batch:Batch,{lot,hall}:Addressed){
  const [east,south,,,floor,,c,s]=lot
  const clear=hall.soffit-hall.floor
  for(const {x,z,u,v,pitch,count} of panes(hall)) {
    const nx=-v*c+u*s,nz=v*s+u*c
    for(let j=0;j<count;j++){
      const start=batch.p.length/3
      const temper=(j*17+hall.id*23)%13/13
      for(let k=0;k<4;k++){
        const a=k===1||k===2?pitch:0
        const b=k<2?clear:0
        const l=x+(a+j*pitch)*u,r=z+(a+j*pitch)*v
        batch.p.push(east+c*l+s*r,floor+hall.floor+b,south-s*l+c*r)
        batch.axis.push(nx,0,nz)
        batch.uv.push(a,b,temper)
        batch.spec.push(pitch,clear,hall.id,j)
      }
      batch.index.push(start,start+1,start+2,start,start+2,start+3)
    }
  }
}
