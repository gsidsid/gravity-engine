// Hosted camera helper for the public passage of an existing garage.
// Accepts one city plan as an argument and writes its own view set.
import {readFileSync,writeFileSync} from 'node:fs'
import {library} from '../terrace/load.mjs'
const {address,building}=await library('../urban/chart.ts')
const {garagePlot}=await library('garages/plan.ts')
const raw=JSON.parse(readFileSync(process.argv[2],'utf8'))
const city=raw.capital??raw.site?.capital??raw
const [prefix,eye,at]=[
 ['range',[-4631.356,361.716,-382.1578],[-4642.976580094275,362.776,-365.4868036808672]],
 ['copper',[7039.5293,409.716,650.1208],[7026.749557267337,410.776,665.920742268469]],
 ['frost',[-3955.7316,337.716,1278.9108],[-3974.7208593876835,338.776,1286.1473757031401]]
][city.gate[6]]
const hits=[]
for(const [j,w] of city.wards.entries()){
 const plan=garagePlot(city,w)
 if(!plan)continue
 const [X,Z,,v,H,,c,s]=building(w,address(city,plan.i))
 const world=([x,y,d])=>[X+x*c+(v-d)*s,H+y,Z+(v-d)*c-x*s].map(x=>+x.toFixed(5))
 const expected=world([4.186,1.716,-plan.edge-.837])
 const miss=Math.hypot(...expected.map((x,i)=>x-eye[i]))
 const facing=(eye[0]-at[0])*s+(eye[2]-at[2])*c
 if(miss<40&&facing>9)hits.push({j,i:plan.i,variant:plan.variant,family:plan.family,world,miss})
}
const q=hits.sort((a,b)=>a.miss-b.miss)[0]
if(!q)throw Error('No garage visible at '+prefix+' terrace')
const {world,...metadata}=q
const poses=[
 ['entry',[.824,1.689,.39],[-3.468,1.66,6.071],.723],
 ['station',[-.884,1.58,13.2],[-3.391,1.232,q.family===101?12.563:13.759],1.048],
 ['relay',[.02,1.627,12.4],[3.3,2,16.066],.843],
 ['circuit',[1.913,1.67,6.63],[-.984,2.119,19.401],.868],
 ['head',[1.244,1.632,-2.112],[-2.078,3.437,4.583],.697],
].map(([key,o,p,fov])=>({name:prefix+'-passage-'+key,from:world(o),at:world(p),metric:true,fov,wait:156}))
console.log('terrace garage',prefix,metadata,poses)
writeFileSync('passageLens.json',JSON.stringify(poses))
