// Hosted, Node 24. Read real placements after plaza and garage leasing.
// node tools/capital/dispatch/strainerLens.mjs seatplan/live.json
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
assert.equal(prefix,'range')
const index=202,hero=2435
const ward=city.wards[index],set=[]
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
assert(focus&&focus.f===72,'Arena plot missing')
assert(garagePlot(raw,ward)?.i!==hero)
const {place}=focus
const poses=[
  ['avenue-cinema',[21.1060818,1.65,52.285],[.64302,4.17,52.59917],1.018],
  ['arena-stage',[6.061,3.158,53.132],[-1.083,13.713,28.407],.828],
  ['arena-filter',[-1.429,13.92,37.314],[-7.361,15.168,28.971],.956],
  ['arena-fascia',[12.391,1.67,35.321],[-4.36,8.709,28.526],.748],
  ['arena-slip',[-13.816,5.53,31.292],[-5.892,9.354,27.47],.814],
]
for(const [name,eye,target,fov] of poses)
  set.push({name:prefix+'-'+name,from:place(eye),at:place(target),fov,metric:true,wait:166})
console.log(JSON.stringify(set))
writeFileSync('strainerLens-'+prefix+'.json',JSON.stringify(set,null,2))
