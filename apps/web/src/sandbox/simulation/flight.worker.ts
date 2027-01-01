/// <reference lib="webworker" />
import {detached} from './fragments.ts'
import {advanceLoose} from './aftermath.ts'
import {ditchCommand,ditchControls,ditchPose} from './ditching.ts'
import {installation,kestrel,massOffset,powered,separation,shiftOrigin,translate,valvePowers,type Damage,type Couple,type Geometry,type Offset} from './installation.ts'
import {upgradeHardware,type Debris} from './debris.ts'
import {surfaceHit} from './surfaceImpact.ts'
import {contactPose,wheelControls,wheelPose,wheelCommand,runwayStart} from './rollout.ts'
import {dispatch,flightActive,validSwitches,horizonPose,installed,observe,support,validInstrument,type Propulsion,type Nozzles} from '../flightdeck/regulation.ts'
import {apronDatum,clearUpper,flightStands,selectedStand,standApproach,upperHeading} from '../berths/operations.ts'
import init,{sandbox,steer,descent,hardware,skin,outlook,ground_ahead,ground_seat,landscape_share,seek_haven,haven,lay_city,lay_roads,planned_roads,terrain_plan,site_plan} from '../../pkg/gravity.js'
import {MISSIONS,PODS,dryOf,massWithoutFuel,RADIUS,validSave,validHull,validStart,canDepart,type Aim,type Flight,type Reply,type Request,type Setup,type State,type Tick,type Pose,type Air,type Triple,type NodeSpec,type Hardware,type Hit,type Loosened,type Felled,mostFelled,type Skin,type Ground,type Haven} from './schema.ts'
import {bodyOf,goTo,ringed} from './body.ts'
import {knock,ringStep} from './ringed.ts'
import {resumeChart,startChart,startOffset} from './chartTransfer.ts'
import {attitudeOn,directionOn,felledOn,reseat,returning,seatOf,vectorOn} from './stations.ts'
import {flightSun,sunOver} from './sun.ts'
import {approachFor,SUNLIGHT,worldFor,validWorld,type WorldKey} from './worlds.ts'
import {checkpointSetup} from './launch.ts'
import {add,cross,spin,angle,body,direction,dot,initialPose,mag,mu,scale,sub,surfaceVelocity,unit,zero} from './frames.ts'

import {engines,equipment,knownVehicle} from '../avionics/vehicle.ts'
import {driveFor, liftExhaust, mainExhaust} from '../avionics/propellant.ts'
import {burnFuel,burnTrial,cutoff,type Step} from './burn.ts'
import { slewTime } from '../orbital/slew.ts'
import { settling } from '../maneuver/path.ts'
import { flyPreview } from '../maneuver/forecast.ts'
import {neighborhood,relativeFrame} from './neighborhood.ts'
import {airframeOf} from './airModel.ts'
import {clearAirStart} from './airStart.ts'
import {treesNear,treesOf,type Trees} from './trees.ts'
import {unpack,unseat,grain,soilBytes,seating} from './survey.ts'
import {decodeSite} from './sites.ts'
import {neighborOf} from '../view/neighbor.ts'
import {spread} from '../genesis/natives.ts'
import {approachRocks,collide,launchRocks,survey,type Bump} from './solid.ts'
import type {HullShape} from '../vessel/shape.ts'
import {flightStep,inertia,jetShare,pointed,skinOf,skinParts,surfaces,type Airframe} from './airframe.ts'
import {storeRoads,takeRoads} from './releasedRoads.ts'
import {roadSite} from './roadPlan.ts'
import {arrivalRoads,type Packet} from './arrivalRoads.ts'

