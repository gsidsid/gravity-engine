import type { Site } from '../../urban/fronts/site'
import { indoors } from '../merchants/shelter'
import { fixtureLight } from '../merchants/fixtureLight'
import { layout } from './traversePlan'
import { curtain } from './kilnWet'
import { filterRail } from './kilnDry'

// Slipware's front service bay lies between two illuminated crossbeams.
// The boards and lamp brackets are outside this bay. Take the same
// metric stations as traverse so the equipment follows any change of
// loading aperture. Both lines connect to existing longitudinal plant.
export function kilnCanopy(b:Site){
  const a=layout(b),z=a.front-1.472*a.span
  const {t,g}=b
  const start=t.pos.length/3
  indoors(g,()=>{
    if(b.ice)curtain(a,z)
    else filterRail(a,z)
  })
  if(!b.fine)return

  // Small return from the two installed strips that flank the service
  // bay. Exposed edges pick up more than the shadowed mouths. Stock 70
  // and 71 retain their original treatment in fixtureLight.
  const gain=fixtureLight(g,start)
  for(let i=3*start,j=0;i<t.pos.length;i+=3,j++){
    const z=t.pos[i+2],beam=Math.round((z-a.back)/a.span)
    const x=beam%2?-1.114:1.114
    const dx=Math.max(Math.abs(t.pos[i]-x)-1.264,0)
    const dy=Math.max(a.h-.298-t.pos[i+1],0)
    const dz=z-a.back-beam*a.span
    const edge=.57+.43*Math.max(0,-t.norm[i+1])
    gain[j]=-Math.round(15*edge/(1+1.14*dx*dx+.69*dy*dy+.72*dz*dz))
  }
}
