import {flatFin,flatWing,wing} from '../vessel/foils.ts'
import {nacelle,nacelleCut,nacelleOffset,nacelleStations} from '../vessel/nacelle.ts'
import {drives} from '../thrusters/layout.ts'
import {clamp,pressureBody,resolveHull,type HullShape} from '../vessel/shape.ts'
import {cross,dot,rotate} from './frames.ts'
import type {Pose,Quat,Triple} from './schema.ts'

// Parts of the drawn hull for the air model of the engine, in body axes: +X
// nose, +Y up, +Z right. The wings and fins come from the functions that draw
// them, so a hull that is redrawn in the yard also flies differently.
export type Part={points_m:Triple[],lifting?:boolean,
  /** Installation and relative dry mass. Omit both for an uninstrumented hull. */
  system?:'hull'|'cockpit'|'tank'|'engine'|'fairing',mass_share?:number,
  thrust_share?:number,release_j_kg?:number,
  /** Part that it hangs on. The others are joined where they touch. */on?:number,
  hinge?:{ends_m:[Triple,Triple],travel_rad:[number,number],rate_rad_s:number}}
export type Patch={offset_m:Triple,normal:Triple,area_m2:number,radius_m:number,rating_pa:number}
export type Frost={ice_m:number,snow_m:number,wet:number}
export type Loads={
  /** Left and right elevon, then left and right rudder. */
  flaps_rad:number[],air_rad_s2:Triple,angle_rad:number[],lift_n:number,drag_n:number,
  /** Full-stick moment per Pa at this Mach number, absent on older saves. */reach_m3?:Triple
  /** Absent until the surfaces were steered once. */stick?:Triple
  /** Lift and side force per radian and Pa while the surfaces hold the angle. */
  slope_m2?:[number,number]
  /** Lift per Pa nose first, with the surfaces holding that angle. */
  rest_m2?:number
}
export type Airframe={
  parts:Part[]
  centers_m:Triple[]
  gyration_m2:Triple[]
  /** Turning force of full stick about each axis, for 1 Pa of dynamic pressure. */
  reach_m3:Triple
  /** Stiffness of the weathercock in pitch and yaw, for 1 Pa. */
  stiffness_m3:[number,number]
  slope_m2:[number,number]
  rest_m2:number
}
// Radius of gyration squared. The jets assume equal inertia about all axes.
const GYRATION=18
/** Rate that full stick asks for with assist. Same as the limit of the jets. */
const RATE=Math.PI/3
const SETTLE=.35
// Time in which the surfaces take up a new trim, in seconds.
const TRIM=.055
/** Travel and speed of the elevons and rudders. */
export const elevon={travel:.45,rate:1.2},rudder={travel:.4,rate:1.2}
export const inertia=(mass:number)=>mass*GYRATION

const mm=(v:number)=>Math.round(v*1000)/1000
const point=(x:number,y:number,z:number):Triple=>[mm(x),mm(y),mm(z)]

