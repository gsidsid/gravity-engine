import type { Capital } from '../../urban/chart'
import { address } from '../../urban/chart.ts'
import { orbits, type Orbit } from '../orbits/survey.ts'
import { radialGates, type Gate } from './interlock.ts'
import { type PortRail, portRail, trunkEnds } from './portway.ts'
import { approachPlan } from './approach.ts'
import { type Route, localPoint, pointOn } from './lines.ts'
import { clearLamp, levelEnd } from '../garages/portPlan.ts'

export type MotorLink=Route & {start:number, atrium:boolean}
export type Expressway={gates:Gate[],roads:MotorLink[],depth:number}
const saved=new WeakMap<Capital['wards'],Expressway>()
const none:Expressway={gates:[],roads:[],depth:0}
const step=32, approach=128, lobby=74
const names=['alpine','badlands','ice'] as const

// The A1 road, contact chart and traffic all consume one profile. The
// worker measured soil and the other civil works after buying the plots.
// Overlay the short list of houses facing this road and both orbitals.
function alignment(city:Capital,p:PortRail,rings:Orbit[]){
  const path=city.arterial!.map(([ceiling,earth,free],i)=>({
    at:p.length+step*(i+1),ceiling,earth,free:!!free,
  }))
  function project(x:number,z:number){
    return [(x-p.x)*p.dx+(z-p.z)*p.dz,(z-p.z)*p.dx-(x-p.x)*p.dz]
  }
  function protect(a:number,b:number,top:number,stop=true){
    const start=Math.max(0,Math.ceil((a-18-p.length)/step)-1)
    const end=Math.min(path.length-1,Math.floor((b+18-p.length)/step)-1)
    for(let i=start;i<=end;i++){
      path[i].ceiling=Math.max(path[i].ceiling,top)
      if(stop)path[i].free=false
    }
  }
  for(const w of city.wards){
    const [x,z,u,v,y,,c,s,first,count]=w
    const [along,across]=project(x,z)
    if(Math.abs(across)>u+v+27||along+u+v<p.length)continue
    const a=Math.abs(c*p.dx-s*p.dz),b=Math.abs(s*p.dx+c*p.dz)
    if(Math.abs(across)>u*b+v*a+26)continue
    for(let j=first;j<first+count;j++){
      const [i,k,r,t,h,f,,turn]=address(city,j)
      const [d,offset]=project(...localPoint(w,i,k))
      const l=r*a+t*b,m=r*b+t*a
      if(Math.abs(offset)>(turn%2?l:m)+26)continue
      const half=turn%2?m:l
      protect(d-half,d+half,y+h+(f>=9&&f<16?22:0))
    }
  }
  for(const ring of rings){
    for(const {a,b} of ring.spans){
      const [i,j]=project(a.x,a.z),[k,l]=project(b.x,b.z)
      if(Math.min(j,l)>47||Math.max(j,l)<-47)continue
      protect(Math.min(i,k)-16,Math.max(i,k)+16,Math.max(a.y,b.y)+32)
    }
    for(const q of ring.posts){
      const [i,j]=project(q.x,q.z)
      if(Math.abs(j)<40)protect(i-28,i+28,q.y+12)
    }
  }
  return path
}

type Site=ReturnType<typeof alignment>[number]
type Seat={index:number,level:number}
/** Bearings can move at most 3 m from their surveyed centre. Minimise
 * deviation from the preferred span with a stiffer penalty on long spans.
 * A short first and last span carry the suspended interchange towers. */
function bearings(path:Site[],start:number,end:number,step:number,atrium:boolean){
  const options:Seat[]=[{index:0,level:0}]
  const n=Math.round((end-start)/step)
  for(const q of path){
    if(!q.free||q.at<start+(atrium?120:85)||q.at>end-85)continue
    options.push({index:Math.round((q.at-start)/step),level:q.earth-5})
  }
  options.push({index:n,level:0})
  const best=new Float64Array(options.length).fill(Infinity),previous=new Int32Array(options.length)
  best[0]=0
  for(let k=1;k<options.length;k++){
    for(let j=k-1;j>=0;j--){
      const span=(options[k].index-options[j].index)*step
      if(span>650&&Number.isFinite(best[k]))break
      if(span<114&&j>0&&k+1<options.length)continue
      const stay=(!j&&!atrium)||k+1===options.length
      const distance=span-(stay?141:261)
      const cost=best[j]+distance*distance*(stay?3.8:1)+950+Math.max(0,span-352)**2*9
      if(cost>=best[k])continue
      previous[k]=j
      best[k]=cost
    }
  }
  const seats:Seat[]=[]
  for(let i=previous[options.length-1];i;i=previous[i])seats.push(options[i])
  return seats.reverse()
}

