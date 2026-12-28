// The collision chart, renderer, approach presets, scope and sound mixer
// all address a lane by the same site-local east/south coordinates.
import { field, upperIds, type PortTheme } from './reserve.ts'
import { body, local, surfaceVelocity } from '../simulation/frames.ts'
import type { Air, Pose, Setup, Tick, Triple } from '../simulation/schema.ts'
import { worldFor, type WorldKey } from '../simulation/worlds.ts'
import { roadsOf } from '../simulation/roadPlan.ts'
import foundations from '../urban/admiralty/foundations.json' with { type: 'json' }

export const apronDatum = 180
export const rise = 34
export type Capital=NonNullable<ReturnType<typeof field>['capital']>
export type Stand = {
  capital?:Capital
  id: string
  type: 'bay' | 'pad' | 'terrace' | 'upper'
  ordinal: number
  x: number
  z: number
  radius: number
  deck: number
}
export type LandingSetup = Setup & { stand?: string }
const tables = new Map<string, Stand[]>()
export function stands(theme: string) {
  let result = tables.get(theme)
  if (!result) {
    const { bays, pads, prefix, terraces, capital } = field(theme)
    result = terraces.map(([x,z,,, ,deck,radius],i)=>({
      x,z,deck,radius,ordinal:i+1,type:'terrace',id:prefix+(i+1),
    }))
    for (const [type, positions] of [['bay', bays], ['pad', pads]] as const) {
      positions.forEach(([x,z],i) => result!.push({
        type, ordinal:i+1, id: (type==='bay'?prefix:'P') + (i+1), x, z, radius: type==='bay'?50:40, deck:0,
      }))
    }
    if(capital)result.push({
      id:prefix+(bays.length+1),ordinal:bays.length+1,type:'bay',
      x:capital.x,z:capital.z,radius:capital.u-58,deck:-capital.depth,capital,
    })
    tables.set(theme,result)
  }
  return result
}

// The passenger terminal has its own inset fixtures. Do not feed these
// stands into the old apron's lift, gate, ground crew or pavement builders.
const passenger = new Map<string, Stand[]>()
export function flightStands(theme:string) {
  if(!Object.hasOwn(foundations,theme))return stands(theme)
  let all=passenger.get(theme)
  if(!all){
    const [x,z,deck,c,s]=foundations[theme as PortTheme].axis
    all=[...stands(theme)]
    for(const [i,id] of upperIds.entries()){
      const u=i===0?-196:196
      all.push({id,ordinal:i+1,type:'upper',radius:112,deck,
        x:x+u*c+356*s,z:z-u*s+356*c})
    }
    passenger.set(theme,all)
  }
  return all
}

// Terminal +v points out over the approach, away from the receiving hall.
export function deckOffset(theme:string,u:number,v:number):[number,number] {
  const [,,,c,s]=foundations[theme as PortTheme].axis
  return [u*c+v*s,-u*s+v*c]
}

// Level restarts with no forward speed face east. Yaw about the local
// roof axis to face the hall instead. Never rotate a live flight.
export function upperHeading(pose:Pose,theme:string):Pose {
  const [east,south]=deckOffset(theme,0,-1)
  if(east===1)return pose
  const half=Math.atan2(-south,east)*.5
  const c=Math.cos(half),s=Math.sin(half)
  const [x,y,z,w]=pose.attitude_xyzw
  return {...pose,attitude_xyzw:[c*x-s*z,c*y+s*w,c*z+s*x,c*w-s*y]}
}

export function clearUpper(stand:Stand,air:Air){
  return stand.type==='upper'&&air.on_pad===true&&air.ground_m!==undefined&&Math.abs(air.ground_m-apronDatum-stand.deck)<.01&&
    !!air.environment&&!air.environment.obstruction&&!air.environment.water
}

// A URL can name a stand before the worker is running. The live directory
// and scope must instead wait for the current world's contact survey.
export function activeStands(world:WorldKey){
  const level=world.port?roadsOf(world)?.upperDeck:undefined
  if(level!==undefined&&Object.hasOwn(foundations,world.theme)&&
      level===apronDatum+foundations[world.theme as PortTheme].axis[2])return flightStands(world.theme)
  return stands(world.theme)
}

