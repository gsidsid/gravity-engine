import {clamp,mix,resolveHull,type HullShape} from '../vessel/shape.ts'
import {cross,dot,rotate} from './frames.ts'
import type {Pose,Quat,Triple} from './schema.ts'

// Wings and tail of the drawn hull as lifting surfaces for `descent`, in body
// axes: +X nose, +Y up, +Z right. The outlines repeat wing() and fin() in
// vessel/outfit.ts, so a hull that is redrawn in the yard also flies differently.
type Flap={effectiveness:number,limit_rad:number,rate_rad_s:number,mix:Triple}
export type Wing={
  offset_m:Triple,normal:Triple,forward:Triple,area_m2:number,aspect_ratio:number,
  stall_rad:number,drag:number,flap?:Flap
}
export type Patch={offset_m:Triple,normal:Triple,area_m2:number,radius_m:number,rating_pa:number}
export type Frost={ice_m:number,snow_m:number,wet:number}
export type Loads={
  flaps_rad:number[],air_rad_s2:Triple,angle_rad:number[],stall:number[],lift_n:number,/** Absent until the surfaces were steered once. */stick?:Triple
}
export type Airframe={
  wings:Wing[]
  /** Turning force of full stick about each axis, for 1 Pa of dynamic pressure. */
  reach:Triple
  /** Stiffness of the weathercock, for 1 Pa. */
  stiffness:number
}
// Radius of gyration squared. The jets assume equal inertia about all axes.
const GYRATION=18
/** Rate that full stick asks for with assist. Same as the limit of the jets. */
const RATE=Math.PI/3
const SETTLE=.35
// Time in which the surfaces take up a new trim, in seconds.
const TRIM=.12
const SLOPE=2.6
/** Drag of the hull without its wings, nose first and below the speed of sound. */
export const SLENDER=.14
export const inertia=(mass:number)=>mass*GYRATION

const planform=(shape:HullShape,v:number)=>{
  const sweep=shape.wingSweep
  const z=mix(1.36,shape.span*.5-.047,v)
  const trailing=-8.56-.68*Math.exp(-(((z-4.211)/1.332)**2))+.33*v+.54*(.56-sweep)*v**2
  const leading=mix(8.843,-3.631-3.384*sweep,.71*v+.29*(1-(1-v)**1.931))-.764*Math.sin(v*Math.PI)*sweep
  return {z,leading,chord:leading-trailing}
}
const built=new WeakMap<HullShape,Airframe>()
const standard=build(resolveHull())
export function airframeOf(hull?:HullShape):Airframe{
  if(!hull)return standard
  let found=built.get(hull)
  if(!found)built.set(hull,found=build(resolveHull(hull)))
  return found
}
function build(shape:HullShape):Airframe{
  // A slender wing carries its lift a little ahead of the middle of the chord.
  const strip=(from:number,to:number)=>{
    const n=64
    let area=0,x=0,z=0
    for(let i=0;i<n;i++){
      const at=planform(shape,mix(from,to,(i+.5)/n))
      const part=at.chord*(shape.span*.5-1.407)*(to-from)/n
      area+=part
      x+=part*(at.leading-.37*at.chord)
      z+=part*at.z
    }
    return {area,x:x/area,z:z/area}
  }
  const inner=strip(0,.45),outer=strip(.45,1)
  const aspect_ratio=shape.span**2/(2*(inner.area+outer.area))
  const up:Triple=[0,1,0],forward:Triple=[1,0,0]
  const wings:Wing[]=[]
  for(const s of [-1,1]){
    const base={normal:up,forward,aspect_ratio,stall_rad:.42,drag:.008}
    wings.push({...base,offset_m:[inner.x,0,s*inner.z],area_m2:inner.area})
    // Elevons move together for pitch and against each other for roll.
    wings.push({...base,offset_m:[outer.x,0,s*outer.z],area_m2:outer.area,
      flap:{effectiveness:.6,limit_rad:.45,rate_rad_s:1.2,mix:[-s,0,-1]}})
    wings.push({offset_m:[-6.9,2.55,s*5.45],normal:[0,0,1],forward,area_m2:12.1,aspect_ratio:1.8,
      stall_rad:.36,drag:.008,flap:{effectiveness:.55,limit_rad:.4,rate_rad_s:1.2,mix:[0,1,0]}})
  }
  // The body itself resists a slip and pulls the nose further into it.
  // Its side is 78 m² and the hull's own drag holds about 32 of them.
  wings.push({offset_m:[2,.1,0],normal:[0,0,1],forward,area_m2:46,aspect_ratio:.34,stall_rad:.6,drag:0})
  const reach:Triple=[0,0,0]
  let stiffness=0
  for(const {offset_m:[x,y,z],normal,area_m2,flap} of wings){
    const arm:Triple=[y*normal[2]-z*normal[1],-x*normal[2],x*normal[1]]
    if(normal[1])stiffness-=SLOPE*area_m2*x
    if(flap)for(let i=0;i<3;i++)
      reach[i]+=SLOPE*area_m2*flap.effectiveness*flap.limit_rad*arm[i]*flap.mix[i]
  }
  return {wings,reach,stiffness:Math.max(0,stiffness)}
}

