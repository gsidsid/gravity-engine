import type { PortTheme } from '../../berths/reserve'
import type { StationBox } from '../../simulation/sites'
import type { Capital, Range } from '../../urban/chart'
import { atriumBoxes } from '../interline/atriumSurvey.ts'
import { landingBoxes } from '../interline/landingSurvey.ts'
import { stayBoxes } from '../interline/staySurvey.ts'
import { motorpostBoxes } from '../interline/motorpostSurvey.ts'
import { airport, roadside, towers, type MotorLink } from './arterial.ts'
import { approachPlan, controlBoxes } from './approach.ts'
import { viaductBoxes } from './survey.ts'
import { portBoxes } from '../garages/portContacts.ts'

type Row={box:StationBox}
const profiles=new WeakMap<MotorLink,Row[]>()

function intervals(road:MotorLink,railDepth:number,theme:PortTheme) {
  const result=viaductBoxes(road)
  for(const seat of portBoxes(road,theme))result.push(seat)
  for(const q of approachPlan(road).checks)result.push(...controlBoxes(road,q))
  for(const {x,y,z,route,approach,opening} of roadside(road))
    result.push(...motorpostBoxes(x,y,z,road.dx,road.dz,route,approach,opening))
  for(const {x,y,z,dx,dz,depth,station,span,rise} of towers(road)){
    result.push(...atriumBoxes(x,y,z,dx,dz,depth,!station))
    if(station)result.push(...landingBoxes(x,y-depth-74,z,dx,dz,railDepth))
    else if(span)result.push(...stayBoxes(x,y,z,dx,dz,span,rise,depth,theme))
  }
  return result
}

/** The orbital survey already owns both turn aprons and guard openings. */
export function* highwayBoxes(city:Capital,range?:Range):Generator<Row>{
  if(!city.arterial?.length)return
  const {roads,depth}=airport(city)
  for(const road of roads){
    if(range){
      const a=range.x-road.x,b=range.z-road.z,r=range.radius*1.415
      if(Math.abs(b*road.dx-a*road.dz)>r+61||
        Math.abs(a*road.dx+b*road.dz-road.length*.5)>road.length*.5+r+65)continue
    }
    let parts=profiles.get(road)
    if(!parts){parts=intervals(road,depth,(['alpine','badlands','ice'] as const)[city.gate![6]]);profiles.set(road,parts)}
    for(const row of parts){
      const [x,z,u,v]=row.box
      if(!range||Math.max(Math.abs(x-range.x),Math.abs(z-range.z))<=range.radius+u+v)yield row
    }
  }
}
