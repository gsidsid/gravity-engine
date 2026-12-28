import type { StationBox } from '../../simulation/sites'
import { type Route, pointOn } from '../mobility/lines.ts'
import { approachPlan } from '../mobility/approach.ts'

export type Reading = 'lamp' | 'lift' | 'route' | 'repair'
type Seat = {
  x:number, y:number, z:number, at:number, direction:number,
  reading:Reading, district:number, mode:number
}
const seats = new WeakMap<Route,Seat[]>()
export const outrigger = 7.618

// Regional tangents have a lift at either end, not a through road. Face
// every board into right-hand traffic, including the warning BEFORE a
// closed shoulder. Only a lamp stands directly over the maintenance rig.
// Distances are measured on the uncut route, independent of grade breaks.
export function regionalSeats(line:Route):Seat[] {
  const cached=seats.get(line)
  if(cached)return cached
  const result:Seat[]=[]
  const {length,mode}=line
  if(line.from<0||length<55)return result
  const narrow=mode===3
  const first=Math.min(43,length/2), last=length-first
  const anchors:{at:number, direction:number, reading:Reading}[]=[]
  const reserve=(at:number,direction:number,reading:Reading)=>{
    if(at<first||at>last||anchors.some(q=>Math.abs(q.at-at)<28))return
    anchors.push({at,direction,reading})
  }
  // The maintenance and warning sockets are a matched pair. The
  // shoulder is outside the live lanes so neither lane is marked closed.
  for(const q of approachPlan(line).course)if(q.works){
    reserve(q.at,q.works,'lamp')
    reserve(q.at-q.works*106,q.works,'repair')
  }
  const ahead=Math.max(first,Math.min(length*.33,137))
  reserve(ahead,-1,'lift')
  reserve(length-ahead,1,'lift')
  reserve(first,-1,'lamp')
  reserve(last,1,'lamp')
  // Alternate destination panels between directions. On a long run this
  // gives a driver a reminder at intervals a little under 2 km. Keep
  // junction panels clear of the warning and the work bay itself.
  const runs=Math.floor((length-460)/866)
  for(let i=0;i<runs;i++){
    const x=230+(length-460)*(i+.5)/runs
    if(anchors.every(a=>Math.abs(a.at-x)>132))
      reserve(x,i%2?1:-1,'route')
  }
  anchors.sort((a,b)=>a.at-b.at)
  const add=(at:number,direction:number,reading:Reading)=>{
    const [x,y,z]=pointOn(line,at)
    const district=reading==='lamp'||reading==='repair'?0:direction>0?8:line.purpose
    result.push({x,y,z,at,direction,reading,district,mode})
  }
  for(let i=0;i<anchors.length;i++){
    const q=anchors[i]
    if(i){
      const prev=anchors[i-1].at
      const n=Math.ceil((q.at-prev)/(narrow?44:53))
      for(let j=1;j<n;j++)add(prev+(q.at-prev)*j/n,result.at(-1)!.direction*-1,'lamp')
    }
    add(q.at,q.direction,q.reading)
  }
  seats.set(line,result)
  return result
}

// Only the mast occupies the lower space. Its head and message board
// stay above moving vehicles even on opposite grades either side of a
// crest. Narrow utility spans use an outboard shoe, never the centre.
export function* regionalLampBoxes(line:Route):Generator<{box:StationBox}> {
  for(const q of regionalSeats(line)){
    const {x,y,z,direction}=q, narrow=q.mode===3
    const dx=line.dx*direction,dz=line.dz*direction
    const offset=narrow?outrigger:0
    const lo=narrow?.875:1.006, hi=narrow?16.54:18.92
    const width=narrow?.595:.697
    yield {box:[x-dz*offset,z+dx*offset,1.42,width,y+lo,hi-lo,dx,-dz]}
    const bottom=narrow?9.78:12.12
    const a=narrow?-4.57:-11.58, b=narrow?8.215:q.reading==='lamp'?11.58:13.53
    const mid=(a+b)*.5
    yield {box:[x-dz*mid,z+dx*mid,2.069,(b-a)*.5,y+bottom,hi-bottom,dx,-dz]}
  }
}