const ready=init()
const incoming=arrivalRoads(ready)
// A slow port download must not let subsequent controls run before reset.
let pending=Promise.resolve()
let looked=''
let now:Tick|undefined
function solve(setup:Setup,state?:State,step_s=0,throttle=0,aim:Aim|{inertial:Triple}='prograde',samples=160,dry_kg=massWithoutFuel(setup)){
 const m=MISSIONS[setup.mission]
 return JSON.parse(sandbox(JSON.stringify({drive:driveFor(setup),state,step_s,throttle,aim,samples,altitude_m:m.alt,
  eccentricity:m.e,dry_kg,fuel_kg:setup.fuel,globe:!!setup.globe,
  ...setup.mission==='rings'?{centre:{radius_m:RADIUS,mu_m3_s2:mu}}:{}}))) as Flight
}
type Rig={pose:Pose,stick:Triple,flaps_rad?:number[],profile?:Damage}
/** Parts that broke off, by their place in the airframe. */
const gone=(parts?:Hardware)=>parts?.parts?.flatMap((p,i)=>p.away?[i]:[])??[]
// Longest piece of flight that the assist answers at once, in seconds.
const ASSIST=1/60
type ContactStep={brake?:boolean,structures?:boolean,motion?:[Offset,Offset]}
function atmosphere(setup:Setup,craft:State,nose:Triple,dt:number,power:number,prior?:Air,rig?:Rig,kit?:Propulsion,worn?:Hardware,contact?:ContactStep){
 return JSON.parse(descent(JSON.stringify({drive:driveFor(setup),state:craft,step_s:dt,throttle:power,support:kit,nose,dry_kg:dryOf(setup,worn),
  ditching:ditchCommand(setup,kit,prior),wheels:wheelCommand(setup,kit,prior,contact?.brake,worn),structures:contact?.structures,motion:contact?.motion,
  airframe:rig?{entry_panel:true,attitude_xyzw:rig.pose.attitude_xyzw,omega_rad_s:rig.pose.omega_rad_s,stick:rig.stick,
   center_m:rig.profile?.center,servo:rig.profile?.servos,
   lost:gone(worn),inertia_kg_m2:inertia(dryOf(setup,worn)+craft.fuel_kg),parts:airframeOf(setup.hull).parts,flaps_rad:rig.flaps_rad}:undefined,
  shield_kg:setup.shield??0,thermal:prior?.thermal,weather:setup.weather,world:worldFor(setup.place?setup:reseat(setup,craft,0)),pad:setup.mission==='landing'?[1,0,0]:undefined}))) as Air
}
const texts=new WeakMap<Airframe,string>()
function partsText(hull?:HullShape){
 const frame=airframeOf(hull)
 let text=texts.get(frame)
 if(!text)texts.set(frame,text=JSON.stringify(frame.parts))
 return text
}
// Use the mass actually expended by the accepted physical interval. A collision,
// exhausted tank or earlier failure may shorten it. Neither a preview nor a
// checkpoint refresh is allowed to spend the same propellant a second time.
function condition(setup:Setup,prior:Hardware|undefined,start:State,end:State,pose:Pose,first?:Air,last?:Air,lift_burned_kg=0,hits?:Hit[]):Hardware{
 const step_s=Math.min(120,Math.max(0,end.time_s-start.time_s))
 const coating_kg=last?.thermal.coating_kg??setup.shield??0
 const velocity_m_s=last?.environment?.relative_air_m_s??surfaceVelocity(end)
 const mean=(key:'heat_w'|'dynamic_pressure_pa')=>((first?.[key]??0)+(last?.[key]??0))*.5
 const {nose,roof}=body(pose)
 const request=JSON.stringify({drive:driveFor(setup),prior,hits,dry_kg:hits&&dryOf(setup),step_s,nose,roof,velocity_m_s,
   support_m:last?.support_m,up:unit(end.position_m),
   heat_w:mean('heat_w'),dynamic_pressure_pa:mean('dynamic_pressure_pa'),coating_kg,
   ablated_kg:step_s?Math.max(0,(first?.thermal.coating_kg??setup.shield??0)-coating_kg):0,
   fuel_kg:end.fuel_kg,lift_burned_kg,burned_kg:step_s?Math.max(0,start.fuel_kg-end.fuel_kg):0,
   impact_m_s:step_s&&last?.crashed&&!first?.crashed&&!last.ditching?last.environment?.speed_m_s??mag(velocity_m_s):0})
 // The parts are long and never change, so their text is made once.
 return JSON.parse(hardware(`${request.slice(0,-1)},"parts":${partsText(setup.hull)}}`)) as Hardware
}
// A save names its world by kind and seed, so a new version of the generator
// can raise or lower the land under it. Such a save shows another height for
// the ground than the world has now. Stand a landed ship on the closest ground
// that holds it, and lift a flying one clear of the hills. All other saves,
// and everything but position and velocity, stay as they are. A ship on its
// gear stands that much higher.
function settle(setup:Setup,craft:State,pose:Pose,air?:Air,kit?:Propulsion):State{
 if(!worldFor(setup)||!air?.environment||air.ground_m===undefined||mag(craft.position_m)-RADIUS>boundary)return craft
 const nose=body(pose).nose,start=unit(craft.position_m)
 const structures=!air.landed&&setup.vehicle==='kestrel'&&worldFor(setup)?.port
 const ground=(up:Triple)=>atmosphere(setup,{...craft,position_m:scale(up,RADIUS+4900)},nose,0,0,undefined,undefined,undefined,undefined,{structures}).ground_m??0
 const height=ground(start),gear=air.support_m??0
 if(Math.abs(height-air.ground_m)<.01)return craft
 const place=(up:Triple,altitude:number):State=>({...craft,position_m:scale(up,RADIUS+altitude),
   velocity_m_s:cross([0,0,spin],scale(up,RADIUS+altitude))})
 if(!air.landed&&!air.crashed){
   const before=mag(craft.position_m)-RADIUS
   const altitude=Math.max(before,height+Math.max(gear+.05,Math.min(300,before-air.ground_m)))
   if(altitude===before)return craft
   return {...craft,position_m:scale(start,RADIUS+altitude)}
 }
 if(air.landed){
   const east=unit(cross([0,0,1],start)),north=cross(start,east)
   for(let ring=0;ring<=60;ring++)for(let k=0;k<(ring?8:1);k++){
     const angle=(k+ring%2/2)*Math.PI/4,r=ring*16
     const up=unit(add(scale(start,RADIUS),add(scale(east,r*Math.cos(angle)),scale(north,r*Math.sin(angle)))))
     const stand=place(up,ground(up)+gear)
     const reading=atmosphere(setup,stand,nose,0,0,undefined,undefined,kit)
     if(reading.landed&&!!reading.environment?.water===air.environment.water)return stand
   }
 }
 return place(start,height+gear)
}
// Heat, ice, snow and water on the outside, at most ten times a second of
// flight. The state steps by simulated time, so a replay gives the same frames.
function outside(setup:Setup,craft:State,pose:Pose,parts:Hardware,prior?:Skin):Skin|undefined{
 const world=worldFor(setup)
 if(!world)return
 const step_s=prior?craft.time_s-prior.time_s:0
 if(prior&&step_s<.0999)return prior
 const sun=world.globe?flightSun(setup,craft.position_m,craft.time_s):sunOver(world,craft.time_s)
 const reply=JSON.parse(skin(JSON.stringify({world,weather:setup.weather,position_m:craft.position_m,velocity_m_s:craft.velocity_m_s,
  time_s:craft.time_s,attitude_xyzw:pose.attitude_xyzw,omega_rad_s:pose.omega_rad_s,
  sun_w_m2:scale(sun,sun[1]>0?SUNLIGHT:0),step_s:Math.min(60,step_s),patches:skinOf(setup.hull),
  inner_k:skinParts.map(k=>parts[k].temp_k),backing_w_m2_k:5,frost:prior?.frost})))
 return {...reply,time_s:craft.time_s} as Skin
}
// What the weather of the last hours has left on the ground below. It depends on
// place and time alone, so it is asked for now and then and never saved.
// One answer costs as much as a few steps of flight, and puddles are slow.
let below:{key:string,ground:Ground}|undefined
function groundOf(setup:Setup,craft:State):Ground|undefined{
 const world=worldFor(setup)
 if(!world||mag(craft.position_m)>RADIUS+30000)return
 const time_s=10*Math.floor(Math.max(0,craft.time_s)/10),key=JSON.stringify([world,setup.noon,setup.weather,time_s])
 if(below?.key!==key)below={key,ground:JSON.parse(outlook(JSON.stringify({world,weather:setup.weather,position_m:craft.position_m,time_s,
  reach_m:1000,sun_w_m2:SUNLIGHT*Math.max(0,(world.globe?flightSun(setup,craft.position_m,craft.time_s):sunOver(world,time_s))[1])}))).ground}
 return below.ground
}
// How far a ship looks for a place to land. The place stays where it is, so
// the search is only repeated once the way there has changed.
const HAVEN_REACH=400
// In dense forest one search costs as much as ten steps of flight. So it goes on
// between the steps, `PIECE` ms at a time, and the last answer stands until then.
const PIECE=2
let trees:Trees|undefined
let nearest:{key:string,at:Triple,slack:number,haven:Haven|null}|undefined
let seeking:{key:string,at:Triple}|undefined
let regrown=false,lost:unknown
/** Goes on with the search for up to `ms`. True once it has its answer. */
function seek(ms:number){
 if(!seeking)return false
 const end=performance.now()+ms
 let text:string|undefined
 do text=haven(1);while(text===undefined&&performance.now()<end)
 if(text===undefined)return false
 const {key,at}=seeking,found=JSON.parse(text) as Haven|null
 const away=found?Math.hypot(at[0]-found.offset_m[0],at[2]-found.offset_m[1]):HAVEN_REACH
 nearest={key,at,slack:Math.max(4,away/16),haven:found}
 seeking=undefined
 return true
}
function aside(){
 try{
  if(seek(PIECE)){
   // Only the page that plants trees shows the place while it is paused.
   if(trees)self.postMessage({kind:'landing'} satisfies Reply)
  }else if(seeking)setTimeout(aside)
 }catch(e){seeking=undefined;lost=e}
}
// A step that comes to new ground waits for a whole block of it. So the blocks
// on the way are worked out between the steps, one at a time. It changes no result.
const AHEAD=2
let coming=false
let flightRevision=0,idleRocks:((world:WorldKey)=>boolean)|undefined
function lookAhead(){
 coming=false
 const world=now&&worldFor(now.setup),craft=now?.craft.state
 if(!world||!craft||now?.air?.landed||mag(craft.position_m)>RADIUS+30000||mag(surfaceVelocity(craft))>1500)return
 try{
  if(ground_ahead(JSON.stringify({world,position_m:craft.position_m,velocity_m_s:craft.velocity_m_s,time_s:craft.time_s,ahead_s:AHEAD}))){
   watchAhead()
   return
  }
 }catch(e){lost=e;return}
 if(idleRocks){
  try{
   if(idleRocks(world)){watchAhead();return}
  }catch{ /* An uncached square is retried by the live collision sweep. */ }
  idleRocks=undefined
 }
}
function watchAhead(){
 if(coming)return
 coming=true
 setTimeout(lookAhead)
}
/** The place to land for a slow ship. A new flight has it at once. */
function havenOf(t:Tick,fresh:boolean):Haven|null|undefined{
 if(lost){const e=lost;lost=undefined;throw e}
 const world=worldFor(t.setup),at=world&&!t.air?.landed&&!t.air?.crashed?settling(t,relativeFrame(t)):undefined
 if(!at)return
 const key=JSON.stringify(world)
 const moved=regrown||nearest?.key!==key||Math.hypot(at[0]-nearest.at[0],at[2]-nearest.at[2])>nearest.slack||Math.abs(at[1]-nearest.at[1])>15
 if(moved&&(fresh||regrown||seeking?.key!==key)){
  // Crowns reach some metres out from their stems.
  const around=trees&&JSON.stringify(trees.world)===key?treesNear(trees.list,at[0],at[2],HAVEN_REACH+40,t.felled):new Float32Array()
  const waiting=!!seeking
  seek_haven(JSON.stringify({world,offset_m:[at[0],at[2]],altitude_m:at[1],reach_m:HAVEN_REACH}),around)
  seeking={key,at};regrown=false
  if(fresh)seek(Infinity)
  else if(!waiting)setTimeout(aside)
 }
 return nearest?.key===key?nearest.haven:undefined
}
/** The first attitude of a flight, on any chart. */
function worldPose(setup:Setup,s:State,landing:boolean,entry:boolean):Pose{
 if(setup.mission==='rings'){
  // The roof points out of the rings: a quarter turn about the way that it flies.
  const pose=initialPose(s,landing,entry),[x,y,z,w]=pose.attitude_xyzw,k=Math.SQRT1_2
  return {...pose,attitude_xyzw:[k*(x-z),k*(y-w),k*(z+x),k*(w+y)]}
 }
 if(!setup.place)return initialPose(s,landing,entry)
 const {up,east,north}=seatOf(setup.place),v=surfaceVelocity(s),r:Triple=[mag(s.position_m),0,0]
 const pose=initialPose({...s,position_m:r,velocity_m_s:add(cross([0,0,spin],r),[dot(v,up),dot(v,east),dot(v,north)])},landing,entry)
 return {...pose,attitude_xyzw:attitudeOn(setup.place,pose.attitude_xyzw)}
}
// A legacy flight binary may know only the original field. Probe the two
// new contact planes once per site, in the stationary chart at epoch zero.
// No additional copy of the city survey, no per-step or per-lane queries.
let checkedUpper:{key:string,level?:number}|undefined
function upperDeck(setup:Setup){
 const world=worldFor(setup)
 if(!world?.port)return
 const key=JSON.stringify(world)
 if(checkedUpper?.key===key)return checkedUpper.level
 const pads=flightStands(world.theme).filter(b=>b.type==='upper')
 const clear=pads.length===2&&pads.every(b=>{
   const up=directionOn(world.place,b.x,b.z),position_m=scale(up,RADIUS+3400)
   const state={time_s:0,position_m,velocity_m_s:cross([0,0,spin],position_m),fuel_kg:setup.fuel}
   return clearUpper(b,atmosphere(setup,state,up,0,0))
 })
 checkedUpper={key,level:clear?apronDatum+pads[0].deck:undefined}
 return checkedUpper.level
}
function checkArrival(setup:Setup){
 const stand=selectedStand(setup)
 if(!stand)throw Error('Unknown landing position')
 if(stand.type==='upper'&&upperDeck(setup)!==apronDatum+stand.deck)
   throw Error('Passenger flight deck unavailable in this survey')
}
// A fresh low start precedes the renderer's first tree packet. Grow only
// the plots that can obstruct the hull, using the same 16 m samples and
// the same chart origin as the page. A margin covers crowns and the outer
// plots whose seeds and slopes depend on neighbouring samples.
async function openingTrees(world:WorldKey,key:string,reach:number,x=0,z=0){
 const [{scatter},{grid},{groundOf}]=await Promise.all([
   import('../land/scatter.ts'),import('../land/field.ts'),import('../land/groundwork.ts'),
 ])
 const {step}=seating,half=Math.ceil((reach+112)/step),side=2*half+1
 const centre:[number,number]=[step*Math.round(x/step),step*Math.round(z/step)]
 const {heights,cover}=unseat(ground_seat(key,step/8,half,0,side,...centre))
 // One survey band supplies the chart metadata, including wind and sea.
 // Use the small seat for the surrounding mesh too, without constructing
 // a second whole landscape merely to provide the rim of the grid.
 const band=unpack(landscape_share(key,0,64,...centre),{part:0,parts:64})
 const axis=(base:number)=>Float64Array.from({length:side},(_,i)=>base+(i-half)*step)
 const n=heights.length,vertices=new Float32Array(4*n),biomes=new Float32Array(8*n),soils=new Uint8Array(soilBytes*n)
 for(let i=0;i<n;i++){
   const p=grain*i
   vertices[4*i]=heights[i]
   vertices[4*i+1]=cover[p]/255
   vertices[4*i+2]=cover[p+1]/255
   vertices[4*i+3]=200+cover[p+2]*.5
   for(let c=0;c<8;c++)biomes[8*i+c]=cover[p+4+c]/255
   soils.set(cover.subarray(p+12,p+12+soilBytes),soilBytes*i)
 }
 const neighbor=world.town&&neighborOf(world,world)
 const town=neighbor?neighbor.land(decodeSite(site_plan(JSON.stringify(neighbor.world)))):undefined
 const site=world.port?band.site??decodeSite(site_plan(key)):undefined
 const data=groundOf(world,{...band,site,east:axis(centre[0]),south:axis(centre[1]),vertices,biomes,soils},centre,town)
 data.seat={step,heights,cover}
 const plants=scatter(data,grid(data).climate)
 return treesOf(plants.patches,spread)
}
async function dryGround(world:WorldKey,ground:number,east:number,south:number){
 const key=JSON.stringify(world),at:Triple=[east,ground+30,south]
 const known=!world.port&&trees&&JSON.stringify(trees.world)===key?trees.list:undefined
 // The landing search checks level footing and lateral clearance. Most
 // launches need only the inner ring. Widen it once on steep or busy sites.
 for(const reach of known?[HAVEN_REACH]:[64,HAVEN_REACH]){
   const around=treesNear(known??await openingTrees(world,key,reach,east,south),east,south,reach+40)
   seek_haven(JSON.stringify({world,offset_m:[east,south],altitude_m:at[1],reach_m:reach}),around)
   seeking={key,at}
   seek(Infinity)
   const found=nearest?.haven
   if(!found||found.water)continue
   // In flight an obstructed site can be suggested as a last resort. Never
   // place a parked hull inside a crown. Match ROOM_M in the landing solver.
   const [x,z]=found.offset_m
   let clear=true
   for(let i=0;i<around.length;i+=4)
     if(Math.hypot(around[i]-x,around[i+1]-z)<12+around[i+2]){clear=false;break}
   if(clear)return found
 }
 throw Error('No clear, level dry landing site within 400 m. Choose an air start.')
}
// A chart selects the tangent plane for these launches. Only a surface start
// needs a terrain query. Orbit speed is inertial, with no ground spin added.
async function startAt(setup:Setup,station:Flight):Promise<Tick>{
 setup=startChart(setup)
 const world=worldFor(setup),{vehicle,height,heading}=setup
 if(!world||!setup.place||vehicle!=='kestrel'||height===undefined)throw Error('Choose a Kestrel and a site on the home globe')
 if(setup.stand!==undefined&&!selectedStand(setup))throw Error('Unknown landing position')
 if(setup.start==='orbit'){
   const {up,east}=seatOf(setup.place),radius=RADIUS+height
   const state={position_m:scale(up,radius),velocity_m_s:scale(east,Math.sqrt(mu/radius)),time_s:0,fuel_kg:setup.fuel}
   return {...assemble(setup,solve(setup,state),station,false,horizonPose(state)),systems:installed(vehicle,false,false)}
 }
 if(world.port&&(!setup.startPlace||setup.stand)){
   if(setup.stand===undefined)setup={...setup,stand:'P1'}
   checkArrival(setup)
 }
 const stand=selectedStand(setup),park=setup.start==='landed'
 const water=setup.start==='ditch'
 const systems=installed(vehicle,true,!water&&(park||height<=250))
 if(water)systems.switches={...systems.switches,level:false,hold:false,brake:false}
 const final=setup.start==='final'
 if(final){
   if(!world.port||!setup.startPlace||setup.stand)throw Error('Choose a runway for short final.')
   systems.switches.brake=false
 }
 const point=(x:number,z:number)=>{
   const up=directionOn(setup.place,x,z)
   const at=(altitude:number):State=>{
     const position_m=scale(up,RADIUS+altitude)
     return {position_m,velocity_m_s:cross([0,0,spin],position_m),time_s:0,fuel_kg:setup.fuel}
   }
   const high=at(20000)
   // On a stationary launch the requested heading selects the tangent for
   // the attitude only. At a pole the chart's meridian defines east.
   const east=unit(cross([0,0,1],up),seatOf(setup.place).east)
   const angle=(heading??90)*Math.PI/180
   const axis=add(scale(east,Math.sin(angle)),scale(cross(up,east),Math.cos(angle)))
   const initial=horizonPose({...high,velocity_m_s:add(high.velocity_m_s,axis)})
   const pose=water?{...contactPose(initial,[0,0,Math.PI/30],1),omega_rad_s:zero}:
     heading===undefined&&stand?.type==='upper'?upperHeading(initial,world.theme):initial
   const kit=support(vehicle,pose,systems)
   const read=(state:State)=>atmosphere(setup,state,body(pose).nose,0,0,undefined,undefined,kit)
   const probe=read(high)
   if(!probe.environment||probe.ground_m===undefined||probe.support_m===undefined)throw Error('Surface survey unavailable')
   return {at,pose,read,ground:probe.ground_m,gear:probe.support_m,water:probe.environment.water,pool:probe.environment.pool_m}
 }
 const [east,south]=startOffset(setup)
 if(!stand&&Math.hypot(east,south)>=returning)throw Error('Invalid landing coordinates')
 let site=point(stand?.x??east,stand?.z??south)
 if(park&&!stand){
   if(site.water&&!site.pool)throw Error('This point is over water. Choose an air start or a dry landing site.')
   const found=await dryGround(world,site.ground,east,south)
   site=point(...found.offset_m)
 }
 let start=site.ground+(park?site.gear:height)
 if(world.port&&!park&&!stand){
   const frame=airframeOf(setup.hull)
   start=clearAirStart(world,east,south,start,site.at(start).position_m,site.pose,systems.gear===1,frame,reachOf(frame)+1)
 }
 // Short final is a normal flight. Set the initial surface-relative
 // velocity once, with the real wind, brakes and lift controls live.
 const arrival=site.at(start)
 if(final)arrival.velocity_m_s=add(arrival.velocity_m_s,sub(scale(body(site.pose).nose,92),scale(unit(arrival.position_m),3)))
 if(water){
   if(!site.water||site.pool)throw Error('Choose open water for a ditching approach.')
   const up=unit(arrival.position_m)
   const along=unit(cross(up,body(site.pose).right))
   arrival.velocity_m_s=add(arrival.velocity_m_s,sub(scale(along,36),scale(up,1.5)))
 }
 const air=site.read(arrival)
 if(!air.environment||air.failed||air.crashed||air.landed!==park||
    park&&(air.environment.water||air.environment.obstruction||stand&&!air.on_pad))
   throw Error('Unsafe starting position. Choose another site or a higher air start.')
 const craft=solve(setup,air.state)
 const tick={...assemble(setup,craft,station,false,site.pose,air),systems}
 // Match solid.ts's maximum tree height. A crown over the wing does not
 // imply a collision. Use the live hull, rock and trunk collision geometry.
 if(!park&&!stand&&height<=70+reachOf(airframeOf(setup.hull))){
   const key=JSON.stringify(world)
   const list=!world.port&&trees&&JSON.stringify(trees.world)===key?trees.list:await openingTrees(world,key,0,east,south)
   // strike::first ignores contacts that aren't closing. Query the same
   // stationary pose with opposite endpoint velocities along each axis,
   // so at least one endpoint closes on any overlap normal. The sweep
   // requires positive time. Follow the chart spin for one microsecond.
   // No query state, impulse or clock change is applied to the flight.
   const state=craft.state,dt=1e-6
   const position_m=add(state.position_m,scale(state.velocity_m_s,dt))
   const mass=dryOf(setup,tick.hardware)+craft.state.fuel_kg+air.thermal.coating_kg
   for(const axis of [[1,0,0],[0,1,0],[0,0,1]] as Triple[]){
     const from={...state,velocity_m_s:add(state.velocity_m_s,axis)}
     const to={...state,time_s:dt,position_m,velocity_m_s:sub(state.velocity_m_s,axis)}
     const hit=collide(strikeStep(setup,tick.hardware,from,{...air,state:to},tick.pose,tick.pose,mass,[],{world,list}))
     if(hit?.hits.length){
       const obstacle=hit.hits[0].kind==='trunk'?'tree':'rock'
       throw Error(`A ${obstacle} blocks this position. Choose a higher air start.`)
     }
   }
 }
 return tick
}
function make(setup:Setup):Tick|Promise<Tick> {
 if(setup.vehicle!==undefined&&!knownVehicle(setup.vehicle))throw Error('Unknown vehicle')
 if(!validWorld(setup)||!validStart(setup)||!validHull(setup.hull)||!Object.hasOwn(PODS,setup.pod)||!Object.hasOwn(MISSIONS,setup.mission)||!Number.isFinite(setup.fuel)||
 setup.fuel<1||setup.fuel>PODS[setup.pod].fuel||!(setup.shield===undefined||setup.shield>=0&&setup.shield<=500))throw Error('Invalid vehicle')
 const fixed=solve({mission:'station',pod:'freight',fuel:1,...setup.globe?{globe:true}:{}})
 const r=fixed.state.position_m[0],v=fixed.state.velocity_m_s[1]
 // The same drift past each other on every planet, for one lap takes as long as
 // its orbit does.
 const turn=v/r
 let station=solve(setup,{time_s:0,position_m:[r-175,1040,845],velocity_m_s:[-1040*turn,v+142*turn,-319*turn],fuel_kg:0})
 if(setup.start!==undefined)return startAt({...setup,vehicle:setup.vehicle??'kestrel'},station)
 let craft=solve(setup)
 if(setup.mission==='rings'){
  // Over the pieces and as fast as they are, with the station far ahead.
  const {position_m:[far],velocity_m_s:[,speed]}=craft.state,[s,c]=[Math.sin(.02),Math.cos(.02)]
  craft=solve(setup,{...craft.state,position_m:[far,0,65]})
  station=solve(setup,{time_s:0,position_m:[far*c,far*s,900],velocity_m_s:[-speed*s,speed*c,0],fuel_kg:0})
 }
 const land=setup.mission==='landing',entry=setup.mission==='entry'
 if(setup.mission==='rescue')craft=solve(setup,{...craft.state,velocity_m_s:[-60,v-250,0]})
 // An entry comes back from a high orbit, faster than a low one.
 if(land||entry)craft=solve(setup,{...craft.state,velocity_m_s:land?[-18,spin*craft.state.position_m[0],0]:[-600,3500,0]})
 const world=worldFor(setup),arrival=standApproach(setup)
 if(world){
   if(world.port&&setup.stand!==undefined)checkArrival(setup)
   const {east,south,height,velocity:[vx,vy,vz]}=arrival??approachFor(setup.mission,setup.height)
   const up=directionOn(setup.place,east,south)
   const survey={...craft.state,position_m:scale(up,RADIUS+3400)}
   const datum=atmosphere(setup,survey,up,0,0).ground_m??0
   const position_m=scale(up,RADIUS+datum+height)
   const velocity_m_s=add(cross([0,0,spin],position_m),vectorOn(setup.place,[vx,vy,vz]))
   craft=solve(setup,{...craft.state,position_m,velocity_m_s})
 }
 const systems=setup.vehicle?installed(setup.vehicle,!!world||land,!!arrival||land||setup.mission==='ocean'||setup.mission==='forest'||setup.mission==='dustport'):undefined
 const initial=systems?.active?horizonPose(craft.state):worldPose(setup,craft.state,!!arrival||MISSIONS[setup.mission].aim==='radial-out',entry||!!world)
 const pose=systems?.active&&world?.port&&selectedStand(setup)?.type==='upper'?upperHeading(initial,world.theme):initial
 const kit=systems&&setup.vehicle?support(setup.vehicle,pose,systems):undefined
 const air=land||entry||world?atmosphere(setup,craft.state,body(pose).nose,0,0,undefined,undefined,kit):undefined
 return {...assemble(reseat(setup,craft.state,craft.altitude_m),craft,station,false,pose,air),...systems?{systems}:{}}
}
// A globe jump retains its chart for navigation. Until the first encounter
// with air there is no weather, ground or collision chart to resolve in WASM.
const aboveSite=(setup:Setup,air?:Air)=>setup.start==='orbit'&&!air
function assemble(setup:Setup,craft:Flight,station:Flight,previous:boolean,pose:Pose,air?:Air,parts?:Hardware,prior?:Skin,preview=false):Tick{
 const a=craft.state,b=station.state
 const range=mag(sub(a.position_m,b.position_m)),relativeSpeed=mag(sub(a.velocity_m_s,b.velocity_m_s))
 const objectives:Partial<Record<Setup['mission'],boolean>>={
  station:range<300&&relativeSpeed<2,raise:craft.apoapsis_m!==null&&craft.apoapsis_m>=1500000&&craft.periapsis_m>=150000,
  rescue:craft.periapsis_m>=140000,escape:craft.apoapsis_m===null&&craft.state.fuel_kg>=500,
  entry:craft.altitude_m<30000&&!air?.failed,landing:!!air?.landed
 }
 const met=objectives[setup.mission]??!!air?.landed
 const hardware=parts??condition(setup,undefined,a,a,pose,air,air)
 const remote=preview||aboveSite(setup,air)
 return {setup,craft,station,pose,air,hardware,skin:remote?undefined:outside(setup,a,pose,hardware,prior),ground:remote?undefined:groundOf(setup,a),range,relativeSpeed,complete:previous||(!craft.impact&&!air?.failed&&!hardware.failed&&met)}
}
/** Height of the air, which only the home planet has. */
let boundary=120000
const radial=(s:State)=>dot(s.velocity_m_s,unit(s.position_m))

