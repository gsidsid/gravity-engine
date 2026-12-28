import type { StationBox } from '../../simulation/sites'
import type { Gate, Hand } from '../mobility/interlock'
import { radialCut } from '../mobility/interlock.ts'
import type { Orbit, Span } from './survey'

export type Message = 'PORT' | 'EXIT' | '50' | '70' | 'marker'
export type Reading = { text:Message, arrow:Hand, reverse?:boolean }
export type Notice = Reading & {
  x:number,y:number,z:number,dx:number,dz:number,
  hand:Hand,station:number,target:number
}
type Bend={ start:number,end:number,angle:number,rate:number }
const cache=new WeakMap<Orbit,Notice[]>()
const sense=(v:number):Hand=>v<0?-1:1
const wrap=(v:number,d:number)=>v-d*Math.floor(v/d)
const change=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))

// Identify each change of course independently of the tessellation.
// A reverse curve has two outside rails. A bend that passes station
// zero, on the other hand, gets just one set of advance warnings.
export function deflections({spans,length}:Orbit){
  const runs:Bend[]=[]
  for(const {a,b} of spans){
    const angle=change(b.tangent-a.tangent),rate=Math.abs(angle)/a.length
    if(rate<1/720)continue
    const last=runs[runs.length-1],end=a.station+a.length
    if(last&&sense(last.angle)===sense(angle)&&a.station-last.end<23){
      last.end=end
      last.angle+=angle
      last.rate=Math.max(last.rate,rate)
    }else runs.push({start:a.station,end,angle,rate})
  }
  if(runs.length>1){
    const head=runs[0],tail=runs[runs.length-1]
    if(head.start+length-tail.end<23&&sense(head.angle)===sense(tail.angle)){
      tail.end=length+head.end
      tail.angle+=head.angle
      tail.rate=Math.max(tail.rate,head.rate)
      runs.shift()
    }
  }
  return runs.filter(r=>Math.abs(r.angle)>=.27)
}

// A driver can see a gantry well before crossing its station. Treat
// linked deflections as a single warning zone. Otherwise the sign for
// the next bend can sit among the previous bend's opposite arrows.
export const recovery=64
const minimumLead=53
export function sequences(bends:Bend[],length:number){
  const out:{first:Bend,parts:Bend[],straight:number,reverse:boolean,limit:number}[]=[]
  const n=bends.length
  if(!n)return out
  const gap=(i:number)=>wrap(bends[i].start-bends[(i+n-1)%n].end,length)
  let first=0
  for(let i=1;i<n;i++)if(gap(i)>gap(first))first=i
  for(let j=0;j<n;j++){
    const i=(j+first)%n
    const r=bends[i],straight=gap(i)
    if(!j||straight<length&&straight>=minimumLead+recovery){
      out.push({first:r,parts:[r],straight,reverse:false,limit:r.rate})
    }else{
      const zone=out[out.length-1]
      zone.parts.push(r)
      zone.reverse||=sense(zone.first.angle)!==sense(r.angle)
      zone.limit=Math.max(zone.limit,r.rate)
    }
  }
  return out
}

function locate({spans}:Orbit,s:number):Span{
  let i=0,j=spans.length
  while(i+1<j){
    const k=(i+j)>>1
    if(spans[k].a.station<=s)i=k
    else j=k
  }
  return spans[i]
}

