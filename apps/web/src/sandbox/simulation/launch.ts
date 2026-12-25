import {MISSIONS,preset,type Mission,type Setup} from './schema.ts'
import {worldFor,validWorld} from './worlds.ts'

export function launchParameters(query:string){
 const url=new URLSearchParams(query)
 const id=url.get('flight')
 const setup=preset(id&&Object.hasOwn(MISSIONS,id)?id as Mission:'station')
 const value=url.get('seed')
 if(value&&/^\d{1,10}$/.test(value)&&validWorld({...setup,seed:Number(value)}))setup.seed=Number(value)
 const camera=url.get('camera')
 const band=camera==='cockpit'||camera==='maneuver'||camera==='orbit'?camera:'ship'
 return {setup,band} as const
}

export function nextSetup(previous:Setup,mission:Mission,seed?:number):Setup{
 const setup=preset(mission)
 if(previous.hull)setup.hull=previous.hull
 if(seed!==undefined&&validWorld({mission,seed}))setup.seed=seed
 return setup
}

export function onApproach(setup:Setup){
 return setup.mission==='landing'||!!worldFor(setup)
}

export function flightAddress(address:string,setup:Setup){
 const url=new URL(address)
 url.searchParams.set('flight',setup.mission)
 // A scenario switch always starts in chase view.
 url.searchParams.delete('camera')
 url.searchParams.delete('follow')
 if(setup.seed===undefined)url.searchParams.delete('seed')
 else url.searchParams.set('seed',String(setup.seed))
 return url
}

