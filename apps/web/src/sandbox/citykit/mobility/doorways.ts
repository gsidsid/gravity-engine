import type { Capital, Ward } from '../../urban/chart'
import { address } from '../../urban/chart.ts'
import type { Seat } from '../../urban/fittings'
import { reservePiers } from '../../urban/motorways/section.ts'
import type { Footprint } from '../../urban/pavement/survey'
import { across, way } from '../../urban/pavement/surface'
import { connections } from '../connectors/survey.ts'
import { court, type Court, type Point } from './court.ts'
import { interchanges, type Link, type Position } from './interchanges.ts'
import { abutment } from './passage.ts'
import { reserves } from './survey.ts'

export type Landing={point:Point,room:number}
export type Block={
  ward:number,area:Court,w:Ward,entry?:Landing,
  doors:Map<number,Landing>,sills:Map<number,Landing>,ground:number
}
const sides=[-1,1]
const sin=[0,1,0,-1],cos=[1,0,-1,0]
export function relative(w:Ward,[x,,z]:Position):Point{
  const a=x-w[0],b=z-w[1]
  return [a*w[6]-b*w[7],a*w[7]+b*w[6]]
}

export function mouth(city:Capital,id:number,link:Link,side=1):Position{
  if(link.walk<0){
    const q=connections(city).get(-1-link.walk)!
    return q.lower===id?[q.x,q.y,q.z]:[q.x+q.run*q.s,q.y+q.rise,q.z+q.run*q.c]
  }
  const [x,y,z,a,h,b]=city.walks[link.walk]
  const w=city.wards[id]
  const edge=(p:Point)=>Math.abs(Math.max(Math.abs(p[0])-w[2],Math.abs(p[1])-w[3]))
  const far=edge(relative(w,[x,y,z]))>edge(relative(w,[a,h,b]))
  const at:Position=far?[a,h,b]:[x,y,z]
  return city.walks[link.walk][7]===0?abutment(w,at,far,side):at
}

/** Use the actual doorway, turn and obstacle plan. A front threshold
 * sits on its own parcel edge, with a short perpendicular step onto the
 * public apron. Inventory is supplied by the same drawer as the street. */
export function blockPlan(city:Capital,id:number,seats:readonly Seat[],width=1.36):Block{
  const w=city.wards[id],h=width*.5
  const [,,u,v,,,,,first,count,use]=w
  const blocks:Footprint[]=[]
  const network=interchanges(city)
  const stairs=network.entrances.get(w)
  reservePiers(city,w,blocks)
  for(const r of reserves(city,w)??[]){
    // A regional bearing reserves 42 m for servicing from above.
    // The kerb only wraps the plinth and side witness plates. Even
    // the polar footing fits a circle of radius hypot(11.007,11.919).
    // Keep the full lift, terminal and narrow-haulage rights of way.
    blocks.push(r.u===21&&r.v===21?{x:r.x,z:r.z,u:16.26,v:16.26}:r)
  }
  for(let j=first;j<first+count;j++){
    const [x,z,a,b,level,,,turn]=address(city,j)
    if(level)blocks.push({x,z,u:turn%2?b:a,v:turn%2?a:b})
  }
  for(const {x,y,z,piece,turn} of seats){
    if(y>1.96||y+piece.height<.12)continue
    const a=piece.width*.5,b=piece.depth*.5
    blocks.push({x,z,u:turn%2?b:a,v:turn%2?a:b})
  }
  const mouths=network.links[id].map(link=>({link,at:relative(w,mouth(city,id,link))}))
  if(use>=4&&use<=7){
    // Only the painted central ladder crosses moving traffic. A second
    // turn is permitted at an actual pedestrian sill, behind its street
    // lift, where the last 13.4 m are laid as a transverse promenade.
    for(const dir of sides){
      const walk=mouths.some(({at,link})=>(link.walk<0||city.walks[link.walk][7]!==0)&&Math.abs(at[0]-u*dir)<.08)
      const limit=u-(walk?11.83:0)
      blocks.push({x:dir*(limit+across)*.5,z:0,u:(limit-across)*.5,v:way})
    }
  }
  const area=court(u,v,blocks,h)
  const doors=new Map<number,Landing>(),sills=new Map<number,Landing>()
  const entry=stairs?relative(w,stairs.at):undefined
  const score=(i:number)=>i<0?-1:area.sizes[i]
  const ground=entry?area.room(entry):area.sizes.reduce((j,_,i)=>score(i)>score(j)?i:j,-1)
  for(const {link,at} of mouths){
    const point:Point=[Math.max(h-u,Math.min(u-h,at[0])),Math.max(h-v,Math.min(v-h,at[1]))]
    sills.set(link.walk,{point,room:area.room(point)})
  }
  for(let j=first;j<first+count;j++){
    const [x,z,,b,height,,,turn]=address(city,j)
    if(!height)continue
    let door:Landing|undefined
    // Prefer the centre of the registered 7.36 m wide door reserve.
    // An off-centre approach still has to fit inside that same reserve.
    for(const shift of [0,-.78,.78,-1.44,1.44,-2.25,2.25,-2.68,2.68]){
      if(Math.abs(shift)+h>3.68)continue
      const point:Point=[x+sin[turn]*(b+h+.055)+cos[turn]*shift,
        z+cos[turn]*(b+h+.055)-sin[turn]*shift]
      const room=area.room(point)
      if(!door||room===ground||score(room)>score(door.room))door={point,room}
      if(room>=0&&room===ground)break
    }
    doors.set(j,door!)
  }
  return {ward:id,w,area,entry:entry?{point:entry,room:ground}:undefined,doors,sills,ground}
}
