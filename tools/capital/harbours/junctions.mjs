import {Works,library} from '../terrace/load.mjs'
import {skins} from '../terrace/skins.mjs'
import {capture} from '../terrace/check.mjs'
import {tri,contact} from '../infrastructure/contact.mjs'
const {harbours}=await library('harbours/index.ts')
const {commandYard}=await library('fabric/command.ts')
const {union}=await library('harbours/plan.ts')
const site=process.argv[2],list=harbours(site)
const {foundation}=await library('../urban/admiralty/foundry.ts')
const {default:surveys}=await library('../urban/admiralty/foundations.json')
const {wings}=surveys[site]
if(process.argv.includes('primary')){
  list.push({name:'concourse',solid:[[0,160,336,378,-132,0],...wings.map(([x,z,u,v,y])=>[x,z,u,v,-148,y])],
    draw:d=>foundation(d,wings)})
}
function meet([x,z,a,b,l,h],[u,v,c,d,m,n]){
 return Math.abs(x-u)<=a+c+.0001&&Math.abs(z-v)<=b+d+.0001&&l<n+.0001&&h>m-.0001
}
for(const lod of [0,1,2]){
 const w=new Works(),done=capture(w),d=commandYard(w,site,lod),parts=[]
 let head=0
 for(const r of list){
  const start=w.g.pos.length/3
  r.draw(d)
  const end=w.g.pos.length/3
  const [x,z,u,v,t,h]=union(r.solid)
  parts.push({start,end,low:[x-u,t,z-v],high:[x+u,h,z+v],name:r.name})
  const all=done()
  for(;head<all.length;head++)all[head].method=r.name+' '+all[head].method
 }
 const {g}=w,hits=skins(g,done()).filter(hit=>hit.split('concourse ').length<3)
 // Test interlocking outer skins of all subassemblies. Preserve empty cuts.
 // The deliberately separated decks each require a continuous route to the
 // ground or a keyed abutment on the primary building.
 const route=parts.map((r,i)=>({...r,root:i}))
 const adjacent=list.map((row,i)=>list.map((r,j)=>j!==i&&r.solid.some(b=>row.solid.some(q=>meet(q,b)))?j:-1).filter(x=>x>=0))
 const groups=connections(route,adjacent,g)
 const loose=groups.filter(set=>set.every(p=>p.low[1]>-({alpine:646,ice:810,badlands:753})[site]))
 console.log(site,lod,'triangles',g.idx.length/3,parts.length,'subassemblies',hits.length,'overlaps',groups.length,'components',loose.length,'unseated')
 for(const v of hits.slice(0,60))console.log(v)
 for(const s of groups)console.log('junction',s.map(p=>p.name).join('/'))
 if(loose.length)for(const t of loose.flat()){
  console.log('adjacent to',t.name,adjacent[parts.findIndex(p=>p.name===t.name)].map(i=>parts[i].name))
 }
 if(hits.length||loose.length||process.argv.includes('primary')&&setsOfPort(groups)!==1)process.exitCode=1
}

function setsOfPort(groups){return groups.filter(s=>!s.every(row=>row.name==='subglacial teeth')).length}
// Spatial sweep of just the triangles of two adjacent work orders.
// Keep the individual part tests in smith independent of this check.
function connections(parts,touch,{idx,pos}){
 const order=parts.map((v,i)=>({id:i,links:new Set(),triangles:[]}))
 const coords=Array.from({length:pos.length/3},(_,i)=>pos.slice(i*3,i*3+3))
 let at=0
 for(let i=0;i<idx.length;i+=3){
  while(idx[i]>=parts[at].end)at++
  order[at].triangles.push(tri(coords[idx[i]],coords[idx[i+1]],coords[idx[i+2]]))
 }
 const eps=.00013
 const near=(t,p)=>t.low[0]<=p.high[0]+eps&&t.high[0]>=p.low[0]-eps&&t.low[1]<=p.high[1]+eps&&t.high[1]>=p.low[1]-eps&&t.low[2]<=p.high[2]+eps&&t.high[2]>=p.low[2]-eps
 for(const a of order)for(const j of touch[a.id]){
  if(j<=a.id)continue
  const b=order[j]
  const left=a.triangles.filter(t=>near(t,parts[j]))
  const right=b.triangles.filter(t=>near(t,parts[a.id]))
  // Sweep along the longest axis of overlap.
  const span=parts[j].high.map((v,k)=>Math.min(v,parts[a.id].high[k])-Math.max(parts[j].low[k],parts[a.id].low[k]))
  const axis=span.indexOf(Math.max(...span))
  const list=left.concat(right)
  for(const t of left)t.a0=0
  for(const t of right)t.a0=1
  list.sort((u,v)=>u.low[axis]-v.low[axis])
  const sets=[[],[]]
  for(const t of list){
   const k=1-t.a0,other=sets[k]
   let hit=false
   for(let i=other.length-1;i>=0;i--){
    const u=other[i]
    if(u.high[axis]<t.low[axis]-eps){other[i]=other.at(-1);other.pop();continue}
    if(contact(t,u)){hit=true;break}
   }
   if(hit){a.links.add(j);b.links.add(a.id);break}
   sets[t.a0].push(t)
  }
 }
 const sets=[],visited=new Set()
 for(const q of order)if(!visited.has(q.id)){
  const queue=new Set([q.id])
  for(const j of queue){
   visited.add(j)
   for(const z of order[j].links)queue.add(z)
  }
  sets.push(Array.from(queue,j=>parts[j]))
 }
 return sets
}
