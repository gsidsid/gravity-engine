import type { Capital } from '../../urban/chart'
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

// Use the surveyed profile for the part of a trip that exists above
// ground. A coach uses the road. The regional track is in the truss
// 14 m below that road, and its raised platform is at +1.35 m.
function interurban(line:Route,from:Position,to:Position,back:boolean,service:Service){
  const train=line.mode===2,offset=train?-12.65:0
  const n=line.profile.length-1,dx=line.length/n
  const first=train?5.4:-13.9
  const point=(t:number):Position=>{
    const p=pointOn(line,t)
    p[1]+=offset
    return p
  }
  const path=[point(first)]
  for(let i=1;i<n;i++){
    // Skip collinear samples between grade breaks.
    if(Math.abs(line.profile[i-1]+line.profile[i+1]-2*line.profile[i])>1e-7&&
       i*dx>first&&i*dx<line.length-first)path.push(point(i*dx))
  }
  path.push(point(line.length-first))
  if(back)path.reverse()
  // No fictitious walk on the carriageway. The transfer within a
  // complex is a reservation from the ticket lobby to boarding level.
  const transfer=(a:Position,b:Position):Leg=>{
    const path=[a,b]
    const seconds=19+Math.abs(a[1]-b[1])/8+Math.hypot(a[0]-b[0],a[2]-b[2])/1.4
    return {mode:'transfer',path,geometry:'reservation',metres:length(path),seconds}
  }
  const start=transfer(from,path[0])
  const end=transfer(path[path.length-1],to)
  const meters=length(path)
  const ride:Leg={mode:service.mode,line:service.line,geometry:'structure',path,metres:meters,
    seconds:24+meters/(train?43.8:line.mode===1?30:17)}
  return [start,ride,end]
}

export function ridePlanner(city:Capital,rail:Railway){
  const {stops,board}=rail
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
    }else{
      const real=i===0||j===0
      // P1 changes ends on two physical islands. Other metro edges
      // are reserved underground links, each with an actual entrance.
      const seconds=real?24.8+2*Math.sqrt(r.metres/1.23):r.seconds
      legs=[{mode:r.mode,path:[a,b],geometry:real?'structure':'reservation',
        seconds,metres:r.metres,line:r.line}]
    }
    for(const leg of legs)if(leg.line)leg.stops=[i,j]
    scheduled.set(r,legs)
    return legs
  }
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
        const wait=q.line===r.line?0:q.line?65:36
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
