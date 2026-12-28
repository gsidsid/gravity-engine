import {readFileSync,writeFileSync} from 'node:fs'
import {library,root} from '../terrace/load.mjs'
const {initSync,site_plan}=await import(new URL('../pkg/gravity.js',root))
const {worldFor,siteFor}=await library('../simulation/worlds.ts')
initSync({module:readFileSync(new URL('../pkg/gravity_bg.wasm',root))})
const mission=process.env.MISSION
for(const [name,choice] of [['live',{mission,...siteFor(mission)}],['alternate',{mission}]]){
 const p=JSON.parse(site_plan(JSON.stringify(worldFor(choice))))
 const {gate,wards}=p.capital
 const old=JSON.parse(readFileSync('seatplan/'+name+'.json')).capital
 if(JSON.stringify(gate)!==JSON.stringify(old.gate)||wards.length!==old.wards.length)throw Error('different charts: '+JSON.stringify([gate,old.gate,wards.length,old.wards.length]))
 const halls=p.halls
 if(!halls?.length)throw Error('missing halls '+Object.keys(p))
 console.log(name,mission,halls.length,gate,halls[0])
 writeFileSync('hall-'+name+'.json',JSON.stringify({halls,capital:{gate}}))
}