// In a 300 s free-flight arc outside Earth, a negative-to-positive radial
// velocity crossing locates the intervening periapsis. Check it as well as
// both endpoints so a node after a grazing pass cannot masquerade as vacuum.
function coast(setup:Setup,start:Flight,dt:number,mass?:number) {
 let flight=start,entered=start.altitude_m<=boundary
 while(dt>1e-8&&!flight.impact){
   const h=Math.min(300,dt),before=flight
   flight=solve(setup,before.state,h,0,'prograde',0,mass)
   if(flight.altitude_m<=boundary || (before.periapsis_m<=boundary &&
     radial(before.state)<0 && radial(flight.state)>=0))entered=true
   dt-=h
 }
 return {flight,entered}
}

// A powered grazing pass can turn upward again inside the burn. The
// osculating periapsis is no longer constant, so bracket the low point
// by radial velocity and evaluate the same finite burn from ignition.
function entersDuringBurn(setup:Setup,start:Flight,end:Flight,throttle:number,heading:Triple,mass:number){
 if(end.altitude_m<=boundary)return true
 let lo=0,hi=end.state.time_s-start.state.time_s
 if(vacuumTime(setup,start,throttle,mass)>hi||radial(start.state)>=0||radial(end.state)<=0)return false
 while(hi-lo>1e-5){
   const mid=(lo+hi)*.5
   const at=solve(setup,start.state,mid,throttle,{inertial:heading},0,mass)
   if(at.altitude_m<=boundary)return true
   if(radial(at.state)<0)lo=mid
   else hi=mid
 }
 return false
}
// A node is an independent trial. No pending or failed forecast can debit
// propellant or alter either live trajectory.
function predict(t:Tick,spec:NodeSpec,revision:number):Reply {
 const {dv,throttle}=spec
 const speed=mag(dv)
 const now=t.craft.state.time_s
 const at=spec.at??now+spec.delay
 const delay=Math.max(0,at-now)
 if(!Number.isFinite(at)||!Number.isFinite(delay)||!Number.isFinite(spec.delay)||spec.delay<0||delay>43200||!(throttle>=.01&&throttle<=1)||!(speed<=12000))throw Error('Outside maneuver limits')
 // The forecast never renders or returns exterior finish. Skip the
 // independent frost / wetness simulation, keeping every force, actuator,
 // thermal damage and contact step identical to the live pilot.
 const advance:Step=(from,dt,power,nose)=>previewPilot(from,{kind:'pilot',dt,axes:zero,assist:spec.assist??true,throttle:power,samples:false},nose)
 if(spec.path)return flyPreview(t,spec,revision,previewPilot)
 if(spec.scope==='local')return neighborhood(t,spec,revision,advance)
 const {setup,craft}=t
 // A vacuum coast spends no fuel. Use the attached mass for the entire
 // trial, including the delta-v readout at cutoff and any grazing pass.
 const mass=massWithoutFuel(setup,t.hardware,t.air)
 const {flight:f,entered}=coast(setup,craft,delay,mass)
 const point=f.state,heading=direction(point,dv)
 const spent=burnFuel(t,speed)
 const power=throttle*(t.hardware?.thrust_fraction??1)
 let duration=power>0?cutoff(t,throttle,speed):0
 let future=solve(setup,point,Math.min(300,duration),power,{inertial:heading},200,mass)
 let reason:import('./schema.ts').Maneuver['reason']=at<now-1e-6?'late':power===0?'drive':f.impact||future.impact?'impact':
   entered||entersDuringBurn(setup,f,future,power,heading,mass)?'atmosphere':
   spent>point.fuel_kg+.00001?'fuel':duration>300?'duration':undefined
 // Derating during sustained burns can invalidate an otherwise legal node.
 // Preserve the fast analytic preview for cool, short changes of velocity.
 if(!reason&&duration>0&&(duration>50||(t.hardware?.drive.heat??0)>.5)){
    let start=t
    const nose=body(t.pose).nose
    while(point.time_s-start.craft.state.time_s>1e-8){
      const next=advance(start,Math.min(120,point.time_s-start.craft.state.time_s),0,nose)
      if(next.craft.state.time_s<=start.craft.state.time_s)break
      start=next
    }
    const result=burnTrial(start,advance,throttle,heading,speed,300)
    duration=result.duration
    reason=result.reason??(result.t.craft.altitude_m<=boundary?'atmosphere':undefined)
    future=solve(setup,result.t.craft.state,0,0,'prograde',200,massWithoutFuel(setup,result.t.hardware,result.t.air))
 }
 // An asymmetric installation changes the attitude jets' moment arms,
 // response and fuel use before ignition. Use the same valves as pilot().
 const profile=speed>0&&setup.vehicle==='kestrel'?
   installation(airframeOf(setup.hull),t.hardware,PODS[setup.pod].dry,mass+point.fuel_kg,kestrel,point.fuel_kg):undefined
 const slew_s=speed>0?slewTime(t,heading,
   (pose,q,dt,authority)=>rotate(pose,q,dt,authority,zero,undefined,profile)):undefined
 const port=coast(setup,t.station,future.state.time_s-craft.state.time_s).flight
 return {kind:'forecast',revision,craft:future,range:mag(sub(future.state.position_m,port.state.position_m)),
 maneuver:{...spec,duration,at,point,direction:heading,enough:!reason,
     ...(slew_s!==undefined?{slew_s}:{}),...reason?{reason}:{}}}
}