export function selectedStand(setup: LandingSetup) {
  if (!setup.stand) return
  const world = worldFor(setup)
  if(!world?.port)return
  const stand=flightStands(world.theme).find(b=>b.id===setup.stand)
  if(stand)return stand
  const shoulder=world.theme==='alpine'&&/^(R[13])-([AC])$/.exec(setup.stand)
  if(!shoulder)return
  const middle=stands(world.theme).find(b=>b.id===shoulder[1])!
  return {...middle,x:middle.x+(shoulder[2]==='A'?-38:38),id:setup.stand,radius:16}
}

// A training approach is an ordinary reset. It spends the same propellant,
// falls in the same wind, and has the same impact limits as free flight.
export function standApproach(setup: LandingSetup) {
  const stand = selectedStand(setup)
  if (!stand) return
  return {
    east: stand.x,
    south: stand.z,
    height: stand.capital?1790:stand.type==='bay'?325:stand.type==='upper'?220:stand.type==='terrace'?185:132,
    velocity: [0,stand.capital?-32:stand.type==='bay'?-16:-9,0] as Triple,
  }
}

function ease(low:number,high:number,x:number) {
  const t=Math.max(0,Math.min(1,(x-low)/(high-low)))
  return t*t*(3-2*t)
}

export type Arrival = ReturnType<typeof laneAt>
const raisedAt=(bay:Stand)=>bay.capital?28.6:11.6

// A passive interlock, not a render-time integrator. The outer edge of the
// cone is narrower than half the minimum spacing between lane centres.
// A ship over any part of the clear 120 m opening always sees a completely
// retracted roof before it reaches the highest wall. An adjacent lane
// cannot close over it. Rewinding or restoring requires no animation state.
export function laneAt(bay:Stand, east:number,south:number, height:number, secured=0) {
  const dx=bay.x-east, dz=bay.z-south
  const large=bay.capital
  const roof=large?.roof??100
  const margin=Math.max(Math.abs(dx)-(large?.u??60),Math.abs(dz)-(large?.v??60))
  const distance=Math.hypot(dx,dz,Math.max(0,height-roof))
  const inside=margin<=0 && height<=roof+5
  const aim=1-ease(large?105:32,large?510:90,margin)
  const engaged=inside && secured>0
  // The first moving part must clear a high-rate arrival well above the
  // rim. The overlapping roof packs close in sequence at both ends.
  const approach=1-ease(large?574:160,large?1640:393,height)
  const seal=engaged?ease(large?1.9:2.9,large?22.4:10.6,secured):0
  // Seal release and drive take-up occupy the first part of travel.
  // A stationary observer sees no time drift in the aperture on replay.
  const travel=large?approach*approach*(1.45-.45*approach):approach
  const open=aim*travel*(1-seal)
  const lift=engaged?ease(large?3.6:1.4,raisedAt(bay),secured):
    1-aim*(1-ease(large?557:155,large?1380:301,height))
  const phase=engaged ? (lift===1?'Secured':'Servicing') : inside?'Inside':
    open>=.999?'Open':open>0?'Opening':'Standby'
  return { bay, dx, dz, distance, inside, open, lift, phase }
}

export function nearest(theme: string, east: number, south:number, type?:Stand['type']) {
  let found:Stand|undefined, best=Infinity
  for(const stand of stands(theme)) {
    if(type && stand.type!==type)continue
    const d2=Math.max(0,Math.abs(east-stand.x)-(stand.capital?.u??0))**2+
             Math.max(0,Math.abs(south-stand.z)-(stand.capital?.v??0))**2
    if(d2<best){found=stand;best=d2}
  }
  return found
}

// Installation coordinates and phase are shared by lens, sweep, exhaust
// and siren. Clockwise in local east/south, alternating across the field.
export function beaconSites(bay:Stand):Triple[]{
  const c=bay.capital
  const u=c?c.u+38:85, v=c?c.v+56:82
  const y=c?c.roof+25.55:135.6
  return [[bay.x-u,y,bay.z-v],[bay.x+u,y,bay.z-v],[bay.x+u,y,bay.z+v],[bay.x-u,y,bay.z+v]]
}
export function beamBearing(seconds:number,i:number) {
  return seconds*(Math.PI*2/2.74)+i*Math.PI*.5
}

