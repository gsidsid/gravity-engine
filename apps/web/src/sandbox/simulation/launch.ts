import {atPlace,coordinates,island,placeShip} from './destinations.ts'
import {localMinutes,noonLongitude,parseClock,timeText} from './sun.ts'
import {returning} from './stations.ts'
import {startOffset} from './chartTransfer.ts'
import {homeSeed} from './home.ts'
import {MISSIONS,preset,type Mission,type Save,type Setup,type Start} from './schema.ts'
import {standApproach,selectedStand,type LandingSetup} from '../berths/operations.ts'
import {approachFor,siteFor,worldFor,validWorld,type Place} from './worlds.ts'

// Match the streaming grid at first contact. Starting at the chart
// origin can cause an immediate second survey while the first still loads.
export function launchContact(setup:LandingSetup):[number,number]|undefined{
 if(setup.start){
   if(setup.start==='orbit'||(setup.height??0)>7500)return
   const stand=selectedStand(setup)
   return stand?[stand.x,stand.z]:startOffset(setup)
 }
 const start=standApproach(setup)??approachFor(setup.mission,setup.height)
 if(start.height>7500)return
 return [start.east,start.south]
}

export function initialSurvey(setup: LandingSetup): [number,number] {
 // The port plan, rail and physical contact share the surveyed origin.
 // Prefetch landing tiles around the stand without moving the town itself.
 if(setup.startPlace&&worldFor(setup)?.port){
   const [x,z]=startOffset(setup)
   if(Math.hypot(x,z)<returning)return [128*Math.round(x/128),128*Math.round(z/128)]
 }
 const world=worldFor(setup)
 if(setup.start||world?.port||world?.town||world?.theme==='ocean')return [0,0]
 const start=standApproach(setup)??approachFor(setup.mission,setup.height)
 if(Math.hypot(start.east,start.south)<1500)return [0,0]
 const [x,,z]=start.velocity
 const lead=Math.min(8,1300/Math.max(1,Math.hypot(x,z)))
 const place=(n:number,v:number)=>128*Math.round(Math.max(-160,Math.min(160,(n+v*lead)/128)))
 return [place(start.east,x),place(start.south,z)]
}

export function launchParameters(query:string,vehicle?:Setup['vehicle']){
 const url=new URLSearchParams(query)
 const id=url.get('flight')
 const camera=url.get('camera')
 const band=camera==='cockpit'||camera==='maneuver'||camera==='orbit'?camera:'ship' as const
 const wanted=url.get('start')
 const clock=url.get('time'),minutes=clock===null?undefined:parseClock(clock)
 const intensity=url.get('weather')
 const weather=intensity===null?undefined:/^\d{1,3}$/.test(intensity)?Number(intensity):NaN
 if(clock!==null&&minutes===undefined||weather!==undefined&&!(weather>=0&&weather<=100))
   return {setup:preset('station'),band,problem:'Use a local time from 00:00 to 23:59 and weather from 0 to 100.'} as const
 // Old named fixtures can be opened explicitly. The playtest panel always
 // resolves the home chart from its coordinates, including copied addresses.
 if(wanted!==null){
   const parts=url.get('at')?.split(',')??[]
   const place=parts.length===3?coordinates(parts[0],parts[1]):undefined
   const day=url.get('day')??'0',stand=url.get('stand')??undefined
   const heading=url.get('heading')
   // Number.toString emits a negative exponent for tiny positive bearings.
   const bearing=heading===null||/^\d+(?:\.\d+)?$/.test(heading)||
     (/^\d(?:\.\d+)?e-\d+$/.test(heading)&&String(Number(heading))===heading)
   const chosen=bearing&&place&&(!id||atPlace(place).mission===id)&&
     (!url.has('seed')||url.get('seed')===String(homeSeed))&&
     (!url.has('globe')||url.get('globe')==='1')&&/^\d{1,6}$/.test(day)&&
     /^\d+(?:\.\d+)?$/.test(parts[2])&&placeShip({place,minutes,weather,start:wanted as Start,height:Number(parts[2]),stand,day:Number(day),heading:heading===null?undefined:Number(heading)})
   if(!chosen)return {setup:preset('station'),band,problem:'Check the coordinates, starting height and stand in this link.'} as const
   if(vehicle)chosen.vehicle=vehicle
   return {setup:chosen,band} as const
 }
 if(id==='ocean'&&!url.has('seed')&&url.get('globe')!=='0'){
   const coast=placeShip({place:island.place,start:'air',height:133,heading:278,minutes,weather})!
   if(vehicle)coast.vehicle=vehicle
   return {setup:coast,band} as const
 }
 const setup:LandingSetup=preset(id&&Object.hasOwn(MISSIONS,id)?id as Mission:'station')
 if(vehicle)setup.vehicle=vehicle
 const value=url.get('seed'),counted=!!value&&/^\d{1,10}$/.test(value)
 // Wild flights land on the one planet with every climate. `globe=0`, or an old
 // address with a seed, lands on the small world that a flight had before.
 const older=!!siteFor(setup.mission)&&(url.get('globe')==='0'||counted&&url.get('globe')!=='1')
 if(setup.globe&&older){
  delete setup.globe
  delete setup.place
  setup.seed=worldFor({mission:setup.mission})!.seed
 }
 if(counted&&validWorld({...setup,seed:Number(value)}))setup.seed=Number(value)
 // `at=LATITUDE,LONGITUDE` in degrees lands anywhere on the planet. A third
 // number is the height in metres to start from, straight above the site.
 const at=url.get('at')?.split(',').map(Number)
 if(at&&at.length<4&&at.every(Number.isFinite)){
  const place=[at[0],at[1]].map(v=>Math.round(v*1e6)) as Place
  if(validWorld({...setup,place})){
   setup.place=place
   if(at[2]>=0&&at[2]<=20000)setup.height=at[2]
  }
 }
 // `day=78` starts that many turns of the planet after midsummer in the north.
 // A year has 156 of them.
 const day=url.get('day')
 if(day&&/^\d{1,6}$/.test(day)&&Number(day)&&validWorld({...setup,day:Number(day)}))setup.day=Number(day)
 const stand=url.get('stand')
 if(stand&&selectedStand({...setup,stand}))setup.stand=stand
 if(setup.globe){
   if(minutes!==undefined)setup.noon=noonLongitude(setup.place??[0,0],minutes)
   if(weather!==undefined)setup.weather=weather
 }
 return {setup,band} as const
}

