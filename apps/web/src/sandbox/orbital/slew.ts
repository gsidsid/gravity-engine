import type {Pose, Request, Tick, Triple} from '../simulation/schema.ts'
import {align, angle, body, mag} from '../simulation/frames.ts'

type Pilot=Extract<Request,{kind:'pilot'}>
type Turn=(pose:Pose,q:Pilot,dt:number,authority:number)=>Pose

// Forecast the turn separately from the finite main-engine burn. This is an
// estimate using the current actuator authority and the live attitude solver.
// It never advances the real vehicle. Require a settled turn, not a brief
// crossing of the burn vector while still rotating. The ignition interlock in
// guidance remains authoritative even after a successful trial.
export function slewTime(t:Tick, heading:Triple, turn:Turn):number|null {
 let pose=t.pose
 const authority=t.systems?.switches.rcs===false?0:t.hardware?.rcs_fraction??1
 // The live loop may run at half the forecast frequency. Allow 150ms
 // in a tighter band for a healthy craft and additional settling time
 // proportional to the loss in angular speed authority after damage.
 const settle=4+Math.ceil(8*(1/Math.sqrt(Math.max(authority,.001))-1))
 const steps=20,dt=1/steps
 let matches=0
 for(let i=0;i<=30/dt;i++){
   const error=angle(body(pose).nose,heading),rate=mag(pose.omega_rad_s)
   if(i===0&&error<=.32&&rate<1e-8)return 0
   matches=error<=.24&&rate<=.010?matches+1:0
   if(matches>=settle)return i/steps
   if(!pose.rcs_kg||!authority)return null
   pose=turn(pose,{kind:'pilot',dt,axes:align(pose,heading,authority),throttle:0,assist:true,samples:false},dt,authority)
 }
 return null
}
