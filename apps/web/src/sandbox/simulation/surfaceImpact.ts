import type { Airframe } from './airframe.ts'
import type { Air, Hit, Level, Triple } from './schema.ts'
import { clamp, unit } from './frames.ts'
import { landingGeometry } from '../undercarriage/layout.ts'
import { nacelleIds } from './airframe.ts'

/** Only the normal kinetic energy outside the compliant range reaches
 * the structure. Rolling speed, gliding drag and wave lift are already
 * integrated by the surface solver. Never deliver that work twice. */
export function surfaceHit(frame:Airframe,air:Air|undefined,previous:Air|undefined,wet:number,parts?:Level[]):Hit[]|undefined{
  const sea=air?.ditching
  const wheel=air?.rollout, bed=sea?.bed
  // The bed can be reached several pieces after the water. A bank under
  // a wheel can also carry the load from the very first instant.
  const speed=bed?bed.impact_m_s:sea&&!previous?.ditching?sea.impact_m_s:
    wheel&&!previous?.rollout?Math.hypot(wheel.sink_m_s,wheel.skid_m_s??0):0
  const limit=wheel||bed?.wheels?3:2.25
  if(!(speed>limit))return
  // Moving water absorbs most of a gentle entry as a wake. The available
  // time to displace it falls as the normal speed rises. Recover the
  // rigid-contact limit for a destructive slam, not every grazing crest.
  const severity=clamp((speed-3)/12)
  const coupled=sea&&!bed ? .12+.88*severity*severity*(3-2*severity) : 1
  const work=coupled*wet*.5*(speed*speed-limit*limit)
  const normal:Triple=sea?unit([Math.sin(sea.pitch_rad),Math.cos(sea.bank_rad)*Math.cos(sea.pitch_rad),
    Math.sin(sea.bank_rad)]):[0,1,0]
  const hits:Hit[]=[]
  if(wheel||bed?.wheels){
    // Ground load travels up the trucks into the lug at the top of the
    // leg. No work from the longitudinal runway speed enters a wheel hit.
    const supported=landingGeometry.feet.map(([x,,z])=>({part:x>0?4:nacelleIds[Number(z>0)],x,z})).filter(p=>!parts?.[p.part]?.away)
    return supported.map(({part,x,z})=>({kind:'wheel',part,at_m:[x,-1.55,z],normal,
        speed_m_s:speed,energy_j:work/supported.length,width_m:.25}))
  }
  // Find the first wetted face and weight the rest of the contact
  // patch by penetration. A dipped wing or a nose-down entry reaches
  // different surfaces than a shallow belly landing.
  const low=frame.parts.map((p,i)=>{
    if(parts?.[i]?.away)return
    const projection=(v:Triple)=>v[0]*normal[0]+v[1]*normal[1]+v[2]*normal[2]
    const at_m=p.points_m.reduce((a,b)=>projection(a)<projection(b)?a:b)
    return {part:i,at_m,height:projection(at_m)}
  }).filter(p=>p!==undefined)
  if(!low.length)return
  const edge=Math.min(...low.map(p=>p.height))
  const depth=Math.min(2.4,.7+speed*speed/155)
  const weights=low.map(p=>Math.max(0,1-(p.height-edge)/depth)**2)
  const total=weights.reduce((s,x)=>s+x,0)
  for(const [i,p] of low.entries())if(weights[i]>0){
    hits.push({kind:bed?'rock':'water',part:p.part,at_m:p.at_m,normal,
      speed_m_s:speed,energy_j:work*weights[i]/total,width_m:.8})
  }
  return hits
}
