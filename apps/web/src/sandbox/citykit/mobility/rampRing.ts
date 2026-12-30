import type { Interchange } from '../orbits/interchange'
import type { Passage, Section } from '../orbits/traffic'
import { cruise } from '../orbits/traffic.ts'
import { elevation, slope } from '../orbits/grade.ts'
import type { Gate } from './interlock'

export const turnSpeed=4.52, allowance=5.97
export const wrap=(v:number,m:number)=>v-m*Math.floor(v/m)
export const angle=(v:number)=>Math.atan2(Math.sin(v),Math.cos(v))
type Movement={d:number,x:number,y:number,z:number,dx:number,dz:number,bend:number,grade:number,bank:number}
const factor=(a:number,b:number,t:number)=>a+t*(b-a)
const round=(v:number,m:number)=>v-m*Math.round(v/m)
function interval<T>(a:T[],f:(v:T)=>number,t:number){
  let l=0,r=a.length
  while(l+1<r){
    const j=(l+r)>>>1
    if(f(a[j])<=t)l=j
    else r=j
  }
  return l
}
const mark=(r:Passage)=>r.a.station

/** A radial interchange uses the middle belt lane. The two outer lanes
 * retain their own clocks, including the existing motorway slot swaps.
 * All stations below are unwrapped metres from this particular gate. */