/** Slices of the pressure hull. Each is convex, and together they follow it. */
function body(shape:HullShape):Part[]{
  const at=pressureBody(shape)
  const ring=(x:number)=>{
    const {center,width,height,curvature:n}=at(x)
    return Array.from({length:20},(_,i)=>{
      const a=(i+.5)*Math.PI/10,c=Math.cos(a),b=Math.sin(a)
      const r=(Math.abs(c)**n+Math.abs(b)**n)**(-1/n)
      const limit=nacelleCut(x)
      return point(x,center+height*.5*r*c,clamp(width*.5*r*b,-limit,limit))
    })
  }
  const cuts=[-9.32,-7.6,-4.5,0,4,7.4,9.3,10.6,11.4,11.883]
  // Structural bays from the exhausts to the radome. The two nose
  // fairings can be stripped without opening the pressure cabin.
  const occupants=['engine','fairing','tank','tank','hull','cockpit','cockpit','fairing','fairing'] as const
  const dry=[6,6,12,12,10,9,6,2,1]
  return cuts.slice(1).map((x,i)=>({points_m:[...ring(cuts[i]),...ring(x)],system:occupants[i],mass_share:dry[i],
    thrust_share:i===0?drives[2][1]**2:undefined}))
}
/** The side engines are appended to preserve the part numbers of saved flights. */
export const nacelleIds=[17,18] as const
const stems=[...nacelleIds,...nacelleIds]
function outboard(shape:HullShape,side:-1|1):Part{
  const points_m:Triple[]=[]
  for(const x of nacelleStations){
    const {center,width,height,curvature:n}=nacelle(shape,x)
    const z=nacelleOffset(x),cut=nacelleCut(x)
    if(z+width/2<=cut)continue
    // Circumferential samples and the two exact inboard seam points.
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5,c=Math.cos(a),s=Math.sin(a)
      const r=(Math.abs(c)**n+Math.abs(s)**n)**(-1/n)
      const b=z+width*.5*r*c
      if(b>cut)points_m.push(point(x,center+height*.5*r*s,side*b))
    }
    if(z-width/2<=cut){
      const h=height*.5*(1-Math.abs(2*(cut-z)/width)**n)**(1/n)
      for(const k of [-1,1])points_m.push(point(x,center+k*h,side*cut))
    }
  }
  // A frangible attachment lets go before the engine itself shatters.
  return {points_m,system:'engine',mass_share:7,on:1,release_j_kg:142,thrust_share:drives[side>0?0:1][1]**2}
}
function foils(shape:HullShape,first:number):Part[]{
  const fixed:Part[]=[],turned:Part[]=[]
  const list=[-1,1].map(s=>[flatWing(s,shape),elevon] as const).concat([-1,1].map(s=>[flatFin(s),rudder] as const))
  for(const [{lead,deep,rear,flap,hinge},{travel,rate}] of list){
    // Square to the flat side of the foil.
    const up=[lead[1].y-lead[0].y,lead[1].z-lead[0].z],length=Math.hypot(...up)
    const n=[up[1]/length,-up[0]/length]
    const main=Math.max(...n.map(Math.abs))
    // Both faces of the edge, moved back by `gap`.
    const faces=(edge:typeof lead,size=1,gap=0)=>edge.flatMap(({x,y,z,half})=>[-1,1].map(k=>
      point(x-gap,y+k*half*size*main*n[0],z+k*half*size*main*n[1])))
    const [a,b]=hinge.map(p=>point(...p))
    const wing=fixed.length<2
    fixed.push({points_m:[...faces(lead,.6),...faces(deep),...faces(rear)],lifting:true,mass_share:wing?8:1.5,on:stems[fixed.length]})
    turned.push({points_m:[...faces(flap[0],.95,.01),...faces(flap[1],.5)],lifting:true,mass_share:wing?1:.5,on:first+turned.length,
      hinge:{ends_m:[a,b],travel_rad:[-travel,travel],rate_rad_s:rate}})
  }
  return [...fixed,...turned]
}
const listed=new WeakMap<HullShape,Part[]>()
const standard=resolveHull()
/** Air model parts of the hull, or of the standard one. */
export function partsOf(hull:HullShape=standard):Part[]{
  let parts=listed.get(hull)
  if(!parts){
    const shape=resolveHull(hull)
    const slices=body(shape)
    listed.set(hull,parts=[...slices,...foils(shape,slices.length),outboard(shape,-1),outboard(shape,1)])
  }
  return parts
}
/** Longest step that follows the swing of the nose into the wind. */
export function flightStep(frame:Airframe,pressure:number,mass:number){
  const rate=Math.sqrt(pressure*Math.max(0,...frame.stiffness_m3)/inertia(mass))
  return clamp(.12/Math.max(rate,1e-6),.02,.25)
}

/** Stick for the control surfaces. With assist it asks for a rate and corrects
 * itself by the push that the air gave in the last step, so it also trims.
 * Without assist the pilot moves the surfaces directly. */