export function access(t:Tick, elapsed=0) {
  const env=t.air?.environment
  const world=worldFor(t.setup)
  if(!world?.port||!env) return
  const [x,z]=env.offset_m
  const height=t.craft.altitude_m-apronDatum
  const bay=nearest(world.theme,x,z,'bay')
  if(!bay) return
  const landed=!!t.air?.landed
  // Explicit preview times still sample the forward sequence. For the
  // live tick the lift can be travelling back down while effects age.
  const clock=landed?service.get(t):undefined
  const live=clock?.elapsed===elapsed?clock:undefined
  const handling=landed?live?.handling??elapsed:0
  const lane=laneAt(bay,x,z,height,handling)
  const [east,,south]=local(t.craft.state.position_m).project(body(t.pose).right)
  const pan=Math.max(-1,Math.min(1,(east*lane.dx+south*lane.dz)/Math.max(lane.distance,35)))
  const [vx,vy,vz]=local(t.craft.state.position_m).project(surfaceVelocity(t.craft.state))
  const h=1/120
  const next=landed?laneAt(bay,x,z,height,live?.returning?Math.max(0,handling-h):handling+h):
    laneAt(bay,x+vx*h,z+vz*h,height+vy*h)
  const openRate=t.air?.crashed?0:(next.open-lane.open)/h
  // A short advance warning precedes a fast inbound craft. Gate the alarm
  // on movement so hovering at a half-open aperture cannot sustain a siren.
  const lead=landed?lane.open:laneAt(bay,x+vx*1.8,z+vz*1.8,height+vy*1.8).open
  const warning=t.air?.crashed?0:landed&&lane.inside?
    ease(.2,1.4,handling)*(1-ease(bay.capital?22:10,bay.capital?23.6:11.5,handling)):
    ease(.00001,.004,Math.max(Math.abs(openRate),Math.abs(lead-lane.open)))
  return {...lane,handling,pan,openRate,warning,seconds:t.craft.state.time_s+elapsed}
}

// The flight clock freezes on impact. A short, presentation-only handling
// sequence carries the ship and platform together like the spray after a
// splashdown. A crash, scene change or restored flight cancels it.
export function receiving(theme:PortTheme) {
  const lanes=stands(theme).filter(s=>s.type==='bay')
  let positions=lanes.map(b=>laneAt(b,0,0,Infinity))
  return {
    signal:undefined as ReturnType<typeof access>,
    at(i:number){return positions[i]},
    get progress(){return positions.reduce((sum,b,i)=>sum+b.open*(i+1),0)},
    update(x:number,z:number,h:number,secured=0){
      positions=lanes.map(b=>laneAt(b,x,z,h,secured))
      const active=positions.find(l=>l.inside)
      return active?active.lift*(active.bay.capital?.hoist??rise):0
    }
  }
}

// One clock drives the lift, optics, dust and alarms. Only the mechanical
// sequence reverses. Never add these seconds to a solver tick or a save.
const service = new WeakMap<Tick,{elapsed:number,handling:number,returning:boolean}>()
export const dockTime = (tick:Tick) => service.get(tick)?.elapsed ?? 0
export function serviceFrame(tick:Tick,dt:number,advance:boolean,returning=false,previous?:Tick){
  if(!tick.air?.landed || !tick.air.environment) return
  const clock=(previous&&service.get(previous))??service.get(tick)??{elapsed:0,handling:0,returning:false}
  if(service.get(tick)!==clock)service.set(tick,clock)
  if(returning&&!clock.returning){
    // Skip the idle tail at the upper stop, e.g. 19.4 s on a small lift.
    const lane=access(tick,clock.elapsed)
    if(lane?.inside)clock.handling=Math.min(clock.handling,raisedAt(lane.bay))
  }
  clock.returning=returning
  if(advance&&dt>0){
    const step=Math.min(.125,dt),prior=clock.handling
    clock.handling=returning?Math.max(0,prior-step):Math.min(31,prior+step)
    clock.elapsed+=Math.abs(clock.handling-prior)
  }
  return clock.handling
}
