import {MISSIONS,preset,type Mission,type Setup} from './schema.ts'
import {standApproach,selectedStand,type LandingSetup} from '../berths/operations.ts'
import {surveyAhead} from './survey.ts'
import {approachFor,globeSeed,worldFor,validWorld,type Place} from './worlds.ts'

/** Start the land builders at the flight's approach, including training stands. */
export function initialSurvey(setup:LandingSetup){
 const {east,south,velocity}=standApproach(setup)??approachFor(setup.mission,setup.height)
 return surveyAhead([0,0],east,south,velocity)
}

export function launchParameters(query:string,vehicle?:Setup['vehicle']){
 const url=new URLSearchParams(query)
 const id=url.get('flight')
 const setup:LandingSetup=preset(id&&Object.hasOwn(MISSIONS,id)?id as Mission:'station')
 if(vehicle)setup.vehicle=vehicle
 const value=url.get('seed')
 if(value&&/^\d{1,10}$/.test(value)&&validWorld({...setup,seed:Number(value)}))setup.seed=Number(value)
 // `globe=1` lands on the one planet with every climate.
 if(url.get('globe')==='1'&&validWorld({...setup,globe:true})){
  setup.globe=true
  if(!url.has('seed'))setup.seed=globeSeed
 }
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
 const stand=url.get('stand')
 if(stand&&selectedStand({...setup,stand}))setup.stand=stand
 const camera=url.get('camera')
 const band=camera==='cockpit'||camera==='maneuver'||camera==='orbit'?camera:'ship'
 return {setup,band} as const
}

export function nextSetup(previous:Setup,mission:Mission,seed?:number):Setup{
 const setup=preset(mission)
 if(previous.vehicle)setup.vehicle=previous.vehicle
 if(previous.hull)setup.hull=previous.hull
 if(seed!==undefined&&validWorld({mission,seed}))setup.seed=seed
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
 if(setup.globe)url.searchParams.set('globe','1')
 else url.searchParams.delete('globe')
 if(setup.place)url.searchParams.set('at',[...setup.place.map(v=>v/1e6),...setup.height===undefined?[]:[setup.height]].join(','))
 else url.searchParams.delete('at')
 return url
}

