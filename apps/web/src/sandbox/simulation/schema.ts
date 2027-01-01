import {validDitching,type Ditching} from './ditching.ts'
import {validRollout,type Rollout} from './rollout.ts'
import {validAftermath,validDebris,type Aftermath,type Debris} from './debris.ts'
import {knownVehicle} from '../avionics/vehicle.ts'
import {validFlight,type FlightState,type Instruments,type Switches,type Nozzles,type Vehicle} from '../flightdeck/regulation.ts'
import {hasStand} from '../berths/reserve.ts'
import type { Path, Course, Evaluation } from '../maneuver/path.ts'
import {resolveHull,type HullShape} from '../vessel/shape.ts'
import {elevon,rudder,skinNames,type Frost,type Loads} from './airframe.ts'
import {approaches,orbitsGlobe,siteFor,validWorld,worldFor,type Environment,type Place} from './worlds.ts'
import type {RoadPlan} from './roadPlan.ts'
import type {Trees} from './trees.ts'
import {homeSeed} from './home.ts'
import {bodyOf} from './body.ts'
import rings from '../../../../../worlds/rings.json' with {type:'json'}
export type Triple=[number,number,number]
export type Quat=[number,number,number,number]
export {RADIUS} from './body.ts'
// The first six values are for repeatable headless scenarios. Pilot thrust
// always uses the actual inertial nose returned by the attitude integrator.
export type Aim='prograde'|'retrograde'|'radial-out'|'radial-in'|'normal'|'anti-normal'
export const AIM={prograde:1,retrograde:1,'radial-out':1,'radial-in':1,normal:1,'anti-normal':1}
export type Pod='freight'|'tanker'|'survey'
export type View='flight'|'map'|'hangar'|'entry'
export const PODS={
 freight:{title:'Freight',label:'Cargo rack',dry:12600,fuel:8000},
 tanker:{title:'Tanker',label:'Range tanks',dry:10800,fuel:15000},
 survey:{title:'Survey',label:'Sensor array',dry:8900,fuel:5000},
} as const
export const MISSIONS={
 station:{title:'Station approach',pod:'freight',alt:200000,e:0,rate:1,aim:'prograde'},
 entry:{title:'Atmospheric entry',pod:'survey',alt:75000,e:0,rate:1,aim:'prograde'},
 landing:{title:'Final descent',pod:'survey',alt:190,e:0,rate:1,aim:'radial-out'},
 raise:{title:'High transfer',pod:'tanker',alt:160000,e:.025,rate:1,aim:'prograde'},
 rescue:{title:'Last periapsis',pod:'survey',alt:240000,e:0,rate:1,aim:'prograde'},
 escape:{title:'Breakaway',pod:'tanker',alt:250000,e:.38,rate:1,aim:'prograde'},
 rings:{title:'Rings of '+rings.name,pod:'survey',alt:rings.start_m-rings.radius_m,e:0,rate:1,aim:'prograde'},
 ...approaches,
} as const
export type Mission=keyof typeof MISSIONS
export type State={position_m:Triple,velocity_m_s:Triple,fuel_kg:number,time_s:number}
export type Flight={
 state:State,path_m:Triple[],altitude_m:number,speed_m_s:number,periapsis_m:number,
 apoapsis_m:number|null,period_s:number|null,delta_v_m_s:number,thrust_n:number,impact:boolean
}
export type Pose={attitude_xyzw:Quat,omega_rad_s:Triple,rcs_kg:number,jets:Triple}
export type Thermal={skin_k:number,core_k:number,coating_kg:number}
export type Air={ditching?:Ditching,rollout?:Rollout,state:State,thermal:Thermal,heat_w:number,dynamic_pressure_pa:number,airspeed_m_s:number,
 vertical_m_s:number,horizontal_m_s:number,thrust_n:number,failed:boolean,landed:boolean,crashed:boolean,ground_m?:number,support_m?:number,ventral_n?:number,tilt_deg?:number,on_pad?:boolean,environment?:Environment,airframe?:Loads}