type Pilot=Extract<Request,{kind:'pilot'}>

// Outside the column, r'' is bounded below by minus the largest possible
// inward acceleration. The positive root gives a guaranteed vacuum interval,
// including tangential and outward motion. Close calls use the Rust column,
// which is exactly vacuum above its top. No tiny speed-based marching steps.
function vacuumTime(setup:Setup,f:Flight,power:number,mass:number){
 const room=f.altitude_m-boundary
 if(room<=0)return 0
 if(!power && f.periapsis_m>boundary)return Infinity
 const g=mu/(RADIUS+boundary)**2+engines(setup).mainN*power/mass
 const v=radial(f.state),root=Math.sqrt(v*v+2*g*room)
 return v<0?2*room/(root-v):(v+root)/g
}
type LiftTurn={acceleration:Triple,seconds:number}
type Turn=Pose&{jet_force_n?:Triple,trim_duty?:number}
function rotate(pose:Pose,q:Pilot,dt:number,authority=1,air_rad_s2:Triple=zero,lift?:LiftTurn,profile?:Damage,trim?:Couple):Turn{
 if(!dt)return pose
 // The integrator applies external moments either side of an RCS burn.
 // Limit the lift impulse to the main feed's actual powered interval.
 if(lift)air_rad_s2=add(air_rad_s2,scale(lift.acceleration,Math.min(1,lift.seconds/dt)))
 const {attitude_xyzw,omega_rad_s,rcs_kg}=pose
 const next=JSON.parse(steer(JSON.stringify({attitude_xyzw,omega_rad_s,rcs_kg,step_s:dt,axes:q.axes,assist:q.assist,authority,air_rad_s2,couples:profile?.couples,trim}))) as Turn
 // A tumbling wreck may not spin faster than a checkpoint can hold.
 next.omega_rad_s=next.omega_rad_s.map(v=>Math.min(20,Math.max(-20,v))) as Triple
 return next
}

// Keep the remaining shield mass across a skip out of the atmosphere. The
// cached observation follows the live state even outside the column, without
// retaining aerodynamic loads or making the original coating reappear.
function vacuumReading(air:Air,f:Flight,pose:Pose):Air{
 const state=f.state,v=surfaceVelocity(state),up=unit(state.position_m)
 const vertical_m_s=dot(v,up)
 const reading={...air,support_m:undefined,ventral_n:undefined,environment:undefined,airframe:undefined,state,vertical_m_s,horizontal_m_s:mag(sub(v,scale(up,vertical_m_s))),
   airspeed_m_s:mag(v),heat_w:0,dynamic_pressure_pa:0,thrust_n:f.thrust_n,
   tilt_deg:angle(body(pose).nose,up),ground_m:0,...'on_pad' in air?{on_pad:false}:{}}
 return reading
}