export function surfaces(frame:Airframe,axes:Triple,assist:boolean,pose:Pose,pressure:number,mass:number,dt:number,last?:Loads,rotational?:Triple):Triple{
  if(!assist)return axes
  // Tail first the surfaces push the other way, and across the flow they stall.
  const along=headway(last)
  const reach=last?.reach_m3??frame.reach_m3
  // Fade the rate loop through broadside and when the remaining
  // acceleration falls below its usable trim resolution. In thin air
  // the stick can still move a hinge but cannot make up lost torque.
  const attached=clamp(Math.abs(along)/.3)
  // A share for the length of the step, so the frame rate does not matter.
  // A flight begins with an endless step and takes the whole trim at once, so
  // it does not begin with a jolt.
  const share=-Math.expm1(-dt/TRIM)
  return axes.map((axis,i)=>{
    const power=pressure*reach[i]*along/(rotational?.[i]??inertia(mass))
    const gain=clamp(Math.abs(power)/.02)
    const wanted=(axis*RATE-pose.omega_rad_s[i])/SETTLE
    const direct=axis*Math.sign(along)
    const rate=power===0?direct:clamp((last?.stick?.[i]??0)+share*(wanted-(last?.air_rad_s2[i]??0))/power,-1,1)
    return attached*(direct+(rate-direct)*gain)
  }) as Triple
}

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

/** Both angles are measured from +X. A pure sideslip can stall
 * the surfaces even when pitch is zero. */
function headway(last?:Loads){
  const [pitch=0,slip=0]=last?.angle_rad??[]
  return Math.sign(Math.cos(pitch))/Math.hypot(1,Math.tan(pitch),Math.tan(slip))
}

/** Jets hand over to the surfaces in thick air, as long as the nose leads. */
export function jetShare(frame:Airframe,pressure:number,mass:number,last?:Loads,rotational?:Triple){
  // Match the full jet acceleration in sandbox.rs (100 degrees/s²).
  const reach=last?.reach_m3??frame.reach_m3
  const authority=rotational?pressure*Math.min(...reach.map((moment,i)=>moment/rotational[i])):
    pressure*Math.min(...reach)/inertia(mass)
  return 1-clamp(authority/(100*Math.PI/180))*clamp((headway(last)-.7)/.2)
}

/** Patches of the outer skin that heat, ice and water are worked out for. */
export const skinNames=['nose','belly','roof','left','right','leftEdge','rightEdge','leftFin','rightFin','tail'] as const
/** Part of `Hardware` behind each patch. */
export const skinParts=['nose','cabin','cabin','cabin','cabin','pod','pod','drive','drive','drive'] as const
const skins=new WeakMap<HullShape,Patch[]>()
export function skinOf(hull:HullShape=standard):Patch[]{
  let list=skins.get(hull)
  if(!list){
    const shape=resolveHull(hull)
    const edges=(v:number)=>[0,1].map(u=>wing(1,1,shape)(u,v))
    const n=64
    let half=0
    for(let i=0;i<n;i++){
      const [rear,front]=edges((i+.5)/n)
      half+=(front[0]-rear[0])*(shape.span*.5-1.407)/n
    }
    const root=edges(0)[1],tip=edges(1)[1]
    // The edge faces forward and out, at right angles to its sweep.
    const back=root[0]-tip[0],out=tip[2]-root[2],length=Math.hypot(back,out)
    const edge=(s:number):Patch=>({offset_m:[(root[0]+tip[0])/2,0,s*(root[2]+tip[2])/2],
      normal:[out/length,0,s*back/length],area_m2:length*.3,radius_m:.12,rating_pa:120000})
    const flat=(offset_m:Triple,normal:Triple,area_m2:number,radius_m:number,rating_pa:number):Patch=>
      ({offset_m,normal,area_m2,radius_m,rating_pa})
    skins.set(hull,list=[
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