export type Start='air'|'landed'|'orbit'|'final'|'ditch'
export type Setup={mission:Mission,start?:Start,startPlace?:Place,noon?:number,weather?:number,heading?:number,vehicle?:Vehicle,stand?:string,hull?:HullShape,seed?:number,place?:Place,globe?:true,day?:number,height?:number,pod:Pod,fuel:number,shield?:number}
/** Placement in normal play always addresses the same physical planet. */
export const heightRange={landed:[0,0],air:[10,20_000],orbit:[125_000,500_000],final:[16,16],ditch:[3.8,3.8]} as const
export function validStart(s:Setup){
 const {height,start,mission,heading}=s
 if(s.weather!==undefined&&(!s.globe||!Number.isInteger(s.weather)||s.weather<0||s.weather>100))return false
 if(s.noon!==undefined&&(!s.globe||!Number.isInteger(s.noon)||s.noon< -180e6||s.noon>=180e6))return false
 if(s.startPlace!==undefined&&(!start||start==='orbit'||!validWorld({...s,place:s.startPlace})))return false
 if(heading!==undefined&&(!start||start==='orbit'||!Number.isFinite(heading)||heading<0||heading>=360))return false
 if(start===undefined)return height===undefined||Number.isFinite(height)&&height>=0&&height<=20_000
 if(start==='final'&&heading!==0&&heading!==180)return false
 if(typeof start!=='string'||!Object.hasOwn(heightRange,start)||!s.globe||s.seed!==homeSeed||
    !s.place||!validWorld(s)||!siteFor(mission)||s.vehicle!==undefined&&s.vehicle!=='kestrel')return false
 const [low,high]=heightRange[start]
 return height!==undefined&&Number.isFinite(height)&&height>=low&&height<=high
}
export function canDepart(t:Tick){
 const a=t.air
 return t.setup.vehicle==='kestrel'&&!!t.systems&&!!a?.landed&&
  !a.failed&&!a.crashed&&!!a.environment&&!a.environment.obstruction&&
  (a.environment.water?a.ditching?.settled===true:t.setup.globe===true&&t.systems.gear===1)&&
  !t.hardware?.failed&&t.craft.state.fuel_kg>0
}
/** Outside of the ship, one entry for each name in `skinNames`. */
export type Skin={
 time_s:number,stagnation_w_m2:number,recovery_k:number,
 flow:{velocity_m_s:Triple,density_kg_m3:number,temperature_k:number,mach:number,up:Triple,
  water_kg_m3:number,snow_kg_m3:number,humidity:number,sun_w_m2:Triple},
 skin:{temp_k:number,heat_w_m2:number,pressure_ratio:number,share:number}[],frost:Frost[]
}
/** Water and snow on open ground: 1 is a closed film, over 1 mm stands in puddles. */
export type Ground={wet:number,water_mm:number,snow_m:number,
 /** Snow of the cold season on the land around, with heights above the sea. */
 pack?:{depth_m:number,from_m:number,full_m:number}}
/** The nearest ground that holds a ship, in east and south of the landing
 * chart, and the altitude to cross to it. */
export type Haven={offset_m:[number,number],ground_m:number,water:boolean,gate_m?:number}
export type Part={temp_k:number,limit_k:number,heat:number,integrity:number}
/** Lasting harm of one part of the airframe, 0 to 1, and the side it came from in body axes. */
export type Level={damage:number,soot:number,from:Triple,
 /** How far a wing or fin is bent at its root, in rad, and the way its tip went. */
 bend?:Triple,
 /** Number of the piece that the part broke off with, or `DEBRIS`. Left out while it is on the ship. */
 away?:number}
export const DEBRIS=255
/** Where the hull struck the ground, in body axes. `way` points into the hull. */
export type Mark={part:number,at_m:Triple,way:Triple,size_m:number,speed_m_s?:number}
/** What the hull ran into, in body axes. `normal` points into the ship, `energy_j` is
 * what the ship takes of the blow, and `width_m` is how wide the thing is. */
