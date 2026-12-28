import { type Capital, type Ward, address } from '../../urban/chart'
import type { Seat } from '../../urban/fittings'
import { way } from '../../urban/pavement/surface'
import type { Point } from '../mobility/court'
import { blockPlan, type Block, type Landing } from '../mobility/doorways'
import type { Railway } from '../mobility/metro'
import type { Entrance } from '../mobility/interchanges'
import { bridgeApproach, type BridgeStud } from './trailSpan'
import type { TrailKind } from './trailMarks'

export type Stud = {kind:TrailKind,x:number,z:number,dx:number,dz:number}
export type Trail = {studs:Stud[],spans:BridgeStud[],through:boolean,boarding:Entrance}
export type WalkTrace = {origin:string,points:Point[]}
const sin=[0,1,0,-1],cos=[1,0,-1,0]
const distance=([x,z]:Point,[a,b]:Point)=>Math.abs(a-x)+Math.abs(b-z)

// Keep the markers off the carriageway, including its approach flare,
// and the 129 mm kerb. The edge of the first and last crossing tile
// stays back from moving traffic. A facing gate sits on the landing.
export function dryWalk(w:Ward,p:Stud){
  const x=Math.abs(p.x),z=Math.abs(p.z)
  const a=p.dx?.297:.221,b=p.dz?.297:.221
  const u=w[2],v=w[3]
  if(x+a>=u||z+b>=v)return false
  if((u-x-a)/(u/28)+(v-z-b)/(v/17)<1)return false
  if(w[10]>=4&&w[10]<=7){
    if(z-b<way+(p.dz&&p.kind!=='gate'?.8:.163))return false
    if(x+a>u-14.91&&z-b<9.76)return false
  }
  return true
}

function markPath(block:Block,points:Point[],put:(p:Stud)=>void){
  const ordinary=block.w[10]>=4&&block.w[10]<=7
  // Work outwards from the fixed destination. Two feeder paths may
  // share their last few blocks, and the turn should take precedence.
  for(let i=points.length-1;i>0;i--){
    const start=points[i-1],end=points[i]
    const len=distance(start,end)
    if(len<.89)continue
    const dx=Math.sign(end[0]-start[0]),dz=Math.sign(end[1]-start[1])
    const stamp=(kind:TrailKind,t:number)=>{
      if(t<.343||t>len-.343)return
      put({kind,x:start[0]+dx*t,z:start[1]+dz*t,dx,dz})
    }
    const turn=i<points.length-1
    if(turn)stamp('turn',len-.857)
    // No literal painted route through the road. Approach lamps stop
    // at the two hold lines next to the surveyed pedestrian ladder.
    if(ordinary&&dz){
      for(const sign of [-1,1]){
        const k=(sign*(way+1.126)-start[1])*dz
        stamp(sign===dz?'along':'turn',k)
      }
    }
    stamp('along',.836)
    if(len>3.621)stamp('along',len-(turn?2.261:1.327))
    const pieces=Math.ceil(len/12.8)
    for(let j=1;j<pieces;j++)stamp('along',len*(1-j/pieces))
  }
}

// One public route from the landing on each arriving arm. Selecting
// a real doorway on each occupied bank extends the guidance into the
// court without routing every household in the city on every update.
function sources(city:Capital,b:Block,at:Landing){
  const found=new Map<string,{origin:string,point:Point,run:number}>()
  function collect(group:string,id:number,p:Landing){
    if(p.room!==at.room)return
    const run=distance(p.point,at.point)
    if(run<=1.17)return
    const [x,z]=p.point
    const arm=group==='walk'?(Math.abs(x)/b.w[2]>Math.abs(z)/b.w[3]?(x<0?'W':'E'):(z<0?'N':'S')):
      (x<at.point[0]?'W':'E')+(z<0?'N':'S')
    const key=group+arm
    if((found.get(key)?.run??0)<run)found.set(key,{origin:group+'/'+id,point:p.point,run})
  }
  for(const [k,p] of b.sills)collect('walk',k,p)
  for(const [id,p] of b.doors){
    const f=address(city,id)[5]
    if((f>=16&&f<24)||(f>=124&&f<136))collect('home',id,p)
  }
  if(!found.size)for(const [id,p] of b.doors)collect('door',id,p)
  return found.values()
}

/** Only open approaches within the actual station court. Taking the same
 * 1.36 m clear court as acrossCourt prevents diagonal cuts across kiosks.
 * Through express and transfer badges use the reverse timetable survey.
 * A reserved underground connection never gets a surface arrow. */
export function trailLayout(city:Capital,rail:Railway,i:number,seats:readonly Seat[],trace?:WalkTrace[]):Trail|undefined {
  const w=city.wards[i],k=rail.board[i]
  if(k<0||!Number.isFinite(rail.minutes[k]))return
  const boarding=rail.walks.entrances.get(w)
  if(!boarding)return
  if(!boarding.hall&&!seats.some(p=>p.piece.id==='metro street lift'&&p.x===boarding.x&&
    p.z===boarding.z&&p.turn===boarding.turn))return
  const service=rail.stops[k].services.find(q=>q.to===rail.change[k])
  if(!service)return
  const b=blockPlan(city,i,seats)
  const at=b.entry
  if(!at||at.room<0)return
  const studs:Stud[]=[],spans:BridgeStud[]=[]
  const put=(p:Stud)=>{
    // A route can lie exactly on the shared edge of two expanded
    // setbacks. Only install a stud in the entrance's connected room.
    if(!dryWalk(w,p)||b.area.room([p.x,p.z])!==at.room)return
    for(const q of studs){
      const dx=Math.abs(q.x-p.x),dz=Math.abs(q.z-p.z)
      if(dx<.917&&dz<.917)return
      if(q.kind==='gate'||p.kind==='gate')continue
      const parallel=q.dx*p.dx+q.dz*p.dz
      if(parallel&&Math.abs(dx*p.dz+dz*p.dx)<.719&&
          dx+dz<(parallel<0?13:3.433))return
    }
    studs.push(p)
  }
  put({x:at.point[0],z:at.point[1],dx:-sin[boarding.turn],dz:-cos[boarding.turn],kind:'gate'})
  for(const {point,origin} of sources(city,b,at)){
    const points=b.area.path(point,at.point)
    if(!points)continue
    trace?.push({origin,points})
    markPath(b,points,put)
    if(!origin.startsWith('walk/'))continue
    const id=Number(origin.slice(5))
    const link=rail.walks.links[i].find(r=>r.walk===id)
    if(link&&rail.walks.toward[link.to]===i)
      bridgeApproach(city,i,link,spans)
  }
  return {studs,spans,boarding,through:service.line==='P1'}
}