export function ring(gate:Gate,chunks:Section[],links:Interchange){
  const road=chunks.flatMap(q=>q.spans)
  const {length,lanes}=chunks[0],seconds=road[road.length-1].exit
  const origin=gate.station
  const station=(r:Passage)=>round(r.a.station-origin,length)
  const near=road.filter(r=>Math.abs(station(r))<=120+r.a.length)
  const jumps=road.map(r=>angle(r.b.tangent-r.a.tangent))
  const chain=new Float64Array(road.length+1)
  const heading=new Float64Array(road.length+1)
  for(const [i,{a,b}] of road.entries()){
    chain[i+1]=chain[i]+Math.hypot(a.length,b.y-a.y)
    heading[i+1]=heading[i]+jumps[i]
  }
  const odometer=(s:number)=>{
    const x=origin+s,d=wrap(x,length),i=interval(road,mark,d)
    const {a}=road[i]
    return factor(chain[i],chain[i+1],(d-a.station)/a.length)+Math.floor(x/length)*chain[road.length]
  }
  const yaw=(s:number)=>{
    const x=origin+s,d=wrap(x,length),i=interval(road,mark,d)
    const {a}=road[i]
    return -heading[i]-jumps[i]*(d-a.station)/a.length-Math.floor(x/length)*heading[road.length]
  }
  function point(d:number):Movement{
    const q=wrap(origin+d,length),i=interval(road,mark,q),{a,b,road:bed}=road[i]
    const u=(q-a.station)/a.length,v=a.tangent+jumps[i]*u
    const x=factor(a.x,b.x,u),z=factor(a.z,b.z,u),t=slope(bed,x,z)
    const dx=Math.cos(v),dz=Math.sin(v),grade=t.dx*dx+t.dz*dz
    return {x,y:elevation(bed,x,z,t),z,dx,dz,d,grade,bend:-jumps[i]/a.length,
      bank:(t.dx*dz-t.dz*dx)/Math.hypot(1,grade)}
  }

  // Resolve the gap in the adjacent lane at the actual intersection of
  // the two wheel paths. A motorway slot can arrive several seconds off
  // its usual phase. Invert the same displacement used by circulate().
  function crossing(r:Passage,u:number,hand:number){
    const lane=lanes[hand<0?0:2],link=links.ring.get(lane)
    const {initial,acceleration,entry,a}=r
    const target=entry+2*a.length*u/(initial+Math.sqrt(initial**2+2*acceleration*a.length*u))
    const rate=lane.speed/cruise,step=lane.step/rate
    const zero=(target-lane.index*67/cruise)/rate
    function slot(k:number){
      const at=zero-k*step
      if(!link)return at
      // The centre of an existing motorway opening is never inside the
      // A1 turn. A cut extending across the lap splice can still shift
      // which unwrapped slot owns a car just outside that opening.
      const advance=(h:number)=>{
        const phase=target+h*rate,laps=Math.floor(phase/seconds)
        const trip=link(k-laps*lane.count,at+h,phase-laps*seconds)
        return round(trip.phase-target,seconds)/rate
      }
      if(Math.abs(advance(0))<1e-7)return at
      let l=-11,h=11
      for(let j=0;j<17;j++){
        const t=(l+h)*.5
        if(advance(t)<0)l=t
        else h=t
      }
      return at+.5*(l+h)
    }
    return function window(time:number){
      const k=Math.floor((zero-time)/step)
      let prev=slot(k+2),best=-Infinity,wait=0
      for(let i=k+1;i>=k-2;i--){
        const next=slot(i)
        const shift=Math.max(-allowance,Math.min(allowance,(prev+next)*.5-time))
        const gap=Math.min(time+shift-prev,next-time-shift)
        const score=gap-.184*Math.abs(shift)
        if(score>best){best=score;wait=shift}
        prev=next
      }
      return wait
    }
  }

  // Reuse the original limits in every bend and grade. A local slow
  // section extends far enough to make each turn at constant speed.
  const cuts=[0,length]
  for(const {a} of road)cuts.push(wrap(a.station-origin,length))
  for(let d=5;d<=240;d+=5)cuts.push(d,length-d)
  cuts.sort((a,b)=>a-b)
  const stations=cuts.filter((d,i)=>!i||d-cuts[i-1]>1e-7)
  const stops=stations.map(d=>{
    const q=wrap(origin+d,length),r=road[interval(road,mark,q)]
    const speed=Math.sqrt(r.initial**2+2*r.acceleration*(q-r.a.station))*lanes[1].speed/cruise
    const limit=Math.sqrt(turnSpeed**2+2*(d<length*.5?1.37:1.81)*Math.max(0,Math.min(d,length-d)-45))
    return {d,speed,limit,t:0,v:0}
  })
  function clock(scale:number){
    let t=0
    for(let i=0;i<stops.length;i++){
      const p=stops[i]
      p.v=Math.min(p.limit,p.speed*scale)
      if(i)t+=2*(p.d-stops[i-1].d)/(p.v+stops[i-1].v)
      p.t=t
    }
    return t
  }
  const natural=clock(1)
  function fit(period:number){
    const groups=Math.ceil(natural/period),lap=groups*period
    let a=.5,b=1
    for(let i=0;i<33;i++){
      const m=(a+b)*.5
      if(clock(m)>lap)a=m
      else b=m
    }
    clock((a+b)*.5)
    function travel(t:number){
      const f=wrap(t,lap)
      const i=Math.min(stops.length-2,interval(stops,p=>p.t,f)),p=stops[i],q=stops[i+1]
      const u=f-p.t,k=(q.v-p.v)/(q.t-p.t)
      return {d:p.d+u*(p.v+.5*k*u)+Math.floor(t/lap)*length,brake:Math.min(1,Math.max(0,(-k-.21)*.74))}
    }
    function at(d:number){
      const m=wrap(d,length)
      const i=Math.min(stops.length-2,interval(stops,p=>p.d,m)),p=stops[i],q=stops[i+1]
      const k=(q.v-p.v)/(q.t-p.t),x=m-p.d
      return p.t+2*x/(p.v+Math.sqrt(p.v**2+2*k*x))+Math.floor(d/length)*lap
    }
    return {travel,at,groups,lap}
  }
  return {gate,length,lanes,chunks,point,near,station,crossing,odometer,yaw,fit}
}

export type Ring=ReturnType<typeof ring>
export type Driving=ReturnType<Ring['fit']>
