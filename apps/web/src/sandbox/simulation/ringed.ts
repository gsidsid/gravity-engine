import {ring_bump} from '../../pkg/gravity.js'
import {mag,sub} from './frames.ts'
import {mu} from './body.ts'
import type {Hit,Level,Loosened,Pose,State} from './schema.ts'
import type {Geometry} from './installation.ts'

// Ice in the way of a ship that flies through a ring. Rust knows the pieces.

type Step={from:State,to:State,pose:Pose,turned:Pose,mass_kg:number,inertia_kg_m2:number,balance?:Geometry,reach_m:number,lost:number[],
 /** Original dry mass and wear at the beginning of this cast. */
 dry_kg?:number,wear?:Level[],
 /** The parts of the hull as text. */
 parts:string,loosened?:Loosened}
export type Knock=Pick<State,'position_m'|'velocity_m_s'>&Pick<Pose,'attitude_xyzw'|'omega_rad_s'>&{hits:Hit[],loosened?:Loosened}

/** How long a step may last. Pieces hit each other in it as well, and a ship must not
 * go far past them. Someone who skips ahead of time sees less of that. */
export function ringStep(s:State,left:number){
 const [x,y]=s.position_m,far=Math.hypot(x,y),round=Math.sqrt(mu/far**3)
 const past=mag(sub(s.velocity_m_s,[-y*round,x*round,0]))
 const longest=Math.min(1,Math.max(.1,4/Math.max(past,.01)))
 return left/Math.ceil(left/longest-1e-9)
}
/** What a step of flight hits, and where it ends then. */
export function knock(s:Step):Knock|undefined{
 const step_s=s.to.time_s-s.from.time_s
 if(!(step_s>1e-6))return
 const end=(state:State,pose:Pose)=>({position_m:state.position_m,velocity_m_s:state.velocity_m_s,attitude_xyzw:pose.attitude_xyzw})
 const request=JSON.stringify({time_s:s.from.time_s,step_s,from:end(s.from,s.pose),to:end(s.to,s.turned),omega_rad_s:s.turned.omega_rad_s,
  mass_kg:s.mass_kg,inertia_kg_m2:s.inertia_kg_m2,balance:s.balance,reach_m:s.reach_m,lost:s.lost,
  dry_kg:s.dry_kg,wear:s.wear,loosened:s.loosened?.text})
 const reply=ring_bump(`${request.slice(0,-1)},"parts":${s.parts}}`)
 if(!reply)return
 const {loosened,turn,...rest}=JSON.parse(reply) as Omit<Knock,'loosened'>&{loosened:string|null,turn:number}
 return {...rest,...loosened?{loosened:{text:loosened,turn}}:{}}
}
