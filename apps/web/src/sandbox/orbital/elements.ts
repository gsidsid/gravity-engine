// Geometry for reading a worker-provided conic. All positions are inertial
// metres. Only the worker propagates the flight and applies the finite burn.
import {RADIUS, type Flight, type NodeSpec, type State, type Triple} from '../simulation/schema.ts'
import {add, triad, clamp, coastTime, cross, deg, dot, mag, mu, scale, sub, unit} from '../simulation/frames.ts'

export const latest=43200
const tau=2*Math.PI
const north:Triple=[0,0,1]

export function retime(spec:NodeSpec,now:number,seconds:number){
 if(!Number.isFinite(seconds))return spec
 const delay=clamp(seconds,.01,latest)
 return {...spec,delay,at:now+delay}
}

// Keep the edit relative to the same revolution when the grip crosses the
// ship. Wrapping 1s before the bow into 90 minutes of delay is rarely wanted.
export function sameLap(delay:number,reference:number,period:number|null) {
 if(!period||!Number.isFinite(period))return delay
 const laps=Math.round((reference-delay)/period)
 return clamp(delay+period*laps,0,latest)
}

export function plane(state:State) {
 const r=state.position_m,v=state.velocity_m_s
 const h=cross(r,v)
 if(mag(h)<1e-10*mag(r)*Math.max(mag(v),1))return
 const normal=unit(h)
 const line=cross(north,normal)
 const ascending=mag(line)>1e-7?unit(line):undefined
 const inclination=deg(Math.atan2(Math.hypot(normal[0],normal[1]),normal[2]))
 const longitude=ascending?(deg(Math.atan2(ascending[1],ascending[0]))+360)%360:undefined
 return {normal,ascending,inclination,longitude}
}

// Absolute inclination cannot distinguish opposite burns from an equatorial
// start. Give the signed rotation of the two planes about the ignition radial.
export function tilt(before:State,after:State,at:State) {
 const p=plane(before),q=plane(after)
 if(!p||!q)return
 const line=cross(p.normal,q.normal)
 const sign=dot(line,at.position_m)<0?-1:1
 return sign*deg(Math.atan2(mag(line),dot(p.normal,q.normal)))
}

function conic(state:State) {
 const r=state.position_m,v=state.velocity_m_s,h=cross(r,v)
 const eccentric=sub(scale(cross(v,h),1/mu),unit(r))
 return {eccentric,e:mag(eccentric),p:dot(h,h)/mu}
}

// The open branches have no period. Convert a picked anomaly to elapsed time
// instead of snapping every point on an escape trajectory back to the ship.
export function secondsTo(f:Flight,point:Triple) {
 if(f.period_s)return coastTime(f.state,point,f.period_s)
 const basis=plane(f.state)
 if(!basis)return
 const {eccentric,e,p}=conic(f.state)
 const peri=unit(eccentric),side=cross(basis.normal,peri)
 const time=(r:Triple)=>{
   if(Math.abs(e-1)<1e-8){
     const d=dot(r,side)/(mag(r)+dot(r,peri))
     return .5*Math.sqrt(p**3/mu)*(d+d**3/3)
   }
   const a=p/(e*e-1)
   const H=Math.asinh(dot(r,side)/(a*Math.sqrt(e*e-1)))
   return Math.sqrt(a**3/mu)*(e*Math.sinh(H)-H)
 }
 const dt=time(point)-time(f.state.position_m)
 return Number.isFinite(dt)&&dt>=-.001?Math.max(0,dt):undefined
}

export type Landmark={code:'Pe'|'Ap'|'AN'|'DN',point:Triple,delay:number}

// Exact extrema and equatorial crossings. Never infer an apsis from the
// closest sampled vertex, e.g. the end of an escape arc or a terrain impact.
export function landmarks(f:Flight) {
 const list:Landmark[]=[]
 const basis=plane(f.state)
 if(!basis||f.impact)return list
 const {eccentric,e,p}=conic(f.state)
 const current=unit(f.state.position_m)
 const sweep=(dir:Triple)=>{
   const a=Math.atan2(dot(cross(current,dir),basis.normal),dot(current,dir))
   return Math.abs(a)<1e-8?0:(a+tau)%tau
 }
 const end=f.path_m.at(-1)
 const complete=f.period_s&&f.periapsis_m>0
 const span=complete||!end?tau:sweep(unit(end))
 function add(code:Landmark['code'],dir:Triple){
   const denom=1+dot(eccentric,dir)
   if(denom<=0||sweep(dir)>span+1e-6)return
   const radius=p/denom
   if(radius<RADIUS-.001)return
   const point=scale(dir,radius)
   let delay=secondsTo(f,point)
   if(delay===undefined)return
   if(delay<.01&&complete)delay=f.period_s!
   list.push({code,point,delay})
 }
 if(e>1e-7){
   add('Pe',unit(eccentric))
   if(f.apoapsis_m!==null)add('Ap',scale(unit(eccentric),-1))
 }
 if(basis.ascending){
   add('AN',basis.ascending)
   add('DN',scale(basis.ascending,-1))
 }
 return list
}

// Relative argument of latitude from the ship, not a fraction of period.
// The same angle corresponds to very different delays at peri- and apoapsis.
export function ahead(f:Flight,at:State) {
 const basis=plane(f.state)
 if(!basis)return
 const r=unit(f.state.position_m)
 const a=Math.atan2(dot(at.position_m,cross(basis.normal,r)),dot(at.position_m,r))
 return (deg(a)+360)%360
}

export function delayByAngle(f:Flight,degrees:number) {
 const basis=plane(f.state)
 if(!basis||!f.period_s||!Number.isFinite(degrees))return
 const t=degrees*Math.PI/180,r=unit(f.state.position_m)
 const dir=add(scale(r,Math.cos(t)),scale(cross(basis.normal,r),Math.sin(t)))
 return degrees===360?f.period_s:secondsTo(f,dir)
}

// An impulsive plane rotation conserves speed. Resolve the paired retrograde
// and normal components into this craft's velocity-aligned burn frame. The
// displayed *result* still comes from the actual finite-duration WASM burn.
export function planeTurn(at:State,degrees:number):Triple|undefined {
 const basis=plane(at)
 if(!basis||!Number.isFinite(degrees))return
 const {forward,radial,normal}=triad(at)
 const transverse=cross(normal,unit(at.position_m))
 const vt=dot(at.velocity_m_s,transverse),angle=degrees*Math.PI/180
 const versine=-2*vt*Math.sin(angle/2)**2
 return [versine*dot(transverse,forward),versine*dot(transverse,radial),vt*Math.sin(angle)]
}
