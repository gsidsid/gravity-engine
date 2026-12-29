// Runner only. Use with seatplan/live.json and a dealer overlay. Field
// coordinates use capital axes, as do salesPlan inspection records.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {library} from '../terrace/load.mjs'
const {streetPlan}=await library('projectors/plan.ts')
const {salesPlan}=await library('garages/plan.ts')
const {salesLayout}=await library('garages/salesPlan.ts')
for(const file of process.argv.slice(2)){
  const load=JSON.parse(readFileSync(file,'utf8'))
  const city=streetPlan(load.capital??load.site.capital)
  const title=['range','copper','frost'][city.gate[6]]
  const sites=salesPlan(city)
  const views=[],labels=new Set()
  for(const site of sites.values()){
    if(site.variant!==3||labels.has(site.owner))continue
    labels.add(site.owner)
    const plan=salesLayout(site.family,3)
    const id=plan.cars.findIndex(q=>q.id>=13&&q.id<=15)
    assert.ok(id>=0&&site.inspection.length===plan.cars.length)
    const {point,path}=site.inspection[id],position=path.at(-1)
    const [s,,c]=site.front
    const name=title+'-'+plan.cars[id].model.toLowerCase()
    const local=(u,h,v)=>[point[0]+u*c+v*s,position[1]+h,point[2]+v*c-u*s].map(v=>+v.toFixed(5))
    const add=(key,eye,aim,fov)=>views.push({name:name+'-'+key,metric:true,from:eye,at:aim,fov,wait:165})
    // The front target sees the face at seated eye height. The second
    // angle backs into the aisle to show both product and sample stand.
    add('seated',local(.057,1.213,.695),point,.696)
    add('stand',local(-.356,1.557,1.187),local(-.277,1.19,-.201),1.066)
  }
  assert.equal(views.length,6)
  writeFileSync('aisle-'+title+'.json',JSON.stringify(views))
}