// Restoring a chart away from a port retains the assignment for a later
// return. Keep the page URL, terrain prefetch and worker on the same chart.
export function checkpointSetup(saved:Save):Setup{
 const {pod,fuel,mission,vehicle,stand,hull,seed,place,globe,height,shield,day,start,heading}=saved
 const setup:Setup={pod,fuel,mission}
 if(vehicle)setup.vehicle=vehicle
 if(stand!==undefined)setup.stand=stand
 if(hull)setup.hull=hull
 if(seed!==undefined)setup.seed=seed
 if(place)setup.place=place
 if(globe)setup.globe=globe
 if(day!==undefined)setup.day=day
 if(start)setup.start=start
 if(saved.startPlace)setup.startPlace=saved.startPlace
 if(saved.noon!==undefined)setup.noon=saved.noon
 if(saved.weather!==undefined)setup.weather=saved.weather
 if(heading!==undefined)setup.heading=heading
 if(typeof height==='number'&&height>=0&&height<=(start==='orbit'?500000:20000))setup.height=height
 if(shield!==undefined)setup.shield=shield
 return setup
}

/** A restored flight can be many charts away from its assigned berth.
 * Reset there only when the original port actually owns the assignment. */
export function restartSetup(setup:Setup):Setup{
 if(!setup.stand||worldFor(setup)?.port)return setup
 const home={...setup,place:setup.globe?siteFor(setup.mission)?.place:undefined}
 return selectedStand(home)?home:setup
}

export function nextSetup(previous:Setup,mission:Mission,seed?:number):Setup{
 const setup=preset(mission)
 if(previous.vehicle)setup.vehicle=previous.vehicle
 if(previous.hull)setup.hull=previous.hull
 if(previous.day&&setup.globe&&worldFor(setup))setup.day=previous.day
 // On the globe another number means another place, not another planet.
 const site=seed===undefined?undefined:siteFor(mission,seed)
 if(site)Object.assign(setup,site)
 else if(seed!==undefined&&validWorld({mission,seed}))setup.seed=seed
 return setup
}

export function onApproach(setup:Setup){
 return setup.mission==='landing'||!!worldFor(setup)
}

export function flightAddress(address:string,setup:LandingSetup){
 const url=new URL(address)
 const stand=setup.start==='orbit'?undefined:selectedStand(setup)
 const at=stand?setup.place:setup.startPlace??setup.place
 const mission=setup.start&&at?atPlace(at).mission:setup.mission
 url.searchParams.set('flight',mission)
 if(setup.noon!==undefined)url.searchParams.set('time',timeText(localMinutes(at??[0,0],setup.noon)))
 else url.searchParams.delete('time')
 if(setup.weather!==undefined)url.searchParams.set('weather',String(setup.weather))
 else url.searchParams.delete('weather')
 if(setup.start)url.searchParams.delete('watch')
 if(setup.heading!==undefined)url.searchParams.set('heading',String(setup.heading))
 else url.searchParams.delete('heading')
 if(setup.start)url.searchParams.set('start',setup.start)
 else url.searchParams.delete('start')
 // A jump always starts in chase view.
 url.searchParams.delete('camera')
 url.searchParams.delete('follow')
 if(stand)url.searchParams.set('stand',stand.id)
 else url.searchParams.delete('stand')
 if(setup.seed===undefined)url.searchParams.delete('seed')
 else url.searchParams.set('seed',String(setup.seed))
 if(siteFor(mission)||mission==='ocean')url.searchParams.set('globe',setup.globe?'1':'0')
 else url.searchParams.delete('globe')
 if(at)url.searchParams.set('at',[...at.map(v=>v/1e6),...setup.height===undefined?[]:[setup.height]].join(','))
 else url.searchParams.delete('at')
 if(setup.day)url.searchParams.set('day',String(setup.day))
 else url.searchParams.delete('day')
 return url
}