/** Longest step that follows the swing of the nose into the wind. */
export function flightStep(frame:Airframe,pressure:number,mass:number){
  const rate=Math.sqrt(pressure*frame.stiffness/inertia(mass))
  return clamp(.12/Math.max(rate,1e-6),.02,.25)
}

/** Stick for the control surfaces. With assist it asks for a rate and corrects
 * itself by the push that the air gave in the last step, so it also trims.
 * Without assist the pilot moves the surfaces directly. */
export function surfaces(frame:Airframe,axes:Triple,assist:boolean,pose:Pose,pressure:number,mass:number,dt:number,last?:Loads):Triple{
  if(!assist)return axes
  // Tail first the surfaces push the other way, and across the flow they stall.
  const along=headway(last)
  if(Math.abs(along)<.3)return [0,0,0]
  // A share for the length of the step, so the frame rate does not matter.
  // The first step has no stick to go on from and takes the whole trim at once,
  // so a flight does not begin with a jolt.
  const share=last&&!last.stick?1:-Math.expm1(-dt/TRIM)
  return axes.map((axis,i)=>{
    const power=pressure*frame.reach[i]*along/inertia(mass)
    if(Math.abs(power)<.02)return axis*Math.sign(along)
    const wanted=(axis*RATE-pose.omega_rad_s[i])/SETTLE
    return clamp((last?.stick?.[i]??0)+share*(wanted-(last?.air_rad_s2[i]??0))/power,-1,1)
  }) as Triple
}

/** Angles that the control surfaces hold for a stick. */
export const flapsAt=(frame:Airframe,stick:Triple)=>frame.wings.map(({flap})=>
  flap?flap.limit_rad*clamp(flap.mix.reduce((sum,m,i)=>sum+m*stick[i],0),-1,1):0)

/** The pose turned the short way until the nose points along `nose`, at rest. */
export function pointed(pose:Pose,nose:Triple):Pose{
  const from=rotate(pose.attitude_xyzw,[1,0,0])
  let axis=cross(from,nose),w=1+dot(from,nose)
  if(w<1e-9){axis=rotate(pose.attitude_xyzw,[0,1,0]);w=0}
  const n=Math.hypot(...axis,w),[x,y,z]=axis.map(v=>v/n),c=w/n
  const [a,b,d,e]=pose.attitude_xyzw
  const attitude_xyzw:Quat=[c*a+x*e+y*d-z*b,c*b-x*d+y*e+z*a,c*d+x*b-y*a+z*e,c*e-x*a-y*b-z*d]
  return {...pose,attitude_xyzw,omega_rad_s:[0,0,0]}
}

/** Cosine of the angle of attack: 1 nose first, -1 tail first. */
const headway=(last?:Loads)=>Math.cos(last?.angle_rad[0]??0)

/** Jets hand over to the surfaces in thick air, as long as the nose leads. */
export function jetShare(frame:Airframe,pressure:number,mass:number,last?:Loads){
  const authority=pressure*Math.min(...frame.reach)/inertia(mass)
  return 1-clamp(authority)*clamp((headway(last)-.7)/.2)
}

/** Patches of the outer skin that heat, ice and water are worked out for. */
export const skinNames=['nose','belly','roof','left','right','leftEdge','rightEdge','leftFin','rightFin','tail'] as const
/** Part of `Hardware` behind each patch. */
export const skinParts=['nose','cabin','cabin','cabin','cabin','pod','pod','drive','drive','drive'] as const
const skins=new WeakMap<Airframe,Patch[]>()
export function skinOf(hull?:HullShape):Patch[]{
  const frame=airframeOf(hull)
  let list=skins.get(frame)
  if(!list){
    const [inner,outer]=frame.wings.filter(w=>w.normal[1]&&w.offset_m[2]>0)
    const half=inner.area_m2+outer.area_m2
    const shape=resolveHull(hull)
    const root=planform(shape,0),tip=planform(shape,1)
    // The edge faces forward and out, at right angles to its sweep.
    const back=root.leading-tip.leading,out=tip.z-root.z,length=Math.hypot(back,out)
    const edge=(s:number):Patch=>({offset_m:[(root.leading+tip.leading)/2,0,s*(root.z+tip.z)/2],
      normal:[out/length,0,s*back/length],area_m2:length*.3,radius_m:.12,rating_pa:120000})
    const flat=(offset_m:Triple,normal:Triple,area_m2:number,radius_m:number,rating_pa:number):Patch=>
      ({offset_m,normal,area_m2,radius_m,rating_pa})
    skins.set(frame,list=[
      flat([11.6,0,0],[1,0,0],6,.9,120000),
      flat([0,-1.9,0],[0,-1,0],2*half,2.5,60000),
      flat([0,2.2,0],[0,1,0],2*half,2.5,60000),
      flat([1,.2,-3.1],[0,0,-1],50,2.5,70000),
      flat([1,.2,3.1],[0,0,1],50,2.5,70000),
      edge(-1),edge(1),
      // Leading edges of the fins lean back by about 53 degrees.
      flat([-6,2.6,-5.4],[.6,.8,0],1.2,.1,100000),
      flat([-6,2.6,5.4],[.6,.8,0],1.2,.1,100000),
      flat([-9.3,.3,0],[-1,0,0],12,1.5,45000),
    ])
  }
  return list
}
