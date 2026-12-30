import type { Capital } from '../../urban/chart'
import type { V } from '../../vessel/geometry'
import type { Mark } from '../orbits/alignment'
import { elevation, grade, halfWidth } from '../orbits/grade.ts'
import type { Orbit } from '../orbits/survey'
import { portRail, type PortRail } from './portway.ts'

export type Hand = -1 | 1
export type Arm = { s:Hand, hand:Hand, edge:V[] }
export type Gate = {
  distance:number, y:number, loop:number, station:number,
  x:number, z:number, dx:number, dz:number, tx:number, tz:number,
  arms:Arm[]
}
export const entrance=24, sill=94, shoulder=13.78
type Clip={ from:number,to:number,first:boolean,last:boolean }
type Split={ mark:Mark,hand:Hand,clip:Clip }
type Crossing=Omit<Gate,'arms'>
const gates=new WeakMap<Orbit[],Gate[]>()
const cuts=new WeakMap<Mark,Partial<Record<Hand,Clip>>>()

// An existing 110 m merge is a different construction joint. These
// fractions apply to one side of a single chord and never change the
// centreline, the shared tangents, the timing schedule or the other kerb.
export function radialCut(mark:Mark,hand:number){
  return cuts.get(mark)?.[hand as Hand]
}

function crossings(p:PortRail,route:Orbit,loop:number){
  const hits:Crossing[]=[]
  for(const {a,b} of route.spans){
    const u=(a.z-p.z)*p.dx-(a.x-p.x)*p.dz
    const v=(b.z-p.z)*p.dx-(b.x-p.x)*p.dz
    if((u>=0)===(v>=0)||a.opening)continue
    const f=u/(u-v),x=a.x+f*(b.x-a.x),z=a.z+f*(b.z-a.z)
    const distance=(x-p.x)*p.dx+(z-p.z)*p.dz
    if(distance<=1500)continue
    hits.push({distance,x,z,loop,y:elevation(grade(a,b),x,z),station:a.station+f*a.length,
      dx:p.dx,dz:p.dz,tx:a.dx*p.dx+a.dz*p.dz,tz:a.dz*p.dx-a.dx*p.dz})
  }
  return hits.sort((a,b)=>a.distance-b.distance)
}

// Keep the true outer asphalt edge, including every intermediate
// expansion joint. Edges point along increasing P1-local Z, independently
// of the direction of traffic on the selected belt.
function approach(c:Crossing,route:Orbit,s:Hand,install:Split[]):Arm|undefined {
  const hand=c.tz*s>0?-1:1
  const local=(p:Mark):V=>{
    const x=p.x-Math.sin(p.tangent)*hand*halfWidth-c.x
    const z=p.z+Math.cos(p.tangent)*hand*halfWidth-c.z
    return [x*c.dx+z*c.dz,p.y-c.y,z*c.dx-x*c.dz]
  }
  const pieces:{a:V,b:V}[]=[]
  for(const {a,b} of route.spans){
    const gap=Math.abs(c.station-a.station)
    if(Math.min(gap,route.length-gap)>a.length+112)continue
    const l=local(a),r=local(b),dz=r[2]-l[2]
    if(Math.abs(dz)<1e-8)continue
    const p=(-entrance-l[2])/dz,q=(entrance-l[2])/dz
    const from=Math.max(0,Math.min(p,q)),to=Math.min(1,Math.max(p,q))
    if(to-from<1e-8)continue
    // The first ordinary chord after a return curve still shares its
    // last mark. Protect the curve and its 24 m work area, while leaving
    // the rest of that long straight chord available for a side road.
    if(a.opening||(a.junction&&b.junction)||(a.junction&&from*a.length<24)||
      (b.junction&&(1-to)*a.length<24)||Math.sign(dz)!==Math.sign(c.tz))return
    const edge=(f:number):V=>[l[0]+(r[0]-l[0])*f,l[1]+(r[1]-l[1])*f,l[2]+dz*f]
    const u=edge(from),v=edge(to)
    if(Math.max(Math.abs(u[0]),Math.abs(v[0]))>sill-36)return
    install.push({mark:a,hand,clip:{from,to,first:Math.abs(u[2])>=entrance-1e-6,
      last:Math.abs(v[2])>=entrance-1e-6}})
    pieces.push(dz>0?{a:u,b:v}:{a:v,b:u})
  }
  pieces.sort((p,q)=>p.a[2]-q.a[2])
  if(!pieces.length)return
  const edge=[pieces[0].a]
  for(const {a,b} of pieces){
    const prev=edge[edge.length-1]
    if(Math.hypot(prev[0]-a[0],prev[1]-a[1],prev[2]-a[2])>1e-5)return
    edge.push(b)
  }
  if(Math.abs(edge[0][2]+entrance)+Math.abs(edge[edge.length-1][2]-entrance)>1e-5)return
  return {s,hand,edge}
}

function reserve(c:Crossing,route:Orbit,both:boolean) {
  const install:Split[]=[],arms:Arm[]=[]
  for(const s of [-1,1] as const){
    if(s===1&&!both)continue
    const arm=approach(c,route,s,install)
    if(!arm)return
    arms.push(arm)
  }
  for(const {mark,hand,clip} of install){
    const pair=cuts.get(mark)??{}
    pair[hand]=clip
    cuts.set(mark,pair)
  }
  // All standard shoulder lamps sit on the positive side. Keep the row
  // on the closed side of a T intact, including its collision proxies.
  if(arms.some(arm=>arm.hand===1)){
    route.lamps=route.lamps.filter(lamp=>{
      const x=lamp.x-c.x,z=lamp.z-c.z
      return Math.abs(x*c.dx+z*c.dz)>sill-30||Math.abs(z*c.dx-x*c.dz)>entrance+3.17
    })
  }
  return {...c,arms}
}

export function radialGates(city:Capital,loops:Orbit[]):Gate[]{
  // Earlier city plans have continuous ring kerbs and no A1 viaduct.
  if(!('arterial' in city)||!Array.isArray(city.arterial)||!city.arterial.length)return []
  const saved=gates.get(loops)
  if(saved)return saved
  const p=portRail(city)
  if(!p||!loops.length)return []
  const result:Gate[]=[]
  for(let i=0;i<loops.length;i++){
    const rows=crossings(p,loops[i],i)
    if(i!==0)rows.reverse()
    for(const crossing of rows){
      const gate=reserve(crossing,loops[i],i===0)
      if(!gate)continue
      result.push(gate)
      break
    }
  }
  result.sort((a,b)=>a.distance-b.distance)
  gates.set(loops,result)
  return result
}

// Piecewise linear in the *outer* edge, where both asphalt triangles of
// the original span meet a level transverse cut. This remains exact on
// steep, skewed and multi-chord intersections.
export function joint(arm:Arm,z:number):V {
  const edge=arm.edge
  let i=1
  while(i+1<edge.length&&edge[i][2]<z)i++
  const l=edge[i-1],r=edge[i],t=(z-l[2])/(r[2]-l[2])
  return [l[0]+(r[0]-l[0])*t,l[1]+(r[1]-l[1])*t,z]
}
