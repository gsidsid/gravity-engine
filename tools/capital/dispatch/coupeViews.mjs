// Node 24 / day runner only. Use live.json. Coordinates are the actual
// floor registration on the surveyed near-port SEN stand. No view sets
// the clock, car state, stock, light level or assigned showroom address.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {library} from '../terrace/load.mjs'
const {streetPlan}=await library('projectors/plan.ts')
const {salesPlan}=await library('garages/plan.ts')
const {salesLayout}=await library('garages/salesPlan.ts')
const {forecourt}=await library('garages/parking.ts')
const {address,building}=await library('../urban/chart.ts')
for(const file of process.argv.slice(2)){
  const load=JSON.parse(readFileSync(file,'utf8'))
  const city=streetPlan(load.capital??load.site?.capital??load)
  const title=['range','copper','frost'][city.gate[6]]
  const all=[...salesPlan(city).values()].filter(q=>q.owner==='SEN')
  const shows=all.filter(site=>site.variant===3)
  assert(shows.length>0&&all.length>shows.length,'missing SEN stock or launch address')
  const [site]=shows,plan=salesLayout(site.family,3)
  const id=plan.cars.findIndex(q=>q.id===17)
  assert.equal(id,0)
  const [x,y,z]=site.displays[id]
  const [a,,b]=site.front
  const car=plan.cars[id]
  const c=b*car.c-a*car.s,s=b*car.s+a*car.c
  const w=city.wards[site.ward]
  const [ox,oz,,,oy,,l,r]=building(w,address(city,site.i))
  const stakes=new Float32Array((site.i+1)*16)
  stakes.set([l,0,-r,0,0,1,0,0,r,0,l,0,ox,oy,oz,1],site.i*16)
  const cars=forecourt(city)
  cars.begin();cars.offer(stakes,site.i,site.family,3)
  const visible=cars.visible({x,y:y+1.51,z})
  const model=visible.find(p=>p.id===17&&p.showroom)
  assert(model&&Math.hypot(model.x-x,model.y-y,model.z-z)<.006&&Math.abs(model.c-c)+Math.abs(model.s-s)<1e-5)
  assert.deepEqual(visible.filter(p=>p.showroom).map(p=>p.id).sort((x,y)=>x-y),[8,14,17])
  const views=[]
  const place=([u,h,v])=>[x+u*c+v*s,y+h,z+v*c-u*s].map(q=>+q.toFixed(6))
  const shot=(key,from,at,fov)=>views.push({name:title+'-sumi-'+key,metric:true,from,at,fov,wait:165})
  const add=(key,eye,aim,fov)=>shot(key,place(eye),place(aim),fov)
  add('stand',[2.346,1.277,4.049],[0,.613,.163],.831)
  add('liftback',[-2.792,1.834,-4.26],[0,.738,-.152],.792)
  add('side',[-3.918,.831,-.178],[0,.653,0],.902)
  add('lamp',[-.679,.728,3.438],[-.344,.544,2.118],.537)
  add('contact',[2.081,.213,1.152],[.751,.332,1.435],.728)
  add('glass',[-2.073,1.163,.711],[-.491,1.003,.179],.716)
  const {point}=site.inspection[id],from=[point[0]-.694*b+1.297*a,point[1]+.476,point[2]+.694*a+1.297*b]
  const target=[point[0]+.4*(x-point[0]),point[1]-.103,point[2]+.4*(z-point[2])]
  shot('reader',from,target,1.06)
  writeFileSync('coupe-'+title+'.json',JSON.stringify(views))
  console.log(title,'dealer',site.i,'addresses',shows.length,'of',all.length,views.map(q=>q.name))
}
