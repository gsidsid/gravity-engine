import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {initSync,site_plan} from '../../apps/web/src/pkg/gravity.js'
import {worldFor,siteFor} from '../../apps/web/src/sandbox/simulation/worlds.ts'
initSync({module:readFileSync(new URL('../../apps/web/src/pkg/gravity_bg.wasm',import.meta.url))})
mkdirSync('tools/capital/plans',{recursive:true})
for(const mission of process.argv.slice(2)){
 const world=worldFor({mission,...siteFor(mission)})
 const data=site_plan(JSON.stringify(world))
 const site=JSON.parse(data)
 const city=site.capital
 if(!city?.gate||!city.wards?.length)throw Error('Missing capital for '+mission+' '+Object.keys(site))
 console.log(mission,'wards',city.wards.length,'motorways',city.motorways?.length,'houses',city.houses.length)
 const {gate,wards,motorways}=city
 const roads=motorways.filter(a=>a[0][4]===2&&a[0][3]&&a[0][1]-wards[a[0][3]-1][4]>54)
 const pick=roads.sort((a,b)=>Math.hypot(a[0][0],a[0][2])-Math.hypot(b[0][0],b[0][2]))[0]
 const compact={gate,wards:[],motorways:[]}
 if(pick){
   compact.motorways=[[...pick]]
   compact.motorways[0][0]=[...pick[0]]
   compact.wards.push(wards[pick[0][3]-1])
   compact.motorways[0][0][3]=1
 }
 writeFileSync('tools/capital/plans/atlas11-'+mission+'.json',JSON.stringify({world,site:{capital:compact}}))
 if(process.env.FULL_CHARTS)writeFileSync('tools/capital/plans/full-'+mission+'.json',data)
}