/** Rocks and trunks in the way of a step that `air` measured. */
function strikeStep(setup:Setup,parts:Hardware|undefined,from:State,air:Air,pose:Pose,turned:Pose,mass_kg:number,felled:Felled[]=[],nearby=trees,balance?:Geometry){
 const world=worldFor(setup),e=air.environment
 if(!world||!e||world.theme==='ocean')return
 const reach_m=reachOf(airframeOf(setup.hull)),to=air.state
 // A roof under the centre of the craft says nothing about a wingtip.
 // Skip a city sweep only when the whole chord clears its highest point.
 const ceiling=e.structure_ceiling_m
 const altitude=mag(to.position_m)-RADIUS
 const structures=world.port&&setup.vehicle==='kestrel'&&ceiling!==undefined&&
   Math.min(altitude,mag(from.position_m)-RADIUS)<=ceiling+reach_m+1+dot(sub(to.position_m,from.position_m),sub(to.position_m,from.position_m))/(8*RADIUS)
 return {world,over_m:altitude-(air.ground_m??0),reach_m,from,to,pose,turned,
  structures,wear:parts?.parts,dry_kg:PODS[setup.pod].dry,balance,
  mass_kg,inertia_kg_m2:inertia(mass_kg),lost:gone(parts),parts:partsText(setup.hull),trees:nearby,felled}
}
/** Pieces of a ring in the way of a step. */
function icy(setup:Setup,parts:Hardware|undefined,from:State,to:State,pose:Pose,turned:Pose,mass_kg:number,loosened?:Loosened,balance?:Geometry){
 return knock({from,to,pose,turned,mass_kg,inertia_kg_m2:inertia(mass_kg),reach_m:reachOf(airframeOf(setup.hull)),
  lost:gone(parts),wear:parts?.parts,dry_kg:PODS[setup.pod].dry,parts:partsText(setup.hull),loosened,balance})
}
const reaches=new WeakMap<Airframe,number>()
/** From the middle of the ship to its furthest point. */
function reachOf(frame:Airframe){
 let reach=reaches.get(frame)
 if(!reach)reaches.set(frame,reach=Math.max(...frame.parts.flatMap(p=>p.points_m.map(v=>mag(v as Triple)))))
 return reach
}
function previewPilot(t:Tick,command:Pilot,trialNose?:Triple):Tick{
 const step=pilot(t,command,trialNose,true).next()
 if(!step.done)throw Error('A forecast cannot request a city')
 return step.value
}
function install({key,city,roads}:Packet){
 if(city)try{lay_city(key,city)}catch{/* Unsupported charts are rebuilt on demand. */}
 if(roads)lay_roads(key,roads)
}
// A failed power or clearance check leaves a parked checkpoint untouched.
// An actual returning piece can interrupt any of the three departures.
// That encounter belongs to the new flight even when it stops immediately.
type Departure={unload?:boolean,struck?:boolean}
// Air and nozzle flow are integrated over the accepted flight interval.
// When a joint gives way, stop at its cast time and issue the rest of
// the commands on the smaller hull. The small overlap keeps the cast on
// the contact side of the endpoint, even on a very old flight clock.
function atContact(start:number,duration:number,hits:Hit[]){
 const margin=Math.max(4e-6,Math.abs(start)*Number.EPSILON*4)
 let fraction=1
 for(const hit of hits)fraction=Math.min(fraction,hit.fraction??1)
 const cut=duration*fraction+margin
 return cut<duration-margin?cut:Infinity
}
function* pilot(t:Tick,command:Pilot,trialNose?:Triple,preview=false,launch?:Departure):Generator<Promise<void>,Tick> {
 let departing=launch?.unload
 const q={...command}
 if(command.instruments!==undefined&&!validInstrument(command.instruments))throw Error('Invalid flight controls')
 const instant=command.instruments??{}
 let systems=t.systems
 let actuators:Nozzles|undefined
 let mainImpulse=0
 const {craft,pose,station}=t
 let setup=t.setup
 const fit=equipment(setup.vehicle)
 const {mainN,liftN,trimN,trimExhaust}=fit.engines
 const takeoff=!departing&&!trialNose?runwayStart(t,q.throttle,instant.settings?.brake):undefined
 const lifting=t.air?.ditching?.settled&&(instant.vertical??0)>0&&craft.state.fuel_kg>0
 if(t.hardware?.failed||t.air?.landed&&!departing&&!takeoff&&!lifting||t.air?.crashed||t.air?.failed||craft.impact)return t
 if(!Number.isFinite(q.dt)||q.dt<0||q.dt>120||q.dt>0&&q.dt<1e-9||
   !Number.isFinite(q.throttle)||q.throttle<0||q.throttle>1||
   !Array.isArray(q.axes)||q.axes.length!==3||!q.axes.every(v=>Number.isFinite(v)&&Math.abs(v)<=1)||
   typeof q.assist!=='boolean')throw Error('Invalid pilot interval, throttle or axes')
 let next=craft,turn:Turn=pose,air=t.air,parts=t.hardware,felled=t.felled,loosened=t.loosened
 let debris:Debris[]|undefined=t.debris
 let left=q.dt
 let untilHit=Infinity,recasts=0
 const samples=q.samples?192:0
 const frame=airframeOf(setup.hull)
 do{
  const previous=turn,initial=next.state,reading=air
  const seated=reseat(setup,initial,next.altitude_m,air?.ground_m===undefined?undefined:next.altitude_m-air.ground_m)
  q.throttle=command.throttle*(parts?.thrust_fraction??1)
  const attached=massWithoutFuel(seated,parts,reading)
  const safe=vacuumTime(seated,next,q.throttle,attached)
  const column=safe===0 || (safe<left && safe<=.25)
  const first=aboveSite(setup,air)
  if(!preview&&(first?column:seated!==setup)){
    // Entry can take several 20 ms pieces in the column before air is
    // recorded. Resolve the current city just once, even on the same chart
    // as the original orbit. Ordinary chart crossings keep their old path.
    const site=first&&roadSite(worldFor(seated))
    const key=site?JSON.stringify(site):''
    if(!first||key!==looked){
      const survey=incoming.take(seated,first?undefined:setup)
      if(survey)yield survey.then(install)
      if(first)looked=key
    }
  }
  if(felled&&seated!==setup)felled=felledOn(setup.place,seated.place,felled)
  setup=seated
  const startFlight=next,startSystems=systems,startLift=departing,startImpulse=mainImpulse
  const startDebris=debris,startIce=loosened,standing=felled
  q.axes=command.axes
  q.assist=command.assist
  const settings=instant.settings??systems?.switches
  const enabled=settings?.rcs??true
  const pressure=!column?0:air?.dynamic_pressure_pa??0
  const mass=dryOf(setup,parts)+initial.fuel_kg
  const dry=PODS[setup.pod].dry
  const wet=attached+initial.fuel_kg
  const profile=setup.vehicle==='kestrel'?installation(frame,parts,dry,wet,kestrel,initial.fuel_kg):undefined
  const balance=profile&&parts?.shed?{center:profile.center,rotational:profile.rotational}:undefined
  const tail=!!setup.vehicle&&!fit.airControl||!setup.vehicle&&(setup.mission==='landing'||!!setup.stand)
  // The hull solver blends the neutral forebody into the entry panel by
  // local Mach and incidence. Hinges retain their actual pressure loads
  // through that transition and lose their moment continuously in vacuum.
  const flying=pressure>0&&left>0&&!tail
  // Before the first steered step, read the push with the surfaces at rest and
  // again with a first guess, so that the assist starts with the whole trim.
  const begins=flying&&!air?.airframe
  let loads=flying?air?.airframe:undefined
  if(begins&&q.assist&&!trialNose)for(let i=0;i<2;i++){
   const stick:Triple=loads?surfaces(frame,q.axes,true,previous,pressure,mass,Infinity,loads,profile?.rotational):zero
   loads={...atmosphere(setup,initial,body(previous).nose,0,q.throttle,air,{pose:previous,stick,profile},undefined,parts).airframe!,stick}
  }
  const authority=Number(enabled)*(parts?.rcs_fraction??1)*(flying&&q.assist?jetShare(frame,pressure,mass,loads,profile?.rotational):1)
  let turning=!trialNose&&(flying||mag(q.axes)>0||mag(previous.omega_rad_s)>1e-9||!!profile&&q.throttle>0)
  const limit=flying&&!trialNose?Math.min(mag(q.axes)>0||mag(previous.omega_rad_s)>.02?.025:.25,flightStep(frame,pressure,mass)):turning?(q.throttle>0||column?.025:.125):column?.25:q.throttle>0&&(parts?.drive.heat??0)>.7?1:q.throttle>0?15:120
  // Choose one physical interval before issuing ANY actuator command.
  // The assist answers the push of the piece before, so its pieces are short
  // and equal at any frame rate.
  const piece=flying&&q.assist&&!trialNose?left/Math.ceil(left/ASSIST-1e-9):Infinity
  // The lift and translational loops run in simulation time. Long orbital
  // coasts are still analytical, including when the lift switch is AUTO.
  const managed=!!systems&&!trialNose
  const activeTrim=managed&&enabled&&settings?.brake&&!instant.inhibit
  const metering=managed&&column?1/50:activeTrim&&(mag(systems!.drift)>.004||t.range<13500)?.1:Infinity
  const iced=setup.mission==='rings'&&!trialNose&&!preview
  // The debris solver budgets 128 short legs per call. Don't let a long
  // orbital coast alias the turning thrust of a detached, still-lit motor.
  const hotLimit=left>3.2&&debris?.some(d=>d.outlets?.some(o=>o.fuel_kg>0&&o.force_n.some(Boolean)))?3.2:Infinity
  // The aerodynamic model holds its starting attitude over a short leg.
  // Keep the mid-step thrust axis within its angular sampling interval,
  // even just after a violent strike at an irregular display cadence.
  const spinLimit=flying&&profile&&!trialNose?.25/Math.max(.01,mag(previous.omega_rad_s)):Infinity
  const dt=Math.min(left,limit,piece,metering,hotLimit,spinLimit,untilHit,column?Infinity:safe,iced&&left>0?ringStep(initial,left):Infinity)
  const last=left-dt<1e-9
  const afloat=trialNose?undefined:reading?.ditching
  const wheels=trialNose?undefined:reading?.rollout??(reading?.landed?takeoff:undefined)
  const control=systems&&setup.vehicle?dispatch(systems,{
    craft:initial,altitude:next.altitude_m,column,mass:wet,pose:previous,
    hardware:parts,liftReserve:profile?.liftReserve??parts?.pod.integrity,air:reading,axes:q.axes,dt,power:command.throttle,vehicle:setup.vehicle,
    controls:trialNose?{inhibit:true}:wheels?wheelControls(instant):afloat?ditchControls(instant):instant,
    station:activeTrim&&!column&&t.range<13500?coast(setup,station,initial.time_s-craft.state.time_s).flight.state:undefined,
  }):undefined
  if(control){
    systems=control.state
    q.axes=control.axes
    q.throttle=control.power
    q.assist ||= control.assist
    turning ||= mag(q.axes)>0&&!trialNose
  }
  let hits:Hit[]|undefined
  const differential=control?.differential
  let liftTurn:LiftTurn|undefined
  const outlets=control&&profile?powered(profile,q.throttle,control.state.lift,control.vanes,control.balance):undefined
  if(outlets&&control){
    q.throttle=outlets.throttle
    control.state.lift=outlets.upward
    if(outlets.flow>0&&!trialNose){
      liftTurn={acceleration:outlets.acceleration,seconds:initial.fuel_kg/outlets.flow}
      turning ||= mag(outlets.acceleration)>1e-12
    }
  }else if(differential&&control){
    const thrust=control.state.lift*liftN*Math.hypot(1,...control.vanes)
    const flow=q.throttle*mainN/mainExhaust(setup)+thrust/liftExhaust(setup)
    liftTurn={acceleration:scale(differential.torque,1/inertia(wet)),seconds:initial.fuel_kg/flow}
    turning ||= mag(differential.torque)>0
  }
  const push=loads?.air_rad_s2
  const requested=control?.trim??zero
  let manifold:ReturnType<typeof translate>
  if(profile&&dt>0&&!trialNose&&!afloat&&!wheels&&mag(requested)>0){
    const basis=body(previous)
    manifold=translate(profile,[dot(requested,basis.nose),dot(requested,basis.roof),dot(requested,basis.right)])
    turning ||= !!manifold
  }
  if(afloat){
    turn=ditchPose(previous,initial,afloat,dt)
    turning=false
  }else if(wheels){
    turn=wheelPose(previous,initial,wheels,command.axes,dt)
    turning=false
  }else if(turning)turn=rotate(previous,q,dt,authority,push,liftTurn,profile,manifold?.response)
  else if(dt>0&&mag(turn.jets)>0)turn={...turn,jets:zero}
  // Sample the continuously rotating nose at mid-interval for thrust and
  // heating. End-of-step sensors and contact classification use the final pose.
  // The ground constrains attitude until the motors unload the feet.
  // A predicted free turn here can put the lower wheel straight back
  // through the pad before the very first powered microsecond.
  const middle=trialNose?pointed(previous,trialNose):departing?previous:
    turning&&(column||q.throttle>0||profile)?rotate(previous,q,dt/2,authority,push,liftTurn,profile,manifold?.response):turn
  const nose=trialNose??body(middle).nose
  // A damaged installation meters every valve on the same feed. On a
  // balanced craft we can solve the equivalent central force directly.
  const trim=manifold?scale(unit(requested),mag(manifold.response.force)*(turn.trim_duty??0)):
    dt&&mag(requested)>0?scale(requested,Math.min(1,turn.rcs_kg*trimExhaust/(mag(requested)*dt))):zero
  const kit=setup.vehicle&&systems?support(setup.vehicle,middle,systems,trim,control?.vanes):undefined
  if(kit&&turning&&turn.jet_force_n){
    const v=turn.jet_force_n,axis=body(middle)
    kit.jet_force_n=add(scale(axis.nose,v[0]),add(scale(axis.roof,v[1]),scale(axis.right,v[2])))
  }
  // Rust stops at contact, including at the very start of an interval.
  // Unload the feet by 0.003 mm for the first powered interval only.
  // Neither position nor vertical speed gets a free upward correction.
  if(departing&&kit&&kit.ventral>0){kit.extension=.999;departing=false}
  const center=dt>0&&!trialNose&&!wheels&&!afloat&&profile&&mag(profile.center)>1e-10?profile.center:undefined
  const motion:[Offset,Offset]|undefined=center?[massOffset(previous,center),massOffset(turn,center)]:undefined
  if(column){
   const before=next.state
   // A forecast holds its heading with the surfaces at rest.
   const stick=!flying?undefined:trialNose?zero:surfaces(frame,q.axes,q.assist,previous,pressure,mass,begins?Infinity:dt,loads,profile?.rotational)
   // A flight that begins in the air begins with its surfaces already trimmed.
   const flaps_rad=begins?undefined:loads?.flaps_rad
   const prior=wheels&&air?.landed?{...air,rollout:wheels}:air
   // Predictions still get the inexpensive, conservative column. During
   // flight the column supplies real decks and ground while the same
   // articulated sweep handles walls, bridges, towers, rocks and trunks.
   const contact:ContactStep={brake:settings?.brake,structures:!trialNose&&!preview&&setup.vehicle==='kestrel'&&worldFor(setup)?.port,motion}
   let measured=atmosphere(setup,before,nose,dt,q.throttle,prior,stick&&{pose:trialNose||wheels||afloat?middle:previous,stick,flaps_rad,profile},kit,parts,contact)
   const flown=stick&&measured.airframe?{...measured.airframe,stick,slope_m2:frame.slope_m2,rest_m2:frame.rest_m2}:undefined
   if(flown&&profile){
     flown.air_rad_s2=flown.air_rad_s2.map((a,i)=>Math.max(-950,Math.min(950,a*inertia(mass)/profile.rotational[i]))) as Triple
   }
   const terminal=measured.failed||measured.landed||measured.crashed
   if(turning){
    if(terminal||flown)turn=rotate(previous,q,terminal?Math.min(dt,Math.max(0,measured.state.time_s-before.time_s)):dt,authority,flown?.air_rad_s2,liftTurn,profile,manifold?.response)
    // Contact belongs to the orientation used for the accepted sweep.
    // Replacing it with a later attitude can briefly lift one foot and
    // discard the impact, repeatedly accepting zero time on the next step.
    if((terminal||measured.rollout||measured.ditching)&&kit)turn={...turn,attitude_xyzw:middle.attitude_xyzw}
    else if(motion&&center&&flown){
      // The accepted air loads can correct the predicted turn. Keep
      // its integrated centre fixed and rotate the design origin.
      const massState=shiftOrigin(measured.state,motion[1],1)
      measured.state=shiftOrigin(massState,massOffset(turn,center),-1)
    }
   }
   // A returning panel and a building can reach the same wing during
   // one step. Sweep the original path once, then refresh the instruments
   // from the final motion. A seating correction has no elapsed time.
   let blow:Bump|undefined
   if(measured.state.time_s>before.time_s&&!trialNose&&!preview){
     const terrain=terminal&&!contact.structures?undefined:
       strikeStep(setup,parts,before,measured,previous,turn,wet,felled,trees,balance)
     if(debris?.length){
       const result=detached(setup,partsText(setup.hull),before,measured.state,previous,turn,wet,
         parts?.parts,debris,undefined,{balance,survey:terrain&&survey(terrain)})
       debris=result.debris
       if(result.hits.length)blow=result
     }else blow=collide(terrain)
   }
   if(blow){
    hits=blow.hits
    if(blow.felled.length)felled=[...felled??[],...blow.felled].slice(-mostFelled)
    turn={...turn,attitude_xyzw:blow.attitude_xyzw,omega_rad_s:blow.omega_rad_s}
    measured={...measured,state:{...measured.state,position_m:blow.position_m,velocity_m_s:blow.velocity_m_s}}
   }
   if(blow||turning&&!((terminal||measured.rollout||measured.ditching)&&kit)){
    measured=atmosphere(setup,measured.state,body(turn).nose,0,q.throttle,measured,undefined,
      kit&&{...kit,attitude_xyzw:turn.attitude_xyzw},parts,{...contact,motion:undefined})
   }
   if(flown)measured.airframe=flown
   else if(!dt&&air?.airframe)measured.airframe=air.airframe
   next=solve(setup,measured.state,0,0,'prograde',last||terminal?samples:0,massWithoutFuel(setup,parts,measured))
   next.thrust_n=measured.thrust_n
   next.impact=measured.crashed
   if(air||next.altitude_m<=boundary||terminal)air=measured
  }else{
   const side=kit?.jet_force_n?add(trim,kit.jet_force_n):trim
   const origin=motion?shiftOrigin(initial,motion[0],1):initial
   if(mag(side)>1e-8){
     // Time-symmetric impulse split about the exact gravitational drift.
     // A missing partner in a jet couple can translate the vehicle even
     // during a main burn. Preserve both impulses and the actual mass loss.
     const dv=scale(side,.5*dt/wet)
     const advanced=solve(setup,{...origin,velocity_m_s:add(origin.velocity_m_s,dv)},dt,q.throttle,{inertial:nose},0,attached)
     const coasted=advanced.state
     next=solve(setup,{...coasted,velocity_m_s:add(coasted.velocity_m_s,dv)},0,0,'prograde',last?samples:0,attached)
     next.thrust_n=advanced.thrust_n
     next.impact ||= advanced.impact
   }else next=solve(setup,origin,dt,q.throttle,{inertial:nose},last?samples:0,attached)
   if(motion){
     // Orbit elements describe the centre trajectory. Keep the visual
     // datum continuous for collision sweeps, saved states and sensors.
     next.state=shiftOrigin(next.state,motion[1],-1)
     next.altitude_m=mag(next.state.position_m)-RADIUS
   }
   const met=iced&&dt>0?icy(setup,parts,initial,next.state,previous,turn,wet,loosened,balance):undefined
   if(met){
     loosened=met.loosened
     if(met.hits.length){
       hits=met.hits
       turn={...turn,attitude_xyzw:met.attitude_xyzw,omega_rad_s:met.omega_rad_s}
       const pushed=next.thrust_n
       next=solve(setup,{...next.state,position_m:met.position_m,velocity_m_s:met.velocity_m_s},0,0,'prograde',last?samples:0,attached)
       next.thrust_n=pushed
     }
   }
   if(air)air=vacuumReading(air,next,turn)
  }
  if(turn.jet_force_n)delete turn.jet_force_n
  const trimDuty=turn.trim_duty??0
  if(turn.trim_duty!==undefined)delete turn.trim_duty
  if(!column&&debris?.length&&dt>0&&!trialNose&&!preview){
    const met=detached(setup,partsText(setup.hull),initial,next.state,previous,turn,wet,parts?.parts,debris,undefined,{balance})
    debris=met.debris
    if(met.hits.length){
      hits=[...hits??[],...met.hits]
      turn={...turn,attitude_xyzw:met.attitude_xyzw,omega_rad_s:met.omega_rad_s}
      const state={...next.state,position_m:met.position_m,velocity_m_s:met.velocity_m_s}
      const observed=solve(setup,state,0,0,'prograde',last?samples:0,massWithoutFuel(setup,parts,air))
      next={...observed,impact:next.impact||observed.impact,thrust_n:next.thrust_n}
      if(air)air=vacuumReading(air,next,turn)
    }
  }
  let liftBurn=0
  if(kit&&control&&systems){
   const duration=Math.max(0,next.state.time_s-initial.time_s)
   const gas=manifold?0:mag(trim)*duration/trimExhaust
   if(gas)turn={...turn,rcs_kg:Math.max(0,turn.rcs_kg-gas)}
   observe(systems,initial,next.state,air?.vertical_m_s??0,wet,q.throttle,kit,control.track,setup.vehicle)
   const basis=body(middle)
   const localTrim:Triple=[dot(trim,basis.nose)/trimN,dot(trim,basis.roof)/trimN,dot(trim,basis.right)/trimN]
   actuators={main:next.thrust_n/mainN,ventral:(air?.ventral_n??0)/liftN,trim:localTrim,vanes:kit.vanes,balance:control.balance}
   if(outlets)actuators.outlets={main:outlets.main,lift:outlets.lift,jets:valvePowers(turn.jets,profile),
      trim:manifold?.power.map(level=>level*trimDuty)}
   const liftFlow=kit.ventral*liftN/liftExhaust(setup)
   const flow=q.throttle*mainN/mainExhaust(setup)+liftFlow
   const used=Math.max(0,initial.fuel_kg-next.state.fuel_kg)
   if(flow>0&&used){
     liftBurn=used*(liftFlow/flow)
     mainImpulse+=q.throttle*mainN/flow*Math.log(wet/(wet-used))
   }
   if(air?.landed||air?.crashed||air?.failed||next.state.fuel_kg<=0)systems={...systems,lift:0}
  }
  const previousWear=parts
  const surface=dt>0&&surfaceHit(frame,air,reading,wet,previousWear?.parts)
  if(surface)hits=[...hits??[],...surface]
  const assessed=condition(setup,parts,initial,next.state,middle,reading,air,liftBurn,hits)
  const splitHull=(assessed.shed??0)>(previousWear?.shed??0)
  // Resolve the next powered segment with the surviving tanks, valves,
  // lever arms and control surfaces. In the ring, ice and returning
  // fragments also share the earlier contact boundary. Bound retries
  // across a pilot command, including a pile of overlapping fragments.
  untilHit=Infinity
  if(hits?.length&&recasts<8&&(splitHull||iced&&startDebris?.length)){
    untilHit=atContact(initial.time_s,next.state.time_s-initial.time_s,hits)
    if(untilHit<dt){
      recasts++
      next=startFlight;air=reading;turn=previous;systems=startSystems;mainImpulse=startImpulse
      debris=startDebris;loosened=startIce;felled=standing;departing=startLift
      continue
    }
  }
  if(launch&&hits?.length)launch.struck=true
  parts=assessed
  if(parts.parts&&splitHull){
    const allocation=actuators?.outlets??{main:kestrel.main.map(()=>actuators?.main??0),lift:kestrel.lift.map(()=>actuators?.ventral??0)}
    const split=setup.vehicle==='kestrel'
      ?separation(kestrel,previousWear?.parts,parts.parts,next.state.fuel_kg,allocation,actuators?.vanes??[0,0])
      :{outlets:[],retained:next.state.fuel_kg}
    if(!preview&&!trialNose){
      // Stores were partitioned after the full accepted burn. The loose
      // motor still supplies its own impulse from the instant of release,
      // but that fraction of its burn has already left the feed.
      const paid_burn_kg=split.outlets.length?Math.max(0,initial.fuel_kg-next.state.fuel_kg):undefined
      debris=detached(setup,partsText(setup.hull),initial,next.state,previous,turn,wet,parts.parts,debris,
        {prior:previousWear?.parts,hits,outlets:split.outlets,paid_burn_kg}).debris
    }
    const state={...next.state,fuel_kg:split.retained}
    const observed=solve(setup,state,0,0,'prograde',last?samples:0,massWithoutFuel(setup,parts,air))
    next={...observed,impact:next.impact||observed.impact,thrust_n:next.thrust_n}
    if(air)air={...air,state}
  }
  if(parts.failed||next.impact||air?.failed||air?.landed||air?.crashed)break
  left=last?0:left-dt
 }while(left>0)
 const port=coast(setup,station,next.state.time_s-craft.state.time_s).flight
 const synced={...port,state:{...port.state,time_s:next.state.time_s}}
 const result:Tick={...assemble(setup,next,synced,t.complete,turn,air,parts,t.skin,preview),...felled?{felled}:{},...loosened?{loosened}:{}}
 if(debris)result.debris=debris
 return systems?{...result,systems,actuators,mainImpulse}:result
}
function* depart(t:Tick,roll?:Extract<Request,{kind:'depart'}>['roll']):Generator<Promise<void>,Tick>{
 if(!canDepart(t)||!t.air||!t.systems||t.setup.vehicle!=='kestrel')
   throw Error('Departure requires a powered Kestrel resting on its gear or afloat.')
 const launch:Departure={}
 if(t.air.ditching?.settled){
   // Take the wave-relative state as it stands. The lift motors must
   // actually unload the hull. Preserve damage, fuel and the RCS switch.
   const settings={...t.systems.switches,mode:'on' as const,level:true,hold:true,brake:false}
   const rise=yield* pilot(t,{kind:'pilot',dt:.8,axes:zero,throttle:0,assist:true,samples:true,instruments:{settings,vertical:1}},undefined,false,launch)
   if(!launch.struck&&rise.air?.landed)throw Error('Insufficient lift to clear the water.')
   return rise
 }
 if(roll){
   if(!runwayStart(t,roll.throttle,roll.settings.brake)||!roll.settings.down)
     throw Error('Line up on the runway and release the brake before applying power.')
   const taxi=yield* pilot(t,{kind:'pilot',dt:1/30,axes:zero,throttle:roll.throttle,
     assist:true,samples:true,instruments:{settings:roll.settings}},undefined,false,launch)
   if(!launch.struck&&taxi.air?.landed)throw Error('Insufficient thrust to start the takeoff roll.')
   return taxi
 }
 // A landed tick records velocity at first contact. Once parked, the hull
 // is at rest on the rotating surface. Keep the actual position, attitude,
 // fuel, damage and thermal state, including for a restored touchdown.
 const {setup,craft,hardware}=t
 const state={...craft.state,velocity_m_s:cross([0,0,spin],craft.state.position_m)}
 const pose={...t.pose,omega_rad_s:zero,jets:zero}
 const systems=installed('kestrel',true,true)
 // Reacquire hover and wheel support for the launch. A closed feed
 // must stay closed through the first assisted step as well.
 systems.switches.rcs=t.systems.switches.rcs
 systems.switches.lights=t.systems.switches.lights
 const air=atmosphere(setup,state,body(pose).nose,0,0,t.air,undefined,support('kestrel',pose,systems),hardware)
 if(!air.landed||!air.environment||air.environment.water||air.environment.obstruction)
   throw Error('The current landing site does not support a safe departure.')
 const rest={...t,air,pose,systems,craft:{...craft,state}}
 launch.unload=true
 const climb=yield* pilot(rest,{kind:'pilot',dt:.4,axes:zero,throttle:0,assist:true,samples:true,instruments:{vertical:1}},undefined,false,launch)
 if(launch.struck)return climb
 const up=climb.air
 if(!up||up.landed||up.failed||up.crashed||climb.hardware?.failed||up.vertical_m_s<=0||
    climb.craft.state.fuel_kg<=0||climb.craft.altitude_m<=craft.altitude_m)
   throw Error('Insufficient lift or clearance for departure.')
 return climb
}
/** A parked hull transmits the reaction through the ground. The flight
 * recorder keeps its landing reading, but the damage and a new split
 * of the on-board stores belong to the next takeoff. */
