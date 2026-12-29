// Hosted, Node 24. Read real placements after plaza and garage leasing.
// node tools/capital/dispatch/billLens.mjs seatplan/live.json
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {library} from '../terrace/load.mjs'
const {streetPlan}=await library('projectors/plan.ts')
const {address,building}=await library('../urban/chart.ts')
const {garagePlot}=await library('garages/plan.ts')
const source=JSON.parse(readFileSync(process.argv[2]??'seatplan/live.json','utf8'))
const raw=source.capital??source.site?.capital??source
const city=streetPlan(raw)
const town=city.gate[6],prefix=['range','copper','frost'][town]
const [index,hero]=[[202,2447],[425,4922],[298,3306]][town]
const ward=city.wards[index],set=[]
const local=(p,w)=>[(p[0]-w[0])*w[5]-(p[2]-w[1])*w[6],p[1]-w[4],(p[0]-w[0])*w[6]+(p[2]-w[1])*w[5]]
const records=[]
for(let i=ward[8];i<ward[8]+ward[9];i++){
  const a=address(city,i)
  if(!a[4])continue
  const [x,z,u,v,y,,c,s]=building(ward,a),[,,w,d,,f,k,t]=a
  const place=([l,h,r])=>[x+c*l+s*r,y+h,z+c*r-s*l]
  const lens=([l,h,r])=>[(l-x)*c-(r-z)*s,h-y,(r-z)*c+(l-x)*s]
  records.push({i,place,lens,f,k,t,w,d,at:a.slice(0,2)})
}
const focus=records.find(a=>a.i===hero)
assert(focus&&focus.f===94,'F94 theatre plot not found')
assert(garagePlot(raw,ward)?.i!==hero)
const {place}=focus
console.log('lease',prefix,index,hero,build(focus))
const poses=[
  ['avenue-cinema',[-15.1060818,1.65,25.715],[5.35698,4.17,25.40083],1.018],
  ['bill-stage',[-6.768,9.861,23.418],[5.76,13.28,19.83],.753],
  ['bill-audience',[-9.631,1.66,43.156],[5.76,13.281,19.834],.463],
  ['bill-return',[11.047,12.217,23.876],[5.724,13.366,19.472],1.259],
]
for(const [name,eye,target,fov] of poses){
  set.push({name:prefix+'-'+name,from:place(eye),at:place(target),fov,metric:true,wait:166})
}
const {from,at}=set[0]
function build(q){
  const {i,at,f,k,t,w,d}=q
  return {i,at,f,k,t,w,d}
}
for(const q of records){
  const [x,y,z]=q.lens(from)
  if(z<q.d||z>q.d+40||Math.abs(x)>q.w+136)continue
  const pose=q.lens(at)
  const e=(q.d-z)/(pose[2]-z)
  console.log('candidate',JSON.stringify({...build(q),eye:[x,y,z],aim:pose,centreHit:e>0?x+e*(pose[0]-x):null}))
}
console.log(JSON.stringify(set))
writeFileSync('billLens-'+prefix+'.json',JSON.stringify(set,null,2))
