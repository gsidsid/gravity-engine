import type { Drawing } from '../interline/section'
import { span } from '../interline/section'
import type { GateCut } from './portPlan'

/** The main deck, its ribs and the median remain continuous. Restrict
 * just the barrier extrusion to the two pieces beside the open mouth.
 * End shoes are true-size castings on the forecourt, independent of
 * which chord happens to land at either registration mark. */
export function outside(gap:GateCut,x:number,half:number){
  return x+half<=gap.a||x-half>=gap.b
}
export function sideRuns(d:Drawing,gap:GateCut):Drawing['run']{
  const {t,side}=d
  return (z,y,...path)=>{
    for(const [v,h,m] of path){
      const slice=(a:number,b:number)=>{
        if(b-a<1e-6)return
        t.face([[a,y,z*side],[b,y,z*side],[b,h,v*side],[a,h,v*side]],
          m,[0,v-z,(y-h)*side])
      }
      slice(-span,gap.a)
      slice(gap.b,span)
      z=v
      y=h
    }
  }
}