function parkedStrike(t:Tick,state:State,pose:Pose,hits:Hit[]):Tick{
 const {setup,air,hardware:before}=t
 const hardware=condition(setup,before,state,state,pose,air,air,0,hits)
 if(!hardware.parts||(hardware.shed??0)<=(before?.shed??0))return {...t,hardware}
 const idle={main:kestrel.main.map(()=>0),lift:kestrel.lift.map(()=>0)}
 const split=setup.vehicle==='kestrel'?separation(kestrel,before?.parts,hardware.parts,state.fuel_kg,idle,[0,0]):
   {outlets:[],retained:state.fuel_kg}
 const mass=massWithoutFuel(setup,before,air)+state.fuel_kg
 const {debris}=detached(setup,partsText(setup.hull),state,state,pose,pose,mass,hardware.parts,t.debris,
   {prior:before?.parts,hits,outlets:split.outlets})
 const recorded={...t.craft.state,fuel_kg:split.retained}
 const next=solve(setup,recorded,0,0,'prograde',0,massWithoutFuel(setup,hardware,air))
 return {...t,hardware,debris,craft:{...t.craft,state:recorded,delta_v_m_s:next.delta_v_m_s},
   air:air&&{...air,state:recorded}}
}

// An avionics command is not a simulation step. In particular it cannot
// spend fuel or advance the undercarriage on a paused or restored save.
function configure(t:Tick,command:Extract<Request,{kind:'systems'}>):Tick{
 let setup=t.setup,systems=t.systems
 if(command.stand!==undefined){
   if(!worldFor(setup)?.port||!t.air?.environment||t.air.landed||t.air.crashed||t.hardware?.failed)throw Error('Outside arrival service')
   const {stand:_,...base}=setup
   setup=command.stand===null?base:{...base,stand:command.stand}
   if(command.stand!==null)checkArrival(setup)
 }
 if(command.settings!==undefined){
   const s=command.settings
   if(!setup.vehicle||!systems||!validSwitches(s)||!equipment(setup.vehicle).gear&&s.down)throw Error('Invalid flight systems')
   const clearance=t.craft.altitude_m-(t.air?.ground_m??0)-(t.air?.support_m??0)
   const down=systems.gear===1&&clearance<1.25?true:s.down
   const active=t.craft.altitude_m<=boundary&&flightActive(s.mode,setup.vehicle,t.craft.altitude_m,t.air?.airspeed_m_s??Infinity,systems.active)
   systems={...systems,active,switches:{...s,down},limited:active&&systems.limited,
     drift:s.brake&&s.rcs?systems.drift:zero}
   if(!active||!s.hold)systems={...systems,lift:0,datum:null,vertical:0,airLift:0,limited:false}
   // A switch can change twice without a physics step, e.g. while paused.
   // Closing the common RCS feed ends both kinds of pulses immediately.
   // Re-arming alone must never replay the old attitude or trim command.
   if(!s.rcs||t.systems?.switches.rcs===false){
     const actuators=t.actuators,outlets=actuators?.outlets
     t={...t,pose:{...t.pose,jets:zero}}
     if(actuators)t.actuators={...actuators,trim:zero,outlets:outlets&&{
       ...outlets,jets:outlets.jets.map(()=>0),trim:outlets.trim?.map(()=>0)}}
   }
 }
 return {...t,setup,...systems?{systems}:{}}
}