export type Hit={part:number,at_m:Triple,normal:Triple,speed_m_s:number,energy_j:number,width_m:number,fraction?:number,kind:'trunk'|'rock'|'ice'|'structure'|'water'|'wheel'|'debris'}
/** A tree that a ship broke: its place east and south, the way it falls, and the
 * speed and time of the blow. */
export type Felled={at:[number,number],height_m:number,way:[number,number],speed_m_s:number,time_s:number}
/** Older ones stand again. */
export const mostFelled=256
/** Pieces of a ring that ships have moved or broken, as `ring_bump` writes them. The
 * number changes when there is something new to draw. */
export type Loosened={text:string,turn:number}
/** The reserve of the four nodes follows from `parts`, which has the order of `partsOf`. Both
 * lists are left out while the ship is as built. */
export type Hardware={nose:Part,cabin:Part,pod:Part,drive:Part,thrust_fraction:number,rcs_fraction:number,failed:boolean,
 failure?:'hull'|'cockpit'|'tank'|'engine',
 parts?:Level[],marks?:Mark[],
 /** Share of the dry mass that broke off. */shed?:number}
/** Dry mass of what is left of the ship. */
export const dryOf=(setup:Setup,h?:Hardware)=>PODS[setup.pod].dry*(1-(h?.shed??0))
/** The vacuum solver carries the remaining heat shield with the attached
 * hull. Its state already accounts for the main fuel separately. */
export const massWithoutFuel=(setup:Setup,h?:Hardware,air?:Air)=>
  dryOf(setup,h)+(air?.thermal?.coating_kg??setup.shield??0)
export type Save=Setup&{version:1,systems?:FlightState,craft:State,station:State,complete:boolean,pose?:Pose,air?:Air,hardware?:Hardware,skin?:Skin,felled?:Felled[],loosened?:Loosened,debris?:Debris[],after?:Aftermath}
export type Knot={time:number,p:Triple,v?:Triple}
export type Track={
 kind:'station'|'surface'|'inertial',coast:Knot[],planned:Knot[],node:Triple,
 desired?:Knot[],axes:[Triple,Triple,Triple],closest?:Knot,target?:Triple,end?:'contact'|'failure'
}
// at is a fixed simulation epoch. Headless callers can still request a relative delay.
export type NodeSpec={path?:Path,dv:Triple,delay:number,throttle:number,at?:number,assist?:boolean,scope?:'local'|'orbit'}
export type Maneuver=NodeSpec&{slew_s?:number|null,course?:Course,evaluation?:Evaluation,at:number,point:State,direction:Triple,duration:number,enough:boolean,reason?:'atmosphere'|'impact'|'duration'|'fuel'|'late'|'drive'|'failure'|'precision'|'bounds'}
export type Request={kind:'step',dt:number,aim:Aim,throttle:number,samples:boolean}|
 {kind:'settle',dt:number}|
 {kind:'pilot',dt:number,instruments?:Instruments,axes:Triple,assist:boolean,throttle:number,samples:boolean}|
 {kind:'systems',settings?:Switches,stand?:string|null}|
 /** Has no reply. */
 {kind:'trees'}&Trees|
 {kind:'depart',settings?:Switches,roll?:{throttle:number,settings:Switches}}|{kind:'reset',setup:Setup}|{kind:'restore',save:Save}|
 {kind:'preview',aim:Aim,throttle:number,dt:number}|{kind:'setup',setup:Setup}|
 {kind:'plan',spec:NodeSpec,revision:number,snapshot?:Tick}
