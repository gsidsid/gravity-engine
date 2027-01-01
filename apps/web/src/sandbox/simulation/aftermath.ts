// The pilot clock ends at first contact or structural failure. Keep the
// loose bodies in the same world after that event. They return to the
// pilot's epoch on every accepted step so taking off or saving is atomic.
import { debrisInterval, lostHull, type Debris } from './debris.ts'
import { detached } from './fragments.ts'
import { cross, rotate, spin, zero } from './frames.ts'
import { dryOf, type Hit, type Pose, type Quat, type State, type Tick, type Triple } from './schema.ts'

/** A coordinate change, not another acceleration. All inertial vectors
 * rotate together. A body's own angular rate stays in its local axes. */
function epoch(seconds:number){
  const a=spin*seconds/2,s=Math.sin(a),c=Math.cos(a)
  const turn=([x,y,z,w]:Quat):Quat=>[c*x-s*y,c*y+s*x,c*z+s*w,c*w-s*z]
  const rotation:Quat=[0,0,s,c]
  const vector=(v:Triple)=>rotate(rotation,v)
  return {
    state:(q:State):State=>({...q,time_s:q.time_s+seconds,position_m:vector(q.position_m),velocity_m_s:vector(q.velocity_m_s)}),
    pose:(q:Pose):Pose=>({...q,attitude_xyzw:turn(q.attitude_xyzw)}),
    piece:(d:Debris):Debris=>({...d,at_m:vector(d.at_m),velocity_m_s:vector(d.velocity_m_s),turn:turn(d.turn)}),
  }
}

function parked(t:Tick){
  const {craft,pose}=t
  const [x,y,z,w]=pose.attitude_xyzw
  const pole:Triple=[0,0,spin]
  return {
    state:{...craft.state,velocity_m_s:cross(pole,craft.state.position_m)},
    pose:{...pose,omega_rad_s:rotate([-x,-y,-z,w],pole),jets:zero},
  }
}

/** A terminal hull is one additional rigid body containing precisely
 * the attached parts. The same Rapier mass calculation as for a wing
 * re-centres the design origin on its first step. Unspent main fuel and
 * shield are ballast here, never another source of commanded thrust. */
function unpiloted(t:Tick,state:State,pose:Pose,ballast:number){
  let row=t.after?.wreck
  if(!row){
    const parts=t.hardware!.parts!.flatMap((p,i)=>p.away?[]:[i])
    row={id:parts[0]+1,parts,at_m:state.position_m,center_m:zero,velocity_m_s:state.velocity_m_s,
      spin_rad_s:pose.omega_rad_s,turn:pose.attitude_xyzw}
  }
  return ballast<=0?row:{...row,outlets:[{part:row.parts[0],at_m:zero,force_n:zero,exhaust_m_s:1,fuel_kg:ballast}]}
}

export type ParkedStrike=(t:Tick,state:State,pose:Pose,hits:Hit[])=>Tick
export function advanceLoose(t:Tick,dt:number,parts:string,strike:ParkedStrike):Tick{
  if(!Number.isFinite(dt)||dt<0||dt>.25)throw Error('Invalid wreckage interval')
  if(!dt||!debrisInterval(t))return t
  const {setup,hardware:h,air}=t
  const gone=lostHull(t)
  const {state,pose}=air?.landed?parked(t):{state:t.craft.state,pose:t.pose}
  const ballast=state.fuel_kg+(air?.thermal.coating_kg??setup.shield??0)
  const elapsed=t.after?.elapsed_s??0,elapsed_s=elapsed+dt
  const start=epoch(elapsed),end=epoch(elapsed_s),back=epoch(-elapsed_s)
  const rows=t.debris!.map(start.piece)
  const hull=gone?unpiloted(t,state,pose,ballast):undefined
  if(hull)rows.push(start.piece(hull))
  // The orphaned solver admits exactly one complete hull with away=0.
  // Do not mark those parts lost in the pilot's damage record.
  const contact=detached(setup,parts,start.state(state),end.state(state),start.pose(pose),end.pose(pose),
    dryOf(setup,h)+ballast,h!.parts,rows,undefined,
    {grounded:!gone,orphaned:gone})
  const debris:Debris[]=[]
  let wreck:Debris|undefined
  for(const d of contact.debris){
    const row=back.piece(d)
    if(d.id===hull?.id){
      delete row.outlets
      wreck=row
    }else debris.push(row)
  }
  const next={...t,debris,after:{elapsed_s,...wreck?{wreck}:{}}}
  return contact.hits.length?strike(next,state,pose,contact.hits):next
}