let paved=''
/** The road plan of a port, once when its world is new here. */
function newRoads(setup:Setup){
 const at=worldFor(setup),world=roadSite(at),key=world?JSON.stringify(world):''
 // A terminal can be seen from the next chart, but its landing services
 // become available only on arrival at the port itself.
 const visit=at?.town?'near'+key:key
 if(visit===paved)return
 paved=visit
 return world?{world,numbers:planned_roads(key),terrain:terrain_plan(key),site:site_plan(key),
   upperDeck:at?.port?upperDeck(setup):undefined}:undefined
}
async function apply(q:Exclude<Request,{kind:'trees'}>):Promise<Reply> {
 const flight=q.kind==='restore'?q.save:q.kind==='reset'||q.kind==='setup'?q.setup:q.kind==='plan'&&q.snapshot?q.snapshot.setup:now?.setup
 goTo(flight)
 boundary=bodyOf(flight)===ringed?-1:120000
 if(q.kind==='plan'&&q.snapshot){
   // Only the separate trial worker should lay forecasts in WASM. A
   // preview on the live worker must not replace an inbound pilot survey.
   if(!now&&!aboveSite(q.snapshot.setup,q.snapshot.air)&&(q.spec.scope==='local'||q.spec.path)){
     const packet=await incoming.trial(q.snapshot)
     if(packet)install(packet)
   }
   return predict(q.snapshot,q.spec,q.revision)
 }
 if(q.kind==='setup'){
   const {craft,range}=await make(q.setup)
   return {kind:'forecast',craft,range}
 }
 if(q.kind==='reset')now=await make(q.setup)
 else if(q.kind==='restore'){
   const {station,complete,air,mission}=q.save
   const wear=upgradeHardware(q.save.hardware)
   const setup=checkpointSetup(q.save)
   if(setup.globe&&!setup.place&&air&&mag(q.save.craft.position_m)-RADIUS<=boundary){
     // The first sensor reading of an unseated checkpoint makes exactly
     // this query. Preserve its recorded setup until the pilot moves.
     const survey=incoming.take(reseat(setup,q.save.craft,0))
     if(survey)install(await survey)
   }
   if(setup.stand&&!aboveSite(setup,air)&&worldFor(setup)?.port)checkArrival(setup)
   const pose=q.save.pose??worldPose(setup,q.save.craft,MISSIONS[mission].aim==='radial-out',mission==='entry'||!!worldFor(setup))
   const craft=settle(setup,q.save.craft,pose,air,q.save.vehicle&&q.save.systems?support(q.save.vehicle,pose,q.save.systems):undefined)
   // Earlier saves grouped the three engines in one bay. Use the current
   // structure's mass fractions for the very first observation as well.
   const initialWear=wear===q.save.hardware?wear:condition(setup,wear,craft,craft,pose,air,air)
   const restored=solve(setup,craft,0,0,'prograde',192,massWithoutFuel(setup,initialWear,air))
   // A checkpoint can include a stale reading from before a skip to space.
   // Re-evaluate the sensors without advancing either clock or debiting fuel.
   const reading=!air?undefined:restored.altitude_m<=boundary?
     atmosphere(setup,craft,body(pose).nose,0,0,air,undefined,q.save.vehicle&&q.save.systems?support(q.save.vehicle,pose,q.save.systems):undefined,
       initialWear,{structures:!air.landed&&setup.vehicle==='kestrel'&&worldFor(setup)?.port}):vacuumReading(air,restored,pose)
   if(reading)restored.impact=reading.crashed
   if(reading?.dynamic_pressure_pa&&air?.airframe?.flaps_rad.length===4)reading.airframe=air.airframe
   const parts=condition(setup,initialWear,craft,craft,pose,reading,reading)
   now=assemble(setup,restored,solve(setup,station),complete,pose,reading,parts,q.save.skin)
   if(q.save.systems)now.systems=q.save.systems
   if(q.save.felled)now.felled=q.save.felled
   if(q.save.loosened)now.loosened=q.save.loosened
   if(q.save.debris)now.debris=q.save.debris
   if(q.save.after)now.after=q.save.after
 }else{
   if(!now)throw Error('Start a flight first')
   if(q.kind==='settle'){
     const prior=now.hardware
     now=advanceLoose(now,q.dt,partsText(now.setup.hull),parkedStrike)
     return {kind:'tick',tick:now,settling:prior===now.hardware}
   }
   if(q.kind==='plan')return predict(now,q.spec,q.revision)
   if(q.kind==='systems')now=configure(now,q)
   else if(q.kind==='pilot'||q.kind==='depart'){
     const live=q.kind==='depart'&&q.settings!==undefined?configure(now,{kind:'systems',settings:q.settings}):now
     const flight=q.kind==='depart'?depart(live,q.roll):pilot(live,q)
     let step=flight.next()
     while(!step.done){await step.value;step=flight.next()}
     now=step.value
   }
   else if(now.systems&&q.kind==='step')throw Error('Use pilot commands for a fitted craft')
   else{
     // Legacy reference-frame commands drive the independent comparison suite.
     const {setup,craft,station,complete,pose}=now
     const next=solve(setup,craft.state,q.dt,q.throttle,q.aim,q.kind==='preview'?240:q.samples?160:0,massWithoutFuel(setup,now.hardware,now.air))
     const dt=Math.min(q.dt,Math.max(0,next.state.time_s-craft.state.time_s))
     const port=solve(setup,station.state,dt,0,'prograde',0)
     port.state.time_s=next.state.time_s
     const future=assemble(setup,next,port,complete,pose,undefined,undefined,now.skin)
     if(q.kind==='preview')return {kind:'forecast',craft:next,range:future.range}
     now=future
   }
 }
 const reply:Reply={kind:'tick',tick:now}
 if(q.kind==='depart')reply.departure=true
 if(!aboveSite(now.setup,now.air)){
   now.haven=havenOf(now,q.kind==='reset'||q.kind==='restore')
   reply.roads=newRoads(now.setup)
 }
 return reply
}
// Queue reset, restore and flight operations in request order. The initial
// survey and both packaged assets are independent of WASM startup.
async function roadsFor(q:Exclude<Request,{kind:'trees'}>){
 const setup=q.kind==='reset'?q.setup:q.kind==='restore'?q.save:undefined
 if(!setup)return ready
 if(q.kind==='reset'&&setup.start!==undefined&&(!validStart(setup)||setup.stand!==undefined&&!selectedStand(setup)))return ready
 incoming.reset()
 if(aboveSite(setup,q.kind==='restore'?q.save.air:undefined)){
   looked=paved=''
   return ready
 }
 const world=roadSite(worldFor(setup)),key=world?JSON.stringify(world):''
 if(!world||key===looked&&(paved===key||paved==='near'+key)){looked=key;return ready}
 const [packet]=await Promise.all([incoming.take(setup),ready])
 const roads=packet?.roads??await takeRoads(world)
 install({key,city:packet?.city,roads})
 looked=key
}
self.onmessage=({data:q}:MessageEvent<Request|{kind:'cancel-load'}>)=>{
 if(q.kind==='trees'){trees=q;regrown=true;return}
 // A landing notification can ask for a systems refresh while paused.
 // Flight input or a newer launch takes priority over any speculative work.
 if(q.kind!=='systems'){idleRocks=undefined;flightRevision++}
 if(q.kind==='cancel-load'){incoming.reset();return}
 const selected=flightRevision
 pending=pending.then(async()=>{
   if(q.kind==='restore'&&!validSave(q.save))throw Error('Invalid flight checkpoint')
   const request=q.kind==='restore'?{...q,save:resumeChart(q.save)}:q
   await roadsFor(request)
   const reply=await apply(request)
   if(reply.kind==='tick'&&reply.roads)void storeRoads(reply.roads.world,reply.roads.numbers)
   self.postMessage(reply)
   if(reply.kind==='tick'){
     const {setup,air,craft}=reply.tick
     if(!aboveSite(setup,air)){
       const warm=q.kind==='reset'||q.kind==='restore'?launchRocks:
         q.kind==='pilot'&&q.dt>0&&!reply.tick.hardware?.failed&&!air?.failed?approachRocks:undefined
       if(selected===flightRevision&&warm&&air&&!air.crashed&&!air.landed&&air.ground_m!==undefined){
         const over=craft.altitude_m-air.ground_m
         // Even selection waits for a spare turn after terrain preparation.
         idleRocks=world=>{
           const next=warm(world,craft.state,over,reachOf(airframeOf(setup.hull)))
           idleRocks=next
           return next?.()??false
         }
       }
       watchAhead()
     }
     // A port can arrive on the first tick with air. Fetch and verify
     // only the forecast package before then, without touching WASM.
     void incoming.watch(reply.tick)
   }
 }).catch(e=>{self.postMessage({kind:'error',message:String(e)} satisfies Reply)})
 return pending
}
