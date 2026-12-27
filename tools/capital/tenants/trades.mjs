// Node 24, geometry only. Run from the repository root:
// node .local/citykit/tenants/trades.mjs [alpine,ice,badlands] [0,1,2] [name-regex]
// A station or service court includes the real host and all its installed
// equipment. No draw calls, engine start or texture/scene construction.
import assert from 'node:assert/strict'
import { Works, library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'
const { inventory }=await library('../urban/fittings.ts')
const { serviceBay }=await library('tenants/repairs.ts')
const { counter }=await library('tenants/counters.ts')
const { loading, platform }=await library('tenants/receiving.ts')
const { streetPosters }=await library('tenants/streets.ts')
const { cross,sub,dot }=await library('../vessel/geometry.ts')

const [climates='alpine,ice,badlands',levels='0,1,2',pattern='.']=process.argv.slice(2)
const match=new RegExp(pattern)
const doors={
 'shopfront-leaf-press':[-1.806,-1.793],
 'shopfront-ember-flatbread':[1.59,-1.618],
 'shopfront-stitch-loft':[-1.568,-1.865],
 'shopfront-grain-mill':[1.749,-1.678],
 'shopfront-survey-yard':[-1.916,-2.007],
 'shopfront-shard-kiln':[-1.97,-2.113],
}
const names=['pavilion TOOL HIRE','pavilion CHARGE','pavilion FLEET WASH',
  'pavilion BROTH','pavilion BATHS','pavilion STEAM PRESS',
 'shelter 0','shelter 1','shelter 2','shelter 3',...Object.keys(doors)].filter(id=>match.test(id))
assert(names.length>0)
const fmt=v=>v.map(x=>+x.toFixed(5))
const within=(a,b)=>Math.abs(a-b)<1e-7
const point=(p,i)=>p.slice(3*i,3*i+3)
const tagged=t=>t.flats.filter(([k,n])=>n===4&&t.content().uv[k*2+1]<=-40)
const maxcost=[0,0,0], signatures=new Map()
let runs=0,issues=0,panes=0,minWash=Infinity
function checkSeat(id,x,y,z){
 if(id in doors){
   const [cx,wall]=doors[id]
   return Math.abs(x-cx)<.70&&y<2.682&&z<wall-.08&&(y>2.25||Math.abs(x-cx)>.447)
 }
 if(id==='pavilion BROTH')return x> -1.67&&x<.714&&z>1.13&&z<1.489&&y>3.744
 if(id==='pavilion BATHS')return x< -2.041&&z> -1.573&&z< -.137&&y<2.697
 if(id==='pavilion STEAM PRESS')return x>.306&&x<3.214&&z>1.131&&z<1.53&&y>2.557
 if(id==='pavilion TOOL HIRE')return x>2.791&&x<4.032&&y>1.96&&z>-1.259&&z<-.49
 if(id==='pavilion CHARGE')return z>-1.213&&z<1.213&&x< -1.548&&(x< -1.91||y<2.62)
 if(id==='pavilion FLEET WASH')return x>2.5&&x<3.851&&z>.42&&z<2.84
 const [lo,hi,ground,plane]=[
   [.189,2.971,2.334,-.98],[.963,2.532,.617,-.99],[-6.467,-4.582,.64,-.923],[-5.534,-3.73,.41,-1.023],
 ][Number(id.slice(8))]
 return x>lo&&x<hi&&y>ground&&z<plane
}
// Locate exactly one copy of this new fitting in the original inventory.
// The interval must be contiguous. It includes no legacy display quads.
function interval(host,piece){
 const start=[]
 for(let i=0;i<=host.pos.length-piece.pos.length;i+=3){
   if(host.pos[i]!==piece.pos[0]||host.pos[i+1]!==piece.pos[1]||host.pos[i+2]!==piece.pos[2])continue
   if(piece.pos.every((x,j)=>within(x,host.pos[i+j])))start.push(i/3)
 }
 return start
}
// Filter the host at triangle level to keep the narrow phase small even
// for a whole foundry drawing. Ignore unrelated host-to-host contacts.
function seats(parts,g,host,offset){
 const end=g.pos.length/3
 const low=[0,1,2].map(k=>Math.min(...parts.map(p=>p.low[k]))-.003)
 const high=[0,1,2].map(k=>Math.max(...parts.map(p=>p.high[k]))+.003)
 const q={method:'host',low:[Infinity,Infinity,Infinity],high:[-Infinity,-Infinity,-Infinity],start:end}
 const p=host.pos
 for(let i=0;i<host.idx.length;i+=3){
   const a=host.idx[i],b=host.idx[i+1],c=host.idx[i+2]
   if(a>=offset&&a<offset+end)continue
   let relevant=true
   for(let k=0;k<3;k++){
     const u=p[3*a+k],v=p[3*b+k],w=p[3*c+k]
     if(Math.max(u,v,w)<low[k]||Math.min(u,v,w)>high[k]){relevant=false;break}
   }
   if(!relevant)continue
   for(const j of [a,b,c]){
     g.idx.push(g.pos.length/3)
     for(let k=0;k<3;k++){
       const d=p[3*j+k]
       g.pos.push(d)
       q.low[k]=Math.min(d,q.low[k])
       q.high[k]=Math.max(d,q.high[k])
     }
   }
 }
 q.end=g.pos.length/3
 assert(q.end>q.start,'none of the support structure is within reach')
 parts.push(q)
 const overlaps=skins(g,parts).filter(line=>line.split('host(').length<3)
 islands(g,parts)
 const groups=new Map()
 for(const p of parts){
   let a=p
   while(parts[a.root]!==a)a=parts[a.root]
   if(!sameRoot(q,a)&&!parts.some(t=>t.low[1]<1e-6&&sameRoot(t,a)))groups.set(a.root,[a.method,fmt(a.low)])
 }
 function sameRoot(t,a){
   while(parts[t.root]!==t)t=parts[t.root]
   return t===a
 }
 return {overlaps,unseated:[...groups.values()]}
}
for(const theme of climates.split(',')){
 const kit=inventory(theme)
 const sameSite=[...kit.districts.scenes,...kit.districts.courts,[...kit.districts.corners]].flat(3)
 for(const id of names){
   const item=kit.shelters.find(p=>p.id===id)??kit.entries.get(id)
   assert(item,theme+' no '+id)
   if(!kit.shelters.includes(item))assert(sameSite.includes(item),'absent from district '+id)
   for(const lod of levels.split(',').map(Number)){
     if(!lod && id in doors)continue
     const w=new Works(),g=w.g,done=capture(w)
     if(id in doors)loading(w,theme,id,lod)
     else if(id.startsWith('shelter'))platform(w,theme,Number(id.slice(8)),lod)
     else {
       serviceBay(w,theme,id.slice(9),lod)
       counter(w,theme,id.slice(9),lod)
     }
     const parts=done(),cost=g.idx.length/3,tag=[theme,id,lod].join(' / ')
     const fail=(label,...info)=>{issues++;console.log(tag,label,...info)}
     assert(cost>0&&cost<([1000,3500,7000][lod]),tag+' triangles '+cost)
     maxcost[lod]=Math.max(maxcost[lod],cost)
     let bright=0
     for(let i=0;i<g.pos.length/3;i++){
       const a=point(g.pos,i),n=point(g.norm,i),[x,y,z]=a
       if(Math.abs(x)>item.width/2+1e-6||Math.abs(z)>item.depth/2+1e-6||
          y< -1e-6||y>item.height+1e-6||!checkSeat(id,x,y,z)){
         fail('reservation',fmt(a));break
       }
       assert([...a,...n].every(Number.isFinite)&&within(Math.hypot(...n),1),tag+' normal')
       bright+=Number(g.content().finish[i*2+1]===70)
     }
     assert(bright>0,tag+' unlit')
     const key=[id,lod].join(' ')
     const hash=g.pos.reduce((h,x)=>Math.imul(h^Math.round(x*1e5),16777619),2166136261)
     const seen=signatures.get(key)??new Set()
     if(seen.has(hash))fail('same climate mesh')
     seen.add(hash);signatures.set(key,seen)
     const tris=new Set()
     const outward=id==='pavilion FLEET WASH'||id==='pavilion BATHS'?[-1,0,0]:
       id==='pavilion CHARGE'?[1,0,0]:id.startsWith('pavilion ')?[0,0,1]:[0,0,-1]
     let down=0
     for(let i=0;i<g.idx.length;i+=3){
       const ix=g.idx.slice(i,i+3)
       const [a,b,c]=ix.map(k=>point(g.pos,k)),normal=cross(sub(b,a),sub(c,a))
       if(Math.hypot(...normal)<1e-10||ix.some(k=>dot(normal,point(g.norm,k))>=0)){
         fail('winding',fmt(a),fmt(b),fmt(c));break
       }
       if(g.content().finish[2*ix[0]+1]===70){
         const n=point(g.norm,ix[0])
         if(within(n[1],-Math.SQRT1_2)&&within(dot(outward,n),Math.SQRT1_2))down+=Math.hypot(...normal)*.5
       }
       const key=[a,b,c].map(q=>q.map(x=>Math.round(x*1e6)).join(',')).sort().join('/')
       if(tris.has(key)){fail('duplicate',fmt(a));break}
       tris.add(key)
     }
     minWash=Math.min(minWash,down)
     if(down<.008)fail('no downward wash',down)
     const host=new Works(),single=new Works()
     if(lod)item.build(host,lod===2)
     else item.far(host)
     streetPosters(single,theme,id,lod)
     const h=host.g,signs=tagged(h),isolated=tagged(single.g)
     assert.equal(isolated.length,signs.length,tag+' changed ad count')
     for(let j=0;j<isolated.length;j++){
       const a=isolated[j][0],b=signs[j][0]
       for(let k=0;k<4;k++){
         for(let i=0;i<3;i++)assert(within(single.g.pos[3*(a+k)+i],h.pos[3*(b+k)+i]))
         for(let i=0;i<2;i++)assert(within(single.g.content().uv[2*(a+k)+i],h.content().uv[2*(b+k)+i]))
       }
       panes++
     }
     const starts=interval(h,g)
     assert.equal(starts.length,1,tag+' instance count')
     const {overlaps,unseated}=seats(parts,g,h,starts[0])
     if(overlaps.length)fail('coplanar',overlaps.length,overlaps.slice(0,5))
     if(unseated.length)fail('unseated',unseated.length,unseated.slice(0,6))
     runs++
   }
 }
 console.log(theme,{runs,maxcost,panes,minWash,issues})
}
if(issues)process.exitCode=1
