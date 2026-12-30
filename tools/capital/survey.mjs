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
 const dir="seatplan-"+mission
 mkdirSync(dir,{recursive:true})
 writeFileSync(dir+"/live.json",data)
 const n=city.houses.length,extra=city.frontage?.length??0
 const counts=Array(64).fill(0),sizes=[],land=[],used=new Uint8Array(n+extra)
 for(let i=0;i<wards.length;i++){
   const [x,z,u,v,,e,,,first,count,type]=wards[i]
   for(let j=first;j<first+count;j++){
     if(j<0||j>=used.length||used[j])throw Error("invalid address "+j)
     used[j]=1
   }
   const k=Math.min(63,Math.floor(Math.hypot(x-gate[0],z-gate[1])/1000))
   counts[k]+=count;sizes[k]=(sizes[k]||0)+1;land[k]=(land[k]||0)+4*u*v
 }
 const tally={mission,keys:Object.keys(site),fields:Object.fromEntries(Object.entries(site).filter(([,v])=>Array.isArray(v)).map(([k,v])=>[k,v.length])),
 gate,wards:wards.length,houses:n,frontage:extra,addresses:n+extra,unused:used.reduce((t,x)=>t+1-x,0),
 districts:city.districts,trunks:city.trunks?.map(x=>x.slice(0,4)),motorways:city.motorways?.length,galleries:city.galleries?.length,
 km:counts.map((q,i)=>[i,q,sizes[i]||0,Math.round((land[i]||0)/1e4)/100]).filter(x=>x[1])}
 console.log("Street census",JSON.stringify({mission,n,extra,total:n+extra,wards:tally.wards,unused:tally.unused}))
 writeFileSync(mission+"-count.json",JSON.stringify(tally))

}
