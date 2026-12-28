import type { PortTheme } from '../../berths/reserve'
import type { Eye } from '../../metropolis/intercity'
import type { Capital } from '../../urban/chart'
import type { Seat } from '../../urban/fittings'
import type { Streets } from '../../urban/batches'
import { railway } from '../mobility/metro'
import { portBadge, trailMark } from './trailMarks'
import { trailLayout, type Trail } from './trailSurvey'

/** Marker prototypes are shared across every stop. The existing street
 * visit supplies the authoritative seat list. Its eviction drops the
 * corresponding walk plan, and the plan never becomes a new obstacle. */
export function pedestrianTrail(streets:Streets,city:Capital,theme:PortTheme) {
  if(!city.gate)return ()=>{}
  // railwaySteps has already built the route and transfer clock here.
  const rail=railway(city)
  const cache=new WeakMap<readonly Seat[],Trail|null>()
  const stone=(kind:'along'|'turn'|'gate')=>streets.part('metro trail '+kind,
    g=>g.heatedFloor(()=>trailMark(g,kind)))
  const markers={along:stone('along'),turn:stone('turn'),gate:stone('gate')}
  const plates=[false,true].map(direct=>streets.part('metro route '+(direct?'express':'change'),
    g=>portBadge(g,theme,direct)))
  const cs=[1,0,-1,0],sn=[0,1,0,-1]
  return (i:number,eye:Eye,seats:readonly Seat[])=>{
    if(rail.board[i]<0)return
    const [x,z,u,v,y,,c,s]=city.wards[i]
    const a=eye.x-x,b=eye.z-z
    if(Math.abs(eye.y-y)>54||Math.abs(a*c-b*s)>u+115||Math.abs(a*s+b*c)>v+115)return
    let planned=cache.get(seats)
    if(planned===undefined){
      planned=trailLayout(city,rail,i,seats)??null
      cache.set(seats,planned)
    }
    if(!planned)return
    for(const q of planned.studs){
      const h=x+q.x*c+q.z*s,k=z-q.x*s+q.z*c
      if((eye.x-h)**2+(eye.z-k)**2>91*91||!streets.visible(h,y,k,.76))continue
      streets.stand(markers[q.kind],h,y,k,c*q.dz-s*q.dx,s*q.dz+c*q.dx)
    }
    for(const q of planned.spans){
      if((eye.x-q.x)**2+(eye.z-q.z)**2>91*91||!streets.visible(q.x,q.y,q.z,.76))continue
      streets.stand(markers.along,q.x,q.y,q.z,q.dz,q.dx)
    }
    const gate=planned.boarding
    if(gate.hall)return
    const h=x+gate.x*c+gate.z*s,k=z-gate.x*s+gate.z*c
    if((eye.x-h)**2+(eye.z-k)**2>77*77||!streets.visible(h,y+2.711,k,3))return
    const r=cs[gate.turn],t=sn[gate.turn]
    streets.stand(plates[planned.through?1:0],h,y,k,c*r-s*t,s*r+c*t)
  }
}
