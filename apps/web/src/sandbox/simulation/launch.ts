import {MISSIONS,preset,type Mission,type Save,type Setup} from './schema.ts'
import {standApproach,selectedStand,type LandingSetup} from '../berths/operations.ts'
import {approachFor,siteFor,worldFor,validWorld,type Place} from './worlds.ts'

// Match the streaming grid at first contact. Starting at the chart
// origin can cause an immediate second survey while the first still loads.
export function launchContact(setup:LandingSetup):[number,number]|undefined{
 const start=standApproach(setup)??approachFor(setup.mission,setup.height)
 if(start.height>7500)return
 return [start.east,start.south]
}

export function initialSurvey(setup: LandingSetup): [number,number] {
 // The port plan, rail and physical contact share the surveyed origin.
 // Prefetch landing tiles around the stand without moving the town itself.
 const world=worldFor(setup)
 if(world?.port||world?.town||world?.theme==='ocean')return [0,0]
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
 const camera=url.get('camera')
 const band=camera==='cockpit'||camera==='maneuver'||camera==='orbit'?camera:'ship'
 return {setup,band} as const
}

// Restoring a chart away from a port retains the assignment for a later
// return. Keep the page URL, terrain prefetch and worker on the same chart.
export function checkpointSetup(saved:Save):Setup{
 const {pod,fuel,mission,vehicle,stand,hull,seed,place,globe,height,shield}=saved
 const setup:Setup={pod,fuel,mission}
 if(vehicle)setup.vehicle=vehicle
 if(stand!==undefined)setup.stand=stand
 if(hull)setup.hull=hull
 if(seed!==undefined)setup.seed=seed
 if(place)setup.place=place
 if(globe)setup.globe=globe
 if(typeof height==='number'&&height>=0&&height<=20000)setup.height=height
 if(shield!==undefined)setup.shield=shield
 return setup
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
 url.searchParams.set('flight',setup.mission)
 // A scenario switch always starts in chase view.
 url.searchParams.delete('camera')
 url.searchParams.delete('follow')
 const stand=selectedStand(setup)
 if(stand)url.searchParams.set('stand',stand.id)
 else url.searchParams.delete('stand')
 if(setup.seed===undefined)url.searchParams.delete('seed')
 else url.searchParams.set('seed',String(setup.seed))
 if(siteFor(setup.mission))url.searchParams.set('globe',setup.globe?'1':'0')
 else url.searchParams.delete('globe')
 if(setup.place)url.searchParams.set('at',[...setup.place.map(v=>v/1e6),...setup.height===undefined?[]:[setup.height]].join(','))
 else url.searchParams.delete('at')
 if(setup.day)url.searchParams.set('day',String(setup.day))
 else url.searchParams.delete('day')
 return url
}

