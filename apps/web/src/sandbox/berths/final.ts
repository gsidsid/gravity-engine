import { equipment } from '../avionics/vehicle.ts'
import {align, body, clamp, mag, local, scale, add, mu, spin, surfaceVelocity, dot} from '../simulation/frames.ts'
import {massWithoutFuel,type Tick,type Request} from '../simulation/schema.ts'
import {liftReserve} from '../simulation/installation.ts'
import {clearUpper,selectedStand} from './operations.ts'

// Manual takeover is handled in the input event, including between RAFs.
// The computer only works inside a surveyed, unobstructed vertical approach.
// It commands the same RCS axes and throttle a pilot can use. No pose,
// velocity, propellant or time in the simulator is overwritten.
export function finalApproach(t:Tick,dt:number):Extract<Request,{kind:'pilot'}>|undefined{
  const stand=selectedStand(t.setup), a=t.air
  if(!stand||!a?.environment||a.ground_m===undefined||a.environment.obstruction||
    a.crashed||a.failed||a.landed||t.hardware?.failed||t.craft.impact)return
  if(stand.type==='upper'&&!clearUpper(stand,a))return
  const {state,altitude_m}=t.craft
  const mass=state.fuel_kg+massWithoutFuel(t.setup,t.hardware,a)
  const level=!!equipment(t.setup.vehicle).airControl&&!!t.systems
  const {liftN,mainN}=equipment(t.setup.vehicle).engines
  const available=(level?liftN*liftReserve(t.hardware):mainN*(t.hardware?.thrust_fraction??1))/mass
  const [x,z]=a.environment.offset_m
  const dx=stand.x-x,dz=stand.z-z
  const h=altitude_m-a.ground_m-(a.support_m??0)
  const frame=local(state.position_m)
  const [east,vertical,south]=frame.project(surfaceVelocity(state))
  const r=mag(state.position_m)
  const gravity=mu/(r*r)-spin*spin*r
  const projected=dot(frame.up,level?body(t.pose).roof:body(t.pose).nose)
  const capacity=projected*available-gravity
  if(h<0||h>(stand.capital?2250:480)||state.fuel_kg<=0||!Number.isFinite(capacity)||capacity<1.2||
     projected<.966||Math.hypot(dx,dz)>.66*stand.radius||Math.hypot(east,south)>4||
     vertical<0&&vertical*vertical>2*capacity*h+3.9**2)return

  if(level&&t.systems)return {
    kind:'pilot',dt:clamp(dt,.00001,.2),axes:[0,0,0],assist:true,throttle:0,samples:false,
    instruments:{settings:{...t.systems.switches,down:true},final:[stand.x,stand.z]}
  }
  // Keep the vertical brake envelope inside the available acceleration,
  // reserving propulsive authority for drag and small attitude corrections.
  const brake=Math.min(1.57,capacity*.59)
  const maxSink=stand.capital?32:stand.type==='bay'?16:12
  const wanted=Math.sqrt(1.32**2+2*brake*h)
  const feed= wanted<maxSink ? -Math.min(0,vertical)*brake/wanted : 0
  // Compensate for the crosswind measured at this instant. Use the
  // capsule projected area from descent::exchange, including side-on drag.
  const relative=a.environment.relative_air_m_s
  const flow=scale(relative,1/Math.max(.001,mag(relative)))
  const incidence=clamp(dot(flow,body(t.pose).nose),-1,1)
  const area=(36-14*incidence*incidence)*(1+.35*Math.max(0,incidence))
  const [ax,ay,az]=frame.project(scale(flow,a.dynamic_pressure_pa*area/mass))
  const force=gravity+feed+ay+1.53*(-Math.min(maxSink,wanted)-vertical)
  // Approach error is measured in the rotating site's tangent plane.
  // Account for the small easterly drift during vertical descent.
  const right=clamp(.122*dx-.59*east+2*spin*vertical+ax,-1.31,1.31)
  const north=clamp(-.122*dz+.59*south-az,-1.31,1.31)
  const aim=add(scale(frame.up,Math.max(7,force)),add(scale(frame.east,right),scale(frame.north,north)))
  return {
    kind:'pilot',dt:clamp(dt,.00001,.2),axes:align(t.pose,aim),assist:true,
    throttle:clamp(force/(available*projected)),samples:false,
  }
}
