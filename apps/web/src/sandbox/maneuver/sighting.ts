import {add, clamp, dot, mag, scale, sub, unit, zero} from '../simulation/frames.ts'
import {anchorFor,relativeFrame} from '../simulation/neighborhood.ts'
import {destination, pathFrom, type Path} from './path.ts'
import {maxRange} from './lens.ts'
import {maxSpeed, type Waypoint} from './spline.ts'
import type {Tick} from '../simulation/schema.ts'
import {movePoint, type Chart} from './chart.ts'

/** The velocity is relative to the actual objective, including motion of
 * the station frame. An intercept is anchored there even when the view is
 * tracking the ship. The target never follows a pointer after release. */
export function contact(t:Tick){
  const station=t.craft.altitude_m>120001
  const mark=station?zero:destination(t)
  if(!mark)return
  const kind=station?'station':'surface'
  const frame=relativeFrame(t,anchorFor(t,kind))
  const p=frame.position(t),v=frame.velocity(t),d=sub(mark,p)
  const range=mag(d)
  if(range>maxRange)return
  const los=unit(d,[0,0,1]),closing=dot(v,los)
  const goal=station?sub(mark,scale(los,Math.min(190,.65*range))):mark
  const name=station?'Meridian':t.setup.stand??'Site'
  return {name,kind,p,mark,v,goal,range,closing,transverse:mag(sub(v,scale(los,closing)))} as const
}

export function approach(t: Tick):Path|undefined{
  const target=contact(t)
  if(!target)return
  const {kind,goal,range}=target
  const near=kind==='surface'&&range<700
  const path=pathFrom(t,[{p:near||kind==='station'?goal:add(goal,[0,450,0]),speed:0,land:near}])
  path.anchor.kind=kind
  return path
}

// At high relative speed the marker moves under the pointer even during a
// short drag. Undo the camera translation on the active plane. Absolute
// altitude, or the hidden axis of an elevation, stays deliberately fixed.
export function steer(gate: Waypoint, chart:Chart, x:number,y:number, lift=false):Waypoint{
  if(!chart.screen)return gate
  const at=chart.screen(gate.p)
  return movePoint(gate,lift,x-at.x,y-at.y,chart)
}

export function passSpeed(t:Tick,path:Path,index:number){
  const prior=index?path.points[index-1].speed:mag(relativeFrame(t,path.anchor).velocity(t))
  const p=path.points[index].p
  const origin=index?path.points[index-1].p:relativeFrame(t,path.anchor).position(t)
  const reachable=Math.sqrt(mag(sub(p,origin))*(path.anchor.kind==='station'?.56:1.65))
  return clamp(Math.max(prior,reachable),.5,maxSpeed)
}
