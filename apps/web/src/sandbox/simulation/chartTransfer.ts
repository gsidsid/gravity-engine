import {globe} from './body.ts'
import {dot} from './frames.ts'
import {ports} from './home.ts'
import type {Setup,Tick} from './schema.ts'
import {arrival,returning,sameChart,seatOf} from './stations.ts'
import type {Place,WorldKey} from './worlds.ts'

// The launcher may run before goTo changes this thread's active radius.
// Project onto the same tangent plane that reseat uses during flight.
function metres(place:Place,from:Place):[number,number] {
  const {up,east,north}=seatOf(place),aim=seatOf(from).up
  const height=dot(up,aim)
  if(height<=0)return [Infinity,Infinity]
  return [dot(aim,east)*globe.radius_m/height,-dot(aim,north)*globe.radius_m/height]
}

/** A typed location in a port's province uses that port's real buildings
 * and relief from the first probe. Never move it to the default pad. */
export function startChart(s:Setup):Setup {
  if(!s.start||s.start==='orbit'||!s.globe||!s.place||s.stand)return s
  const at=s.startPlace??s.place
  for(const port of ports){
    if(sameChart(port.place,at))return s
    if(Math.hypot(...metres(port.place,at))<returning)
      return {...s,place:port.place,startPlace:at}
  }
  return s
}

export function startOffset(s:Setup):[number,number] {
  return s.place&&s.startPlace?metres(s.place,s.startPlace):[0,0]
}

export function needsSurface(t:Pick<Tick,'setup'|'craft'|'air'>){
  return !t.setup.globe||t.craft.altitude_m<=arrival&&!(t.setup.start==='orbit'&&!t.air)
}

/** Port air above the city and spaceflight have distinct jobs. A change
 * of chart inside one flight is never itself a change of planet. */
export function samePlanet(a:WorldKey,b:WorldKey){
  return a.seed===b.seed&&a.globe===b.globe&&(a.day??0)===(b.day??0)&&
    (a.globe&&a.theme!=='ocean'&&b.theme!=='ocean'||a.theme===b.theme)
}
