import type { Capital } from '../../urban/chart'
import { localPads, threshold } from '../harbours/localair/locations.ts'
import { length, returnWalk, walkSpeed, type Leg } from './footsteps.ts'
import type { Position } from './interchanges'
import type { RoofTaxi } from './roofTaxi'

const themes=['alpine','badlands','ice'] as const

// The public walk stops on the marked line in front of a bank of
// three elevators. Beyond it the terminal transfer and office lifts
// are only planned. Represent their endpoints separately from anything
// that can be followed on foot. Do not draw a diagonal elevator shaft.
function transfer(a:Position,b:Position,speed:number,hold:number):Leg {
  const h=Math.abs(b[1]-a[1]),run=Math.hypot(b[0]-a[0],b[2]-a[2])
  return {mode:'transfer',geometry:'reservation',path:[a,b],metres:h+run,
    seconds:hold+h/8+run/speed}
}

/** A stand designator belongs to a single port. The occupied tender
 * and approach radius stay closed, even if an old itinerary names it. */
export function boardingHall(city:Capital,port:Position,stand:string,outbound=false):Leg[]|undefined{
  if(!city.gate)return
  const [x,z,y,,c,s,role]=city.gate,theme=themes[role]
  const p=localPads(theme).find(q=>q.id===stand&&!q.occupied)
  if(!p)return
  const point=(v:number,h=.09):Position=>[x+p.x*c+v*s,y+p.y+h,z-p.x*s+v*c]
  const e=threshold[theme]
  // The last 23 metres across the touchdown markings require a
  // released stand. A ship occupies the touchdown point on arrival.
  const tip=point(p.z-23),alight=transfer(point(p.z,0),tip,walkSpeed,22)
  const path=[tip,point(p.z-54),point(e),point(e-7.5),point(e-31),point(e-41.5)]
  const metres=length(path)
  const walk:Leg={mode:'walk',geometry:'structure',path,metres,seconds:metres/walkSpeed}
  const legs=[alight,walk,transfer(path[path.length-1],port,12,48)]
  return outbound?returnWalk(legs):legs
}

export function airJourney(city:Capital,port:Position,door:Position,taxi:RoofTaxi):Leg[]|undefined{
  const onward=boardingHall(city,port,taxi.pad)
  if(!onward)return
  // The envelope is clear of surveyed geometry and the ascent lanes.
  // A flight plan has no implication of an available live vehicle.
  const flight:Leg={mode:'liftcraft',geometry:'flight',line:taxi.pad,path:taxi.path,
    metres:taxi.metres,seconds:taxi.seconds}
  return [transfer(door,taxi.from,walkSpeed,46),flight,...onward]
}
