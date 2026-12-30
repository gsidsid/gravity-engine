import type { Capital } from '../../urban/chart'
import { aisleEdge, aisleHeight, doorStation, sillEdge, sillFlat, sillHeight } from '../rail/expressDoors.ts'
import { length, walkSpeed, type Leg } from './footsteps.ts'
import type { Position } from './interchanges'
import { portRail, type PortRail } from './portway.ts'

const portCentre=-112, hood=64, way=8
const platformEdge=2.81
// Use the rear vestibule of car 2 in both directions. The fixed consist
// reverses in place. The doorway stays 5.676 m ahead of its centre.
const vestibule=11-doorStation

function station(city:Capital) {
  const p=portRail(city)
  if(!p)throw new Error('No express in this settlement')
  return p
}
function point(p:PortRail,along:number,side:number,height=sillHeight):Position {
  return [p.x+p.dx*along-p.dz*side,p.y+height,p.z+p.dz*along+p.dx*side]
}

/** A waiting point on the +Z arrivals deck, between the coping and
 * the route board. There is no centre platform at the spaceport. */
export function portBoarding(city:Capital):Position {
  return point(station(city),portCentre,13.4)
}

/** The opposite stop has a centre island between the two express lifts. */
export function trunkBoarding(city:Capital):Position {
  const p=station(city)
  return point(p,p.length-hood,0)
}

/** One leg per change of support. Walk to the marked door, cross the
 * threshold, remain in one moving vestibule, and leave by the opposite
 * side. Transfers use the normal walking speed. The planner supplies
 * line selection and interchange delays separately. */
export function shuttle(city:Capital,fromPort:boolean):Leg[] {
  const p=station(city),port=portCentre+vestibule,end=p.length-hood+vestibule
  const a=portBoarding(city),b=trunkBoarding(city)
  const embark=(x:number,side:number):Position[]=>[
    point(p,x,way+side*platformEdge),
    point(p,x,way+side*sillEdge),
    point(p,x,way+side*sillFlat),
    point(p,x,way+side*aisleEdge,aisleHeight),
    point(p,x,way,aisleHeight),
  ]
  function leg(mode:'walk'|'transfer'|'express',path:Position[]):Leg {
    const metres=length(path)
    if(mode==='express'){
      // Same symmetric acceleration and dwell as servicePath.trainPlan.
      const speed=Math.min(47,Math.sqrt(metres*1.23))
      return {mode,line:'P1',path,geometry:'structure',metres,seconds:24.8+metres/speed+speed/1.23}
    }
    return {mode,path,geometry:'structure',metres,seconds:metres/walkSpeed}
  }
  const start=embark(port,1),finish=embark(end,-1)
  const route=[
    leg('walk',[a,point(p,port,13.4),start[0]]),
    leg('transfer',start),
    leg('express',[start[4],finish[4]]),
    leg('transfer',finish.slice().reverse()),
    leg('walk',[finish[0],point(p,end,0),b]),
  ]
  if(fromPort)return route
  return route.reverse().map(q=>({...q,path:q.path.slice().reverse()}))
}
