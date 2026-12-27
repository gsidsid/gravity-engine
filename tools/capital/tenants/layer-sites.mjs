// Run against real capital addresses after the CI worker is unpacked.
// node tools/capital/tenants/layer-sites.mjs "$MISSION"
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {library,root} from '../terrace/load.mjs'
const {initSync,site_plan}=await import(new URL('../pkg/gravity.js',root))
const {worldFor,siteFor}=await library('../simulation/worlds.ts')
const {streetPlan}=await library('projectors/plan.ts')
const {lowerSeat}=await library('layers/lower.ts')
const {roofPlan}=await library('../urban/roofs.ts')
const {address}=await library('../urban/chart.ts')
const {inventory,furnish}=await library('../urban/fittings.ts')
const {receiving,frontage}=await library('../urban/promenade/access.ts')
const {reservePiers}=await library('../urban/motorways/section.ts')
const {section}=await library('../urban/galleries/section.ts')
const {order,unit}=await library('../urban/galleries/program.ts')
initSync({module:readFileSync(new URL('../pkg/gravity_bg.wasm',root))})
const mission=process.argv[2]
const theme={snowport:'ice',spaceport:'alpine',dustport:'badlands'}[mission]
assert(theme)
const city=streetPlan(JSON.parse(site_plan(JSON.stringify(worldFor({mission,...siteFor(mission)})))).capital)
const kit=inventory(theme),control={...kit,layers:{...kit.layers,programs:[]}}
const [east,south]=city.gate??[0,0]
const cos=[1,0,-1,0],sin=[0,1,0,-1]
const near=(x,z)=>Math.hypot(x-east,z-south)
function extent({piece:p,x,z,turn:t}){
  const [side,back,front]=p.clear,a=p.width/2+side,b=(p.depth+back+front)/2
  return {x:x+(front-back)*.5*sin[t],z:z+(front-back)*.5*cos[t],u:t%2?b:a,v:t%2?a:b}
}
const conflict=(a,b)=>Math.abs(a.x-b.x)<a.u+b.u+.0199&&Math.abs(a.z-b.z)<a.v+b.v+.0199
const rows=new Map(),stock=new Map(),roof=new Set(),joined=new Map()
const examples=new Map(),counts={}
const round=x=>+x.toFixed(4)
const bump=(list,id)=>list.set(id,(list.get(id)??0)+1)
function offer(id,i,x,y,z,c,s,track=0){
  const d=near(x,z)
  if((examples.get(id)?.d??Infinity)<=d)return
  examples.set(id,{d,i,position:[x,y,z].map(round),c:round(c),s:round(s),alongWalk:round(track)})
}
let wards=0,marked=0,tags=0,planes=0,additions=0
for(const [i,w] of city.wards.entries()){
  const [x,z,u,v,y,,c,s,start,count,use]=w
  if(use<4||!count||near(x,z)>4600)continue
  const live=furnish(w,city,kit),was=furnish(w,city,control)
  assert(live.length-was.length>=0&&live.length-was.length<=2,'excess work')
  for(let k=0;k<was.length;k++){
    const a=live[k],b=was[k]
    assert(a.piece===b.piece&&a.x===b.x&&a.z===b.z&&a.y===b.y&&a.turn===b.turn)
  }
  const occupied=[],doors=[],pads=[],seen=new Set()
  reservePiers(city,w,occupied)
  for(let j=start;j<start+count;j++){
    const lot=address(city,j)
    frontage(occupied,doors,lot);receiving(doors,lot,theme)
    const [cx,cz,,,h,f,,t]=lot
    for(const [dx,dz,top,half,deep,winding] of roofPlan(f)){
      const angle=(t+winding)%4
      pads.push({j,x:cx+dx*cos[t]+dz*sin[t],z:cz-dx*sin[t]+dz*cos[t],y:top,
        u:angle%2?deep:half,v:angle%2?half:deep,t:angle,h,items:[]})
    }
  }
  occupied.push(...doors)
  for(const q of live)if(q.y>0&&kit.roofs.includes(q.piece)){
    const a=extent(q)
    const p=pads.find(p=>p.t===q.turn&&p.y===q.y&&p.y+q.piece.height<=p.h+1e-7&&
      Math.abs(p.x-a.x)+a.u<=p.u+1e-7&&Math.abs(p.z-a.z)+a.v<=p.v+1e-7)
    assert(p,q.piece.id+' without pad ward '+i)
    assert(!seen.has(p.j+' '+q.piece.id),'repeated on address')
    seen.add(p.j+' '+q.piece.id)
    p.items.push(q.piece.id.replace(/^(rooftop-plant-|roof-foundry-)/,''));roof.add(q.piece.id);tags++
  }
  planes+=pads.length
  for(const p of pads)if(p.items.length>1)bump(joined,p.items.join('/'))
  wards++
  if(was.length===live.length)continue
  marked++
  for(const q of was)if(q.y===0)occupied.push(extent(q))
  for(const q of live.slice(was.length)){
    const a=extent(q),p=q.piece,t=q.turn
    assert(!occupied.some(h=>conflict(a,h)),p.id+' blocked')
    assert(Math.abs(a.x)+a.u<u-6.47&&Math.abs(a.z)+a.v<v-6.47&&Math.abs(a.x)-a.u>=16&&Math.abs(a.z)-a.v>=16)
    assert(!was.some(k=>k.piece.id===p.id&&k.y===0))
    occupied.push(a);bump(rows,p.id);additions++
    for(const id of p.stock??[p.id])bump(stock,id)
    if(p.id.startsWith('return ')||p.id==='pavilion OVERLOOK'||p.id==='service court davit'||p.id==='service court ash'){
      const aim={x:q.x+sin[t]*(p.depth*.5+4.75),z:q.z+cos[t]*(p.depth*.5+4.75),
        u:t%2?4.15:2.134,v:t%2?2.134:4.15}
      if(!occupied.slice(0,-1).some(h=>conflict(aim,h)))
        offer(p.id,i,x+c*q.x+s*q.z,y,z-s*q.x+c*q.z,c*cos[t]-s*sin[t],s*cos[t]+c*sin[t])
    }
  }
}
for(const [i,[a,b]] of (city.galleries??[]).entries()){
  const g=section(city.wards[a],city.wards[b])
  if(!g)continue
  const p=order(g,city.wards[a],city.wards[b],theme)
  for(const line of p.lines)for(let k=0;k<p.count;k++){
    const {trade,direction:e,width}=line
    const q=lowerSeat(trade,unit(line,p,k),p.seed^(e<0?0x46a9:0),k,p.step/64,width/16,theme)
    if(!q)continue
    assert.notEqual(trade,'cargo')
    const r=e*((k+.5)*p.step-p.half+q.x),h=line.z+e*q.z
    const x=g.x+g.c*r+g.s*h,z=g.z-g.s*r+g.c*h
    const group=counts[trade]??={total:0,near:0,ids:{}}
    group.total++
    group.ids[q.asset.id]=(group.ids[q.asset.id]??0)+1
    if(near(x,z)<=4600)group.near++
    offer(trade+' '+q.asset.id,i,x,g.level+q.y,z,g.c*e,g.s*e,p.step/64)
  }
}
console.log(theme,'within 4600m',{wards,marked,additions,items:stock.size,tags,planes,roof:roof.size})
console.log('Jobs',Object.fromEntries(rows),'joined roof runs',Object.fromEntries(joined))
console.log('Lower service assignments',JSON.stringify(counts))
for(const [id,q] of examples)console.log(id,JSON.stringify({...q,d:round(q.d)}))
assert(wards&&marked&&tags)
