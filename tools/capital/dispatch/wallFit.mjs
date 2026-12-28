// Hosted assembly inspection. Isolate the service wall, measure with an
// actual liner, then check against the rest of the installed pavilion with
// city placements applied, including +Z rotation of partner accessories.
import {registerHooks} from 'node:module'
import assert from 'node:assert/strict'
import {Works,library,root} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands,contact,tri} from '../infrastructure/contact.mjs'
const {dot,sub,cross}=await library('../vessel/geometry.ts')
const {metal}=await library('../port/metalwork.ts')
let hide=false
globalThis.testWithout=(draw,p)=>{if(!hide)draw(...p)}
const target=new URL('citykit/fitout/serviceWall.ts',root).href
const h=registerHooks({load(url,c,next){
 const f=next(url,c)
 if(url!==target)return f
 const src=typeof f.source==='string'?f.source:new TextDecoder().decode(f.source)
 const text=src.replace('export function serviceWall(', 'function finalWall(')
 assert.notEqual(text,src)
 return {...f,source:text+'\nexport function serviceWall(...a){return globalThis.testWithout(finalWall,a)}\n'}
}})
const {inventory}=await library('../urban/fittings.ts')
const {serviceWall}=await library('fitout/serviceWall.ts')
h.deregister()
const flags=new Set()
let checks=0,compared=0,triangles=0,max=0
const at=(a,i)=>a.slice(3*i,3*i+3)
function updated(g,parts){
 for(const p of parts){
   p.low.fill(Infinity);p.high.fill(-Infinity)
   for(let j=p.start;j<p.end;j++)for(let i=0;i<3;i++){
     const v=g.pos[3*j+i]
     p.low[i]=Math.min(p.low[i],v)
     p.high[i]=Math.max(p.high[i],v)
   }
   p.facets=[]
 }
 let k=0
 for(let i=0;i<g.idx.length;i+=3){
   const a=g.idx[i]
   while(k+1<parts.length&&parts[k].end<=a)k++
   parts[k].facets.push(i)
 }
 return parts
}
function faces(g,p){
 return p.mesh??=p.facets.map(i=>tri(...g.idx.slice(i,i+3).map(k=>at(g.pos,k))))
}
const fit=(a,b)=>a.low.every((m,i)=>m<=b.high[i]+.00012&&b.low[i]<=a.high[i]+.00012)
const center=p=>p.low.map((v,k)=>((v+p.high[k])/2).toFixed(4))
const ref=p=>p.method+'('+center(p)+')'
for(const theme of ['alpine','ice','badlands']){
 const kit=inventory(theme)
 for(const n of ['TOOL HIRE','STEAM PRESS','BATHS','BROTH'])for(const lod of [0,1,2]){
  const host=kit.entries.get('pavilion '+n),p=host.window
  assert(p)
  const id=[theme,n,lod].join('/')
  const issue=(...m)=>flags.add(id+' '+m.join(' '))
  const w=new Works(),g=w.g,done=capture(w)
  const z=p.wall
  g.box(metal.carbon(),[0,p.height*.5,z-.024],[p.span+.292,p.height,.048])
  serviceWall(w,theme,lod,p)
  const parts=updated(g,done())
  const count=g.idx.length/3-12
  assert(count>0)
  max=Math.max(max,count);triangles+=count;checks++
  if (![g.pos,g.norm,g.tint,g.uv,g.finish].every(a=>a.every(Number.isFinite)))issue('NaN')
  for(const r of skins(g,parts))issue('skin',r)
  for(const group of islands(g,parts))issue('loose',group.length,group.slice(0,3).map(ref).join(' '))
  const [wall,...fixtures]=parts
  let reach=0,skin=0
  for(const q of fixtures){
    reach=Math.max(reach,q.high[2]-z)
    if(q.high[0]>wall.high[0]||q.low[0]<wall.low[0]||q.low[1]<.06||q.high[1]>p.height-.12||q.low[2]<z-.035||q.high[2]>z+.493)issue('envelope',ref(q))
    for(const i of q.facets){
      const ids=g.idx.slice(i,i+3),[a,b,c]=ids.map(j=>at(g.pos,j))
      const n=cross(sub(b,a),sub(c,a)),len=Math.hypot(...n)
      if(len<1e-12||ids.some(j=>dot(n,at(g.norm,j))>-.43*len))issue('winding',ref(q))
      if(ids.every(j=>Math.abs(g.pos[3*j+2]-z)<1e-7))skin++
    }
  }
  if(skin)issue('on wall',skin)
  const other=new Works(),end=capture(other)
  hide=true
  if(!lod)host.far(other);else host.build(other,lod===2)
  hide=false
  const records=updated(other.g,end())
  for(const q of records){
    if(q.high[2]<=z+.00002 || q.low[2]>z+reach+.001)continue
    for(const r of fixtures)if(fit(q,r)){
      compared++
      if(faces(other.g,q).some(a=>fit(a,r)&&faces(g,r).some(b=>fit(a,b)&&contact(a,b))))issue('contact',ref(q),ref(r))
    }
  }
  console.log(id,count,'depth mm',Math.round(reach*1000),'coatings',new Set(g.finish.filter((v,i)=>i%2)).size)
 }
}
for(const s of [...flags].slice(0,160))console.log('issue',s)
console.log({checks,compared,triangles,max,flags:flags.size})
assert.equal(flags.size,0)
