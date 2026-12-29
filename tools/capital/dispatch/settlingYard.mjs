// Hosted Node. Inventory the exact lamp, gutter, stand and pier shoes in
// the cinema views, using each city planner and furnishing masks.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {registerHooks} from 'node:module'
import {Works,library} from '../terrace/load.mjs'
const {unit,cross,sub,dot}=await library('../vessel/geometry.ts')
const entries=[],shoes=[]
globalThis.__settleDrains=entries
globalThis.__settleShoes=shoes
const hook=registerHooks({load(url,context,next){
  const a=next(url,context)
  if(!url.endsWith('/kerbs/kerb.ts')&&!url.endsWith('/fitout/supports.ts'))return a
  const before=Buffer.from(a.source).toString()
  let source=before.replace('      catchment(g, d, p, dx', '      globalThis.__settleDrains.push({l,r,at,seed,wide,braced,dx,dz})\n      catchment(g, d, p, dx')
    .replace('  const p=bench(', '  globalThis.__settleShoes.push({x,z,corner,side:s,id:b.id})\n  const p=bench(')
  assert.notEqual(source,before)
  return {...a,source}
}})
const {frontage}=await library('../urban/estates/front.ts')
const {address}=await library('../urban/chart.ts')
const {address:site}=await library('../urban/fronts/site.ts')
const {arcade}=await library('fitout/supports.ts')
const {passage}=await library('../urban/fronts/passage.ts')
const {buildingWorks}=await library('fabric/surfaces.ts')
const {inventory,furnish}=await library('../urban/fittings.ts')
const {streetPlan}=await library('projectors/plan.ts')
const {sills,paving}=await library('../urban/terraces.ts')
const {way}=await library('../urban/pavement/surface.ts')
const {accessLots,plotPoint,circulation}=await library('access/routes.ts')
const {setback}=await library('../urban/pavement/survey.ts')
hook.deregister()
const source=JSON.parse(readFileSync(process.argv[2],'utf8'))
const raw=source.capital??source.site?.capital??source
const city=streetPlan(raw),mask=sills(city)
const theme=['alpine','badlands','ice'][city.gate[6]]
const cameras={
  alpine:[202,[-3472.12342,361.65,2582.94615],[-3466.350703503078,364.17,2602.580592804576]],
  badlands:[425,[1072.8922,361.65,5514.84349],[1091.427048645826,364.17,5506.166221669683]],
  ice:[298]
}
if(theme==='ice'){console.log('No editorial ice camera');process.exit(0)}
const [index,eye,aim]=cameras[theme],w=city.wards[index]
const [wx,wz,u,v,y,,c,s,from,count,use,seed]=w
const local=([a,b,d])=>[(a-wx)*c-(d-wz)*s,b-y,(a-wx)*s+(d-wz)*c]
const origin=local(eye),target=local(aim),f=unit(sub(target,origin)),r=unit(cross(f,[0,1,0])),up=unit(cross(r,f))
const {min,max,hypot,abs}=Math
const lens=.5*765/Math.tan(1.018/2)
function locate(x,z,y=.018){
  const d=sub([x,y,z],origin),q=dot(d,f)
  const a=680+lens*dot(d,r)/q,b=382.5-lens*dot(d,up)/q
  return {x,z,pixel:[Math.round(a),Math.round(b)],distance:+hypot(...d).toFixed(2),inFrame:q>0&&a>0&&a<1360&&b>0&&b<765}
}
const kit=inventory(theme),lots=accessLots(raw,w)
const {street}=setback(lots),masks=circulation(raw,w).clear
console.log('ward',index,{u,v,use,seed,origin,f,street})
const streetMesh=new Works()
paving(streetMesh,theme,u,v,mask[index],false,use-4,lots,seed)
for(const d of entries){
  const p=locate(d.dx*d.at,d.dz*(way+.2))
  if(p.distance<54)console.log('drain',JSON.stringify({...d,...p}))
}
const seats=furnish(w,city,kit)
for(const seat of seats){
  const {piece:p,x,z,turn}=seat
  if(seat.y!==0)continue
  const pos=locate(x,z)
  if(pos.distance<38||(p.id.includes('stencil')&&pos.distance<65)){
    const center=locate(x,z,.648)
    console.log('seat',JSON.stringify({...pos,h:seat.y,turn,center:center.pixel,id:p.id,size:[p.width,p.height,p.depth],c:p.clear}))
  }
}
for(let j=from;j<from+count;j++){
  const a=address(city,j),[x,z,dx,dz,,family,k,turn]=a
  const d=hypot(max(0,abs(x-origin[0])-dx),max(0,abs(z-origin[2])-dz))
  if(d>19)continue
  console.log('plot',j,JSON.stringify(a))
  if(family!==94)continue
  const base=site(buildingWorks(new Works(),theme),theme,4,2)
  shoes.length=0
  passage(base)
  for(const shoe of shoes) {
    const [x,z]=plotPoint(a,shoe.x,shoe.z)
    const pos=locate(x,z,.044)
    const keep=masks.filter(b=>abs(x-b.x)<b.u+1.25&&abs(z-b.z)<b.v+1.25)
    console.log('shoe',JSON.stringify({drawing:shoe,...pos,keep}))
  }
}
console.log({entries:entries.length,wardTris:streetMesh.g.idx.length/3,fixtures:seats.length})