function span(p:PortRail,path:Site[],start:number,end:number,low:number,high:number,id:number):MotorLink{
  const length=end-start,atrium=id===0
  const n=Math.ceil(length/6),step=length/n
  const seats=bearings(path,start,end,step,atrium)
  const feet:Route['feet']=seats.map(({index,level})=>[index,level])
  // Every bearing has a level bridge cap. Keep both cantilevers level
  // from the lift back through their first piers. Drains and the moving
  // platens therefore never cross a kink in the wearing course.
  const stops:number[]=[0]
  const constrained=new Set<number>()
  function level(first:number,last:number){
    const a=stops.at(-1)!
    if(first>a){
      const pieces=Math.max(1,Math.round((first-a)*step/68))
      for(let k=1;k<=pieces;k++)stops.push(a+Math.round(k*(first-a)/pieces))
    }
    if(last>stops.at(-1)!){
      constrained.add(stops.length)
      stops.push(last)
    }
  }
  const half=Math.ceil(23/step)
  if(atrium)level(0,Math.ceil(levelEnd/step))
  for(let i=0;i<seats.length;i++){
    const a=seats[i].index
    level(!i&&!atrium?0:a-half,i+1===seats.length?n:a+half)
  }
  if(stops.at(-1)!<n)level(n-Math.ceil(73/step),n)
  const h=new Float64Array(stops.length)
  h[0]=low+(atrium?180:84)
  h[h.length-1]=high+84
  let index=0
  for(let i=1;i<stops.length;i++){
    const a=start+step*stops[i-1],b=start+step*stops[i]
    while(index+1<path.length&&path[index].at<a-36)index++
    let limit=0
    for(let j=index;j<path.length&&path[j].at<=b+36;j++)limit=Math.max(limit,path[j].ceiling+41)
    h[i-1]=Math.max(h[i-1],limit)
    h[i]=Math.max(h[i],limit)
  }
  const delta=(i:number)=>constrained.has(i)?0:.025*(stops[i]-stops[i-1])*step
  for(let i=1;i<h.length;i++)h[i]=Math.max(h[i],h[i-1]-delta(i))
  for(let i=h.length-2;i>=0;i--)h[i]=Math.max(h[i],h[i+1]-delta(i+1))
  const profile:number[]=[h[0]]
  for(let i=1;i<h.length;i++){
    const count=stops[i]-stops[i-1]
    for(let k=1;k<=count;k++)profile.push(h[i-1]+(h[i]-h[i-1])*k/count)
  }
  return {start,atrium,from:-id-1,to:-id-2,purpose:4,mode:1,
    x:p.x+p.dx*start,z:p.z+p.dz*start,dx:p.dx,dz:p.dz,length,level:[low,high],profile,feet}
}

/** One shared frame per tower. The local +X axis always points up
 * the road towards the first bearing, including the reverse abutment. */
export function towers(line:MotorLink) {
  return [0,1].map(end=>{
    const d=end?-1:1
    const [x,y,z]=pointOn(line,end*line.length)
    const index=line.feet[end?line.feet.length-1:0]?.[0]
    const at=index===undefined?end*line.length:line.length*index/(line.profile.length-1)
    return {x,y,z,dx:d*line.dx,dz:d*line.dz,depth:y-line.level[end],
      station:!end&&line.atrium,span:Math.abs(at-end*line.length),rise:pointOn(line,at)[1]-y}
  })
}

/** Share the exact sockets with the flight collision chart. Place
 * direction boards outside the cable fans and lamps between the two
 * carriageways. Skip a station if its mast would land in a gantry. */
export function roadside(line:MotorLink){
  const result:{x:number,y:number,z:number,route:boolean,approach:boolean,opening?:boolean}[]=[]
  const masts=towers(line).filter(t=>!t.station)
  const {checks,course}=approachPlan(line)
  const closures=course.filter(q=>q.works)
  // The blade at chainage 51 m serves both inbound lanes all the way
  // back to the airport security hall. A median truss at even 60 m
  // cuts the cap line. Keep only low shielded lights inside that run.
  // An unscreened approach without a control reserves its whole radius
  // of legibility, ending well before the cable stays at the next lift.
  const screen=line.atrium?checks[0]?.at??Math.min(386,line.length*.58):0
  const first=57.83, last=screen-42.45
  if(last>first) {
    const bays=Math.ceil((last-first)/12.8)
    for(let j=0;j<=bays;j++){
      const d=first+(last-first)*j/bays
      const [x,y,z]=pointOn(line,d)
      result.push({x,y,z,route:false,approach:true,opening:clearLamp(d)})
    }
  }
  const n=Math.max(2,Math.round(line.length/61))
  let count=1
  for(let i=1;i<n;i++){
    const d=line.length*i/n
    if(checks.some(q=>Math.abs(d-q.at)<42))continue
    let room=true,inside=closures.some(q=>Math.abs(d-q.at)<q.length*.5+6)
    for(const {span,dx,dz} of masts){
      const t=dx===line.dx&&dz===line.dz?d:line.length-d
      if(Math.abs(t-span)<17)room=false
      if(t<span+Math.min(150,.46*span)+12)inside=true
    }
    if(!room)continue
    const [x,y,z]=pointOn(line,d),route=!inside&&count>=6
    // Preserve the route cadence beyond the control station.
    if(d>=screen)result.push({x,y,z,route,approach:false})
    count=route?0:count+1
  }
  return result
}

export function airport(city:Capital):Expressway{
  const previous=saved.get(city.wards)
  if(previous)return previous
  const p=portRail(city)
  if(!p||!city.arterial?.length)return none
  const loops=orbits(city).loops
  const gates=radialGates(city,loops)
  if(!gates.length)return none
  const path=alignment(city,p,loops)
  let start=p.length-64,y=p.y+lobby
  const roads:MotorLink[]=[]
  for(const g of gates){
    const end=g.distance-approach
    if(end-start<325||!g.arms.some(a=>a.s<0))break
    roads.push(span(p,path,start,end,y,g.y,roads.length))
    if(!g.arms.some(a=>a.s>0))break
    start=g.distance+approach
    y=g.y
  }
  const result={gates:gates.slice(0,roads.length),roads,depth:trunkEnds[names[city.gate![6]]].depth}
  saved.set(city.wards,result)
  return result
}