// haven is null if no ground in reach is level. It is absent in fast or high flight.
export type Tick={systems?:FlightState,actuators?:Nozzles,mainImpulse?:number,setup:Setup,craft:Flight,station:Flight,range:number,relativeSpeed:number,complete:boolean,pose:Pose,air?:Air,hardware?:Hardware,skin?:Skin,ground?:Ground,haven?:Haven|null,felled?:Felled[],loosened?:Loosened,debris?:Debris[],after?:Aftermath}
export type Forecast={craft:Flight,range:number,maneuver?:Maneuver,revision?:number,track?:Track}
export type Reply={kind:'tick',tick:Tick,roads?:RoadPlan,settling?:boolean,departure?:boolean}|({kind:'forecast'}&Forecast)|{kind:'error',message:string}|
 /** No reply to a request: the place to land has changed since the last tick. */
 {kind:'landing'}
// The thermal reserve persists after a skip back out of the atmosphere.
export const airAt=(t?:Tick)=>t&&t.craft.altitude_m<=120001?t.air:undefined
export function preset(mission:Mission):Setup{
 const pod=MISSIONS[mission].pod
 const world=worldFor({mission})
 if(world)return {mission,pod,seed:world.seed,...siteFor(mission),fuel:world.theme==='ocean'?1450:3100,shield:0}
 return {mission,pod,...orbitsGlobe(mission)?{globe:true}:{},fuel:mission==='entry'?2500:mission==='landing'?1350:PODS[pod].fuel,shield:mission==='entry'?500:0}
}
export function saveFrame(t:Tick):Save{
 return {...t.setup,version:1,...t.systems?{systems:t.systems}:{},craft:t.craft.state,station:t.station.state,complete:t.complete,pose:t.pose,...t.hardware?{hardware:t.hardware}:{},...t.air?{air:t.air}:{},...t.skin?{skin:t.skin}:{},...t.felled?{felled:t.felled}:{},...t.loosened?{loosened:t.loosened}:{},...t.debris?{debris:t.debris}:{},...t.after?{after:t.after}:{}}
}
/** The flight that a save belongs to, without its state. */
export function setupOf({mission,vehicle,stand,hull,seed,place,globe,day,height,start,startPlace,noon,weather,heading,pod,fuel,shield}:Save):Setup{
 const all:Setup={mission,vehicle,stand,hull,seed,place,globe,day,height,start,startPlace,noon,weather,heading,pod,fuel,shield}
 return Object.fromEntries(Object.entries(all).filter(([,v])=>v!==undefined)) as Setup
}
export function clock(t:number) {
 const n=Math.floor(Math.max(0,t))
 return [Math.floor(n/3600),Math.floor(n/60)%60,n%60].map(k=>String(k).padStart(2,'0')).join(':')
}
const formatters=Array.from({length:5},(_,d)=>new Intl.NumberFormat('en-US',{minimumFractionDigits:d,maximumFractionDigits:d}))
export const pretty=(v:number,d=0)=>formatters[d].format(v)
export const rangeLabel=(m:number)=>m<1000?pretty(m,0)+' m':pretty(m/1000,m<10000?2:1)+' km'
export const orbitLabel=(m:number|null)=>m===null?'Escape':pretty(m/1000,0)+' km'
// Check normalized, finite section dimensions without relying on member order.
export function validHull(h?:HullShape){
 if(h===undefined)return true
 if(!h||!Array.isArray(h.sections)||h.sections.length<2||h.sections.length>64)return false
 const q=resolveHull(h)
 const same=(a:object,b:object)=>!!b&&typeof b==='object'&&Object.entries(a).every(([k,v])=>k==='sections'||Reflect.get(b,k)===v)
 return same(q,h)&&q.sections.length===h.sections.length&&q.sections.every((s,i)=>same(s,h.sections[i]))
}
export function validSave(data:unknown):data is Save{
 if(!data||typeof data!=='object')return false
 const s=data as Save
 const {radius_m}=bodyOf(s)
 const vector=(v:unknown,n=3)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite)
 const row=(t:State)=>!!t&&vector(t.position_m)&&vector(t.velocity_m_s)&&Object.keys(t).length===4&&
 Number.isFinite(t.time_s)&&Number.isFinite(t.fuel_kg)&&t.time_s>=0&&t.time_s<1e12&&t.fuel_kg>=0&&
 Math.hypot(...t.position_m)>=radius_m-.001&&Math.hypot(...t.position_m)<=1e14&&Math.hypot(...t.velocity_m_s)<=1e6
 if(s.vehicle!==undefined&&!knownVehicle(s.vehicle))return false
 if(s.vehicle&&(!s.systems||!s.pose||!validFlight(s.systems,s.vehicle))||!s.vehicle&&s.systems!==undefined)return false
 const p=s.pose,a=s.air,h=s.hardware
 if(h!==undefined){
   const fraction=(v:number)=>Number.isFinite(v)&&v>=0&&v<=1
   if(!h||typeof h.failed!=='boolean'||!fraction(h.thrust_fraction)||!fraction(h.rcs_fraction)||
    h.failure!==undefined&&!['hull','cockpit','tank','engine'].includes(h.failure)||
    ![h.nose,h.cabin,h.pod,h.drive].every((part,i)=>part&&part.limit_k===[1350,460,475,1150][i]&&
      Number.isFinite(part.temp_k)&&part.temp_k>=1&&part.temp_k<=1e6&&fraction(part.heat)&&fraction(part.integrity)))return false
   const place=(v:unknown,top:number)=>vector(v)&&Math.hypot(...v as Triple)<=top
   const count=h.parts?.length??0
   if(h.parts!==undefined&&(!Array.isArray(h.parts)||count<1||count>32||
    !h.parts.every(l=>l&&fraction(l.damage)&&fraction(l.soot)&&place(l.from,2.001)&&(l.bend===undefined||place(l.bend,.501))&&
      (l.away===undefined||Number.isInteger(l.away)&&(l.away>=0&&l.away<8||l.away===DEBRIS)))||h.parts.every(l=>l.away)))return false
   if(h.shed!==undefined&&!fraction(h.shed))return false
   if(h.marks!==undefined&&(!Array.isArray(h.marks)||h.marks.length>8||
    !h.marks.every(m=>m&&Number.isInteger(m.part)&&m.part>=0&&m.part<count&&place(m.at_m,200)&&place(m.way,1.001)&&
     Number.isFinite(m.size_m)&&m.size_m>=0&&m.size_m<=3&&
     (m.speed_m_s===undefined||Number.isFinite(m.speed_m_s)&&m.speed_m_s>=0))))return false
 }
 if(s.debris!==undefined&&!validDebris(s.debris,h?.parts))return false
 if(s.after!==undefined&&(!s.debris?.length||!validAftermath(s.after,h?.parts)||
   !(a?.landed||h?.failed||a?.failed||a?.crashed)||s.after.wreck&&!(h?.failed||a?.failed||a?.crashed)))return false
 if(p!==undefined&&(!p||!vector(p.attitude_xyzw,4)||Math.abs(Math.hypot(...p.attitude_xyzw)-1)>1e-6||
 !vector(p.omega_rad_s)||p.omega_rad_s.some(v=>Math.abs(v)>25)||!vector(p.jets)||!Number.isFinite(p.rcs_kg)||p.rcs_kg<0||p.rcs_kg>100))return false
 if(a!==undefined&&(!a||!a.thermal||![a.thermal.skin_k,a.thermal.core_k,a.thermal.coating_kg,a.heat_w,a.dynamic_pressure_pa,
 a.airspeed_m_s,a.vertical_m_s,a.horizontal_m_s,a.thrust_n].every(Number.isFinite)||a.thermal.skin_k<=0||
 a.thermal.core_k<=0||a.thermal.coating_kg<0||a.thermal.coating_kg>(s.shield??0)||
 ![a.failed,a.landed,a.crashed].every(v=>typeof v==='boolean')))return false
 const pool=a?.environment?.pool_m
 if(pool!==undefined&&(!Number.isFinite(pool)||pool<=0||pool>1.5||!a?.environment?.water||a.environment.obstruction))return false
 if(a?.ditching!==undefined&&(!validDitching(a.ditching)||a.rollout||s.vehicle!=='kestrel'||
   (pool===undefined?a.ditching.bed!==undefined:a.ditching.draft_m>pool+.001)||
   !a.environment?.water||a.environment.obstruction||a.landed!==a.ditching.settled||a.crashed!==a.ditching.capsized))return false
 if(a?.rollout!==undefined&&(!validRollout(a.rollout)||a.failed||a.landed||a.crashed||
   s.vehicle!=='kestrel'||s.systems?.gear!==1||
   (a.rollout.off_strip?!worldFor(s)?.globe||!a.environment||a.environment.water||a.environment.obstruction:!worldFor(s)?.port)))return false
 const f=a?.airframe
 // Saves from before the engine's air model list seven surfaces. A restored
 // flight trims its own again.
 if(f!==undefined&&(!f||!vector(f.flaps_rad,4)&&!vector(f.flaps_rad,7)||f.flaps_rad.some((v,i)=>
   Math.abs(v)>(f.flaps_rad.length===7||i<2?elevon:rudder).travel)||!vector(f.air_rad_s2)||
  f.air_rad_s2.some(v=>Math.abs(v)>1000)||!f.stick||!vector(f.stick)||f.stick.some(v=>Math.abs(v)>1)||
  f.angle_rad!==undefined&&!vector(f.angle_rad,2)||
  f.reach_m3!==undefined&&!vector(f.reach_m3)||
  f.rest_m2!==undefined&&(!Number.isFinite(f.rest_m2)||Math.abs(f.rest_m2)>1e5)||
  f.slope_m2!==undefined&&(!vector(f.slope_m2,2)||f.slope_m2.some(v=>Math.abs(v)>1e5))))return false
 const within=(v:number,top:number)=>Number.isFinite(v)&&v>=0&&v<=top
 if(s.skin!==undefined&&(!s.skin||!within(s.skin.time_s,s.craft?.time_s)||!Array.isArray(s.skin.frost)||
  s.skin.frost.length!==skinNames.length|| // A limit stored as f32 is slightly larger.
  !s.skin.frost.every(f=>f&&within(f.ice_m,.0500001)&&within(f.snow_m,.3000003)&&within(f.wet,1))))return false
 if(s.felled!==undefined&&(!Array.isArray(s.felled)||s.felled.length>mostFelled||
  !s.felled.every(f=>f&&vector(f.at,2)&&vector(f.way,2)&&Math.hypot(...f.way)<=1.001&&within(f.height_m,200)&&
   within(f.speed_m_s,1e5)&&within(f.time_s,s.craft?.time_s))))return false
 if(s.loosened!==undefined&&(s.mission!=='rings'||!s.loosened||typeof s.loosened.text!=='string'||
  s.loosened.text.length>1e6||!within(s.loosened.turn,2**32)))return false
 if(typeof s.mission!=='string'||!validWorld(s)||!validStart(s)||!validHull(s.hull))return false
 if(s.stand!==undefined){
   // Away from its port a ship flies over open land, and keeps its stand.
   const here=worldFor(s)
   const world=here?.port?here:worldFor({...s,place:s.globe?siteFor(s.mission)?.place:undefined})
   if(!world?.port||!hasStand(world.theme,s.stand))return false
 }
 return s.version===1&&typeof s.pod==='string'&&Object.hasOwn(MISSIONS,s.mission)&&Object.hasOwn(PODS,s.pod)&&
 typeof s.complete==='boolean'&&Number.isFinite(s.fuel)&&s.fuel>=1&&s.fuel<=PODS[s.pod].fuel&&
 (s.shield===undefined||Number.isFinite(s.shield)&&s.shield>=0&&s.shield<=500)&&row(s.craft)&&row(s.station)&&
 s.station.fuel_kg===0&&s.craft.time_s===s.station.time_s&&s.craft.fuel_kg<=s.fuel
}