// Oncoming traffic follows increasing station. The sign reads along
// the positive transverse axis of that chord. Tie the shoe to the *mitred*
// parapet instead of the interpolated vehicle axis at a winding return.
export function notices(route:Orbit,links:Gate[],index:number){
  const known=cache.get(route)
  if(known)return known
  const list:Notice[]=[],gates=links.filter(p=>p.loop===index)
  const {length}=route
  const gap=(x:number,y:number)=>Math.abs(wrap(x-y+length*.5,length)-length*.5)
  const key=(x:number,z:number)=>Math.floor(x/32)*100000+Math.floor(z/32)
  const lights=new Map<number,typeof route.lamps>()
  for(const lamp of route.lamps){
    const k=key(lamp.x,lamp.z),row=lights.get(k)??[]
    row.push(lamp)
    lights.set(k,row)
  }
  const free=(x:number,z:number)=>{
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const bin=lights.get(key(x,z)+i*100000+j)
      if(bin?.some(q=>(q.x-x)**2+(q.z-z)**2<68))return false
    }
    return true
  }
  const put=(text:Message,hand:Hand,arrow:Hand,target:number,lead:number,adjust:number,room=Infinity,reverse=false)=>{
    for(let j=0;j<=adjust;j++){
      const shift=j%2?(j+1)*.5:-j*.5
      const advance=lead-shift*3
      if(advance>room||((text==='50'||text==='70')&&advance<minimumLead))continue
      const station=wrap(target-advance,length)
      const {a,b}=locate(route,station),d=station-a.station
      if(d<1.34||d>a.length-1.34||(a.opening&&hand<0))continue
      if(gates.some(q=>gap(station,q.station)<54))continue
      const cut=radialCut(a,hand),f=d/a.length
      if(cut&&f>=cut.from-3/a.length&&f<=cut.to+3/a.length)continue
      if(list.some(q=>gap(station,q.station)<(text==='marker'?
        q.text==='marker'?19:13:text==='PORT'?26:60)))continue
      const w=hand*6.226
      const x0=a.x-w*Math.sin(a.tangent),z0=a.z+w*Math.cos(a.tangent)
      const u=b.x-w*Math.sin(b.tangent)-x0,v=b.z+w*Math.cos(b.tangent)-z0
      const x=x0+f*u,z=z0+f*v,l=Math.hypot(u,v)
      if(!free(x,z))continue
      list.push({text,hand,arrow,reverse,x,z,y:a.y+f*(b.y-a.y),dx:u/l,dz:v/l,station,target:wrap(target,length)})
      return true
    }
    return false
  }
  for(const gate of gates){
    const exit=gate.arms.find(arm=>arm.s===-1)
    if(exit)put('PORT',exit.hand,exit.hand,gate.station,136,46)
  }
  for(const {a} of route.spans)if(a.opening)put('EXIT',-1,-1,a.station,94,28)
  const bends=deflections(route)
  for(const zone of sequences(bends,length)){
    const {first:r,straight,reverse,limit}=zone
    const arrow=sense(r.angle),hand=sense(-r.angle)
    // The slowest turn sets the speed for the whole reverse curve.
    const speed=3.6*Math.sqrt(2.24/limit)
    const room=straight-recovery
    put(speed<68?'50':'70',hand,arrow,r.start,Math.min(107,room),36,room,reverse)
  }
  for(const r of bends){
    const n=Math.max(2,Math.min(Math.ceil(Math.abs(r.angle)/.183),Math.ceil((r.end-r.start)/31)))
    for(let i=0;i<n;i++){
      const at=r.start+(i+.4)*(r.end-r.start)/n
      const slack=Math.min(9,at-r.start,r.end-at)
      put('marker',sense(-r.angle),sense(r.angle),at,0,2*Math.floor(slack/3))
    }
  }
  list.sort((a,b)=>a.station-b.station)
  cache.set(route,list)
  return list
}

// Separate the shoe and the cantilever. The driving envelope between
// them is open and remains so at both polarities of the exit.
export function* signBoxes(n:Notice):Generator<{box:StationBox}>{
  const {x,y,z,dx,dz,hand}=n
  const marker=n.text==='marker'
  yield {box:[x,z,1.19,.391,y+.918,marker?3.97:9.82,dx,-dz]}
  const u=marker?0:hand*3.135
  yield {box:[x+u*dz,z-u*dx,1.23,marker?.784:3.67,
    y+(marker?2.626:6.31),marker?2.22:4.43,dx,-dz]}
}
