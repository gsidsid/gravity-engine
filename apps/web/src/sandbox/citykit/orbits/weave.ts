import type { State } from '../../urban/carriageways/timetable'
import type { Route } from '../../urban/motorways/timetable'
import { offset as shoulder } from '../lifts/survey.ts'
import { exchange, type Junction } from './alignment.ts'

export type Outside = Route['lanes'][number]
export type Driver = { id:number, number:number, origin:number }
export type Crossing = { driver:Driver, p:State }
export type Journey = {
  driver:Driver, distance:number, wheel:number, signal:number, brake:number, p?:State, airSpeed?:number
}

// Stop 11 m short of both barrier noses. The longest combination clears
// the opening even with its rear wheels still following the first curve.
export const reach = exchange * .5 - 11
export const stagger = 1.04
const length = 2*reach
const clamp = (x:number) => Math.max(0,Math.min(1,x))
export const indicator = (time:number,driver:Driver) =>
  clamp(.5+2.1*Math.sin(8.2*time+driver.number))

/** Integrate the offset, tangent and distance of the same quintic.
 * Tangent and curvature are zero at both pavement joints. */
export function traverse(outer:number) {
  const shift=outer-shoulder
  const slope=(u:number)=>30*u*u*(1-u)*(1-u)*shift/length
  const arc=new Float64Array(65)
  for(let i=1;i<arc.length;i++)arc[i]=arc[i-1]+length/64*Math.hypot(1,slope((i-.5)/64))
  function cross(g:Junction,time:number,driver:Driver,x:number,wheel:number,enter:boolean,advance=0):Crossing {
    const u=clamp(.5+x/length),sign=enter?1:-1
    const w=(enter?shoulder:outer)+sign*shift*u*u*u*(10+u*(6*u-15))
    const h=sign*slope(u),k=1/Math.sqrt(1+h*h)
    const curve=sign*60*u*(1-u)*(1-2*u)*shift/(length*length)
    const i=Math.min(63,Math.floor(u*64))
    const roll=arc[i]+(arc[i+1]-arc[i])*(u*64-i)
    const {tx,tz}=g
    return {driver,p:{
      x:g.x+x*tx-w*tz,z:g.z+x*tz+w*tx,y:g.y+.014,grade:0,
      dx:(tx-h*tz)*k,dz:(tz+h*tx)*k,yaw:-Math.atan(h),bend:-curve*k*k*k,
      signal:-sign*indicator(time,driver),brake:0,wheel:wheel+roll,airSpeed:advance/k,
    }}
  }
  return {cross,distance:arc[64]}
}

// Travel from a stationary lift to the opening, meeting the orbital
// lane at speed v. Reverse the profile at the receiving lift. The
// available time comes from the existing carrier timetable.
function estimate(d:number,v:number,lane:Outside) {
  const a=Math.max(lane.accel,v*v/(2*d))
  const peak=Math.min(lane.speed,Math.sqrt(d*a+.5*v*v))
  return (2*peak-v)/a+Math.max(0,d-(peak*peak-.5*v*v)/a)/peak
}

function leg(d:number,v:number,time:number,accel:number) {
  const mean=d/time
  // The triangular profile gives the smallest feasible acceleration.
  const apex=mean+Math.sqrt(mean*mean-v*mean+.5*v*v)
  const limit=mean < v ? .5*v*v/(time*v-d) : Infinity
  // Short lift-to-gate runs can otherwise reach a higher peak than
  // the through lanes. Trade a little more traction for a flatter run.
  const cap=27.5
  if(!(mean<cap&&time>0))return
  const needed=apex>cap?(cap*cap-v*cap+.5*v*v)/(cap*time-d):0
  const a=Math.min(limit,Math.max(accel,needed,(2*apex-v)/time))
  const b=a*time+v,c=a*d+.5*v*v
  const peak=2*c/(b+Math.sqrt(Math.max(0,b*b-4*c)))
  if(!(peak>=v-1e-5&&peak<=cap+1e-5&&a<=3.25))return
  const pull=peak/a,trim=(peak-v)/a
  function travel(t:number) {
    if(t<=pull)return .5*a*t*t
    const left=time-t
    if(left<=trim)return d-left*(v+.5*a*left)
    return peak*(t-.5*pull)
  }
  const airSpeed=(t:number)=>Math.min(a*t,peak,v+a*(time-t))
  return {time,pull,trim,travel,airSpeed}
}

export function approach(lane:Outside,at:number,v:number) {
  const before=at-reach,after=lane.run-at-reach
  const half=reach/v+stagger,budget=lane.duration-2*half
  if(before<70||after<70||budget<=0)return
  const a=estimate(before,v,lane),b=estimate(after,v,lane)
  const tin=Math.max(budget-2*after/v,Math.min(2*before/v,budget*a/(a+b)))
  const first=leg(before,v,tin,Math.max(lane.accel,v*v/(2*before)))
  const last=leg(after,v,budget-tin,Math.max(lane.accel,v*v/(2*after)))
  if(first&&last)return {first,last,at,v,midpoint:tin+half}
}
