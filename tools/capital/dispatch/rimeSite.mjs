// Hosted. MISSION=snowport node tools/capital/dispatch/rimeSite.mjs seatplan/live.json
// Original #301 itinerary, chart metres at the eye. Keep the measured
// projection and row numbers explicit so a re-generated city can't pass
// for the photographed hinge between the arcade and the snow field.
import {readFileSync,writeFileSync} from 'node:fs'
import {library} from '../terrace/load.mjs'
import assert from 'node:assert/strict'
const {address,building}=await library('../urban/chart.ts')
const {accessLots}=await library('access/routes.ts')
const {sweptWalks,curbWalk,walkWidth}=await library('access/frostWalks.ts')
const {registerWinterSeats,winterLots}=await library('access/frostSites.ts')
const {streetPlan}=await library('projectors/plan.ts')
const {setback}=await library('../urban/pavement/survey.ts')
const {furnish,inventory}=await library('../urban/fittings.ts')
const {sills}=await library('../urban/terraces.ts')
export const from=[-1590.251147951095,481.65,-3794.691966515155]
export const at=[-1600.8983889693213,484.17,-3812.169719795234]
export const lens={width:1360,height:765,fov:1.018}
export function local(w,[x,y,z]){
  const [u,v,,,h,,c,s]=w
  return [(x-u)*c-(z-v)*s,y-h,(z-v)*c+(x-u)*s]
}
const un=p=>{const n=Math.hypot(...p);return p.map(x=>x/n)}
const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u]
const front=un(at.map((x,i)=>x-from[i])),right=un(cross(front,[0,1,0])),up=un(cross(right,front))
export function unproject(w,x,y){
  const sx=(x-lens.width*.5)*2*Math.tan(lens.fov*.5)/lens.height
  const sy=(lens.height*.5-y)*2*Math.tan(lens.fov*.5)/lens.height
  const g=front.map((f,i)=>f+sx*right[i]+sy*up[i])
  const k=(w[4]-from[1])/g[1]
  return k<0?null:local(w,from.map((p,i)=>p+g[i]*k))
}
export function site(file){
  const raw=JSON.parse(readFileSync(file,'utf8')),city=raw.capital??raw.site?.capital
  assert.equal(city.gate[6],2)
  const id=city.wards.findIndex(w=>{
    const [x,y,z]=local(w,from)
    return Math.abs(y-1.65)<.003&&Math.abs(x)<w[2]&&Math.abs(z)<w[3]
  })
  assert.ok(id>=0,'No live #301 address. Use matching site_plan.')
  const w=city.wards[id],street=streetPlan(city),kit=inventory('ice')
  const seats=furnish(w,street,kit),fixtures={}
  registerWinterSeats(fixtures,i=>{assert.equal(i,id);return seats})
  const lots=accessLots(city,w),plots=winterLots(fixtures,city,id,lots)
  const {street:line,cross:flank}=setback(lots)
  const origin=local(w,from),[X,,Z]=origin,dx=Math.sign(X),dz=Math.sign(Z)
  const bands=sweptWalks(plots,dx,dz,w[2],w[3],line,flank)
  const areas=[]
  for(let i=w[8];i<w[8]+w[9];i++){
    const a=address(city,i),[, , , , ,f]=a
    if(f<90||f>101)continue
    const b=building(w,a)
    const [x,y,z]=local(b,from),d=Math.hypot(Math.max(0,Math.abs(x)-b[2]),Math.max(0,Math.abs(z)-b[3]),Math.max(0,y-b[5],-y))
    if(d>=110)continue
    areas.push({local:a,body:b,i,d})
  }
  const mask=sills(city)[id]
  return {city,w,id,origin,dx,dz,line,flank,lots,plots,areas,bands,mask,seats}
}

if(process.argv[1].endsWith('/rimeSite.mjs')){
  const {w,id,origin,dx,dz,line,flank,lots,areas,bands,mask,seats}=site(process.argv[2])
  const show=a=>a.map(x=>+x.toFixed(4))
  const [X,,Z]=origin
  const curtains=areas.map(({local,i})=>[i,local])
  const near=bands.filter(([l,r,b,f])=>Math.abs(X)>l-45&&Math.abs(X)<r+45&&b<=line+2&&f>=curbWalk)
  const objects=seats.filter(q=>Math.abs(q.x-X)<35&&Math.abs(q.z-Z)<7).map(({x,z,piece})=>[piece.id,...show([x,z])])
  const evidence={id,w,mask,origin,aim:local(w,at),dx,dz,line,flank,curbWalk,walkWidth,curtains,near,objects}
  console.log(JSON.stringify(evidence))
  for(const [y,xs] of [[752,[8,31,338,362,612,746,753]],[561,[441,489,529,578,590,703,710]],[542,[412,518,625,694]]]){
    console.log('row',y,xs.map(x=>[x,...show(unproject(w,x,y))]))
  }
  console.log('nearest gates',JSON.stringify(lots.flatMap(q=>q.paths??[]).filter(q=>q.steps.some(([x,z])=>Math.abs(x-X)<42&&Math.abs(z-Z)<10))))
  writeFileSync('rime-site.json',JSON.stringify(evidence))
}
