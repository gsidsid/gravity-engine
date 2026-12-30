import type { Capital } from '../../urban/chart'
import { r2Ride } from './r2.ts'
import { shuttle } from './platform.ts'
import { Queue, type Position } from './interchanges.ts'
import { lines, pointOn, type Route } from './lines.ts'
import { duration, length, type Leg } from './footsteps.ts'
import type { Railway, Service } from './metro'

export type Access={cost:number,legs:Leg[]}
export type Boarding=Map<number,Access>
type State={
  stop:number, line:string, cost:number,
  prior?:State, ride?:Service, wait:number, walk?:Leg[]
}

// The public pavement ends at a ticket hall. An unmodelled link
// across a vestibule is kept separate from a bus or a real platform.
function transfer(a:Position,b:Position):Leg {
  const path=[a,b]
  const seconds=19+Math.abs(a[1]-b[1])/8+Math.hypot(a[0]-b[0],a[2]-b[2])/1.4
  return {mode:'transfer',path,geometry:'reservation',metres:length(path),seconds}
}
function interurban(line:Route,from:Position,to:Position,back:boolean,service:Service){
  if(line.mode===2){
    const route=r2Ride(line,back)
    for(const leg of route)if(leg.mode==='regional')leg.line=service.line
    const last=route[route.length-1].path
    return [transfer(from,route[0].path[0]),...route,transfer(last[last.length-1],to)]
  }
  const n=line.profile.length-1,dx=line.length/n
  const path=[pointOn(line,-13.9)]
  for(let i=1;i<n;i++){
    if(Math.abs(line.profile[i-1]+line.profile[i+1]-2*line.profile[i])>1e-7)
      path.push(pointOn(line,i*dx))
  }
  path.push(pointOn(line,line.length+13.9))
  if(back)path.reverse()
  const start=transfer(from,path[0])
  const end=transfer(path[path.length-1],to)
  const meters=length(path)
  const ride:Leg={mode:service.mode,line:service.line,geometry:'structure',path,metres:meters,
    seconds:24+meters/(line.mode===1?30:17)}
  return [start,ride,end]
}

type Lines=Pick<Railway,'board'|'stops'>
function itinerary(city:Capital,{stops,board}:Lines){
  const scheduled=new Map<Service,Leg[]>()
  const platform=new Map<number,Route>()
  for(const r of lines(city))platform.set(board[r.from],r)
  function servicePath(i:number,r:Service):Leg[]{
    let legs=scheduled.get(r)
    if(legs)return legs
    const j=r.to,a=stops[i].at,b=stops[j].at
    const route=platform.get(i)??platform.get(j)
    if(route&&r.line.startsWith('R')){
      legs=interurban(route,a,b,i===board[route.to],r)
    }else if(i===0||j===0){
      legs=shuttle(city,i===0)
    }else{
      // The onward, below-ground tunnels are not part of the port
      // shell. Preserve the distinction even when the sign reads P1.
      legs=[{mode:r.mode,path:[a,b],geometry:'reservation',
        seconds:r.seconds,metres:r.metres,line:r.line}]
    }
    for(const leg of legs)if(leg.line)leg.stops=[i,j]
    scheduled.set(r,legs)
    return legs
  }
  return servicePath
}

const waiting=(previous:string,line:string)=>previous===line?0:previous?65:36

/** Price the port from every platform using the same legs and clocks
 * as the journey planner. Reverse the service, not its path. Regional
 * trains have a different boarding lane in the opposite direction. */
export function* portTimes(city:Capital,rail:Lines){
  const servicePath=itinerary(city,rail)
  const {stops}=rail
  const minutes=new Float64Array(stops.length).fill(Infinity)
  const change=new Int32Array(stops.length).fill(-1)
  const heap=new Queue(),states:{stop:number,line:string}[]=[]
  const best=stops.map(()=>new Map<string,number>())
  function enter(stop:number,line:string,seconds:number,next:number){
    if(seconds>=(best[stop].get(line)??Infinity))return
    best[stop].set(line,seconds)
    const total=(seconds+(line?36:0))/60
    if(total<minutes[stop]){
      minutes[stop]=total
      change[stop]=next
    }
    heap.add(seconds,states.length)
    states.push({stop,line})
  }
  enter(0,'',0,-1)
  let n=0
  while(heap.list.length){
    const [seconds,k]=heap.pop()
    const {stop,line}=states[k]
    if(best[stop].get(line)!==seconds)continue
    for(const service of stops[stop].services){
      const i=service.to
      const reverse=stops[i].services.find(r=>r.to===stop)!
      const wait=line?waiting(reverse.line,line):0
      enter(i,reverse.line,seconds+wait+duration(servicePath(i,reverse)),stop)
    }
    if(++n%256===0)yield
  }
  return {minutes,change}
}

export function ridePlanner(city:Capital,rail:Railway){
  const {stops}=rail
  const servicePath=itinerary(city,rail)
  // Retain an independent arrival for each incoming line. A slightly
  // later train can save an entire connection at the next platform.
  return (origins:Boarding,exits:Boarding,limit=Infinity):Leg[]|undefined=>{
    const queue=new Queue(),labels:State[]=[],best=new Map<string,State>()
    let finished:State|undefined
    function enter(q:State){
      const k=q.stop+':'+q.line
      if(q.cost>=limit||q.cost>=(best.get(k)?.cost??Infinity))return
      best.set(k,q)
      queue.add(q.cost,labels.length)
      labels.push(q)
    }
    for(const [stop,entry] of origins)
      enter({stop,cost:entry.cost,line:'',wait:0,walk:entry.legs})
    while(queue.list.length){
      const [time,k]=queue.pop(),q=labels[k]
      if(time>=limit)break
      if(best.get(q.stop+':'+q.line)!==q)continue
      const end=exits.get(q.stop)
      if(end&&time+end.cost<limit){
        finished=q
        limit=time+end.cost
      }
      for(const r of stops[q.stop].services){
        const wait=waiting(q.line,r.line)
        const cost=time+wait+duration(servicePath(q.stop,r))
        enter({cost,stop:r.to,line:r.line,prior:q,ride:r,wait})
      }
    }
    if(!finished)return
    const trip:Leg[][]=[exits.get(finished.stop)!.legs]
    let q=finished
    while(q.prior&&q.ride){
      // A leg may be shared by hundreds of commuters. Never attach
      // a traveller's transfer time to the cached physical service.
      trip.push(servicePath(q.prior.stop,q.ride).map(p=>p.line?
        {...p,seconds:p.seconds+q.wait,wait:q.wait}:p))
      q=q.prior
    }
    trip.push(q.walk!)
    return trip.reverse().flat()
  }
}
