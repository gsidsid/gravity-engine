// Hosted installation survey. Test newly drawn mechanical faces, in the
// actual issued template, against both each other and the signed envelope.
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {tri,contact} from '../infrastructure/contact.mjs'
const {sub,cross,dot}=await library('../vessel/geometry.ts')
const entries=globalThis.horizonPackages??[
 ['horizonAerial','a[0].site.g.g',[[21,0],[29,0],[132,0]]],
]
let slices=[]
globalThis.watchRoof=(g,op,args)=>{
 const lo=g.pos.length/3, start=g.idx.length/3
 op(...args)
 if(g.pos.length/3>lo)slices.push([lo,g.pos.length/3,g.idx.length/3-start])
}
const hook=registerHooks({load(url,ctx,next){
 const f=next(url,ctx)
 for(const [name,read] of entries){
   if(url!==new URL('citykit/fitout/'+name+'.ts',root).href)continue
   const src=typeof f.source==='string'?f.source:new TextDecoder().decode(f.source)
   const source=src.replace('export function '+name+'(', 'function fitted(')
   assert.notEqual(src,source)
   return {...f,source:source+'\nexport function '+name+'(...a){globalThis.watchRoof('+read+',fitted,a)}\n'}
 }
 return f
}})
const {addressModel}=await library('../urban/models.ts')
const {dimensions}=await library('../urban/chart.ts')
hook.deregister()
const flags=new Set()
const label=p=>p.method+'('+p.low.map((m,k)=>((m+p.high[k])*.5).toFixed(3)).join(',')+')'
const near=(a,b)=>a.low.every((x,k)=>x<=b.high[k]+.000077&&b.low[k]<=a.high[k]+.000077)
const at=(a,i)=>a.slice(i*3,i*3+3)
const rootPart=p=>p.root===p?p:p.root=rootPart(p.root)
let cases=0,fit=0,newFaces=0,anchors=0
for(const theme of (process.env.THEMES||'badlands,ice,alpine').split(','))for(const [, ,casesForBody] of entries)
for(const [f,k] of casesForBody)for(const lod of [0,1,2]){
 const tag=[theme,f,k,lod].join('/')
 const issue=(...args)=>flags.add(tag+' '+args.join(' '))
 const w=new Works(),g=w.g,done=capture(w)
 slices=[]
 addressModel(w,theme,f,k,lod)
 const all=done()
 const [u,v,height]=dimensions(f,k)??dimensions(f,0)
 const total=slices.reduce((s,[,,n])=>s+n,0)
 if(lod===0&&!globalThis.profileChecks){
   if(total)issue('distant template changed',total)
   continue
 }
 if(!total)issue('missing package')
 const added=[]
 for(const p of all){
   p.new=slices.some(([a,b])=>p.start<b&&p.end>a)
   p.root=p
   if(p.new){
     p.method='edge.'+p.method
     added.push(p)
   }
   p.low.fill(Infinity);p.high.fill(-Infinity)
   for(let i=p.start*3;i<p.end*3;i++){
     p.low[i%3]=Math.min(g.pos[i],p.low[i%3])
     p.high[i%3]=Math.max(g.pos[i],p.high[i%3])
   }
   if(p.new && (p.low[1]<(globalThis.profileChecks?.sole??5.9)||p.high[1]>height+.02||p.low[0]<-u||p.high[0]>u||p.low[2]<-v||p.high[2]>v))issue('envelope',label(p),[u,v,height])
 }
 let ix=0
 const idx=[],collision=[]
 for(const p of all){
   const keep=p.new||added.some(q=>near(p,q))
   if(keep)collision.push(p)
   p.tris=[]
   while(ix<g.idx.length&&g.idx[ix]<p.end){
     if(keep){
       const ids=g.idx.slice(ix,ix+3)
       idx.push(...ids)
       const [a,b,c]=ids.map(i=>at(g.pos,i))
       p.tris.push(tri(a,b,c))
       if(p.new){
         const norm=cross(sub(b,a),sub(c,a)),len=Math.hypot(...norm)
         if(!(len>1e-11)||ids.some(i=>!(dot(norm,at(g.norm,i))<-.38*len)))issue('winding',label(p))
         newFaces++
       }
     }
     ix+=3
   }
 }
 for(const hit of skins({pos:g.pos,idx},collision))if(hit.includes('edge.'))issue('overlap',hit)
 let attachments=0
 const fixed={};fixed.root=fixed
 for(const p of collision)if(!p.new)p.root=fixed
 for(const p of added) for(const q of collision){
   const a=rootPart(p),b=rootPart(q)
   if(a===b||!near(p,q))continue
   if(!p.tris.some(t=>near(t,q)&&q.tris.some(u=>contact(t,u))))continue
   if(a===fixed)b.root=a
   else a.root=b
   if(!q.new)attachments++
 }
 for(const q of new Set(added.map(rootPart)))if(q!==fixed){
   const loose=added.filter(r=>rootPart(r)===q)
   issue('loose',loose.length,loose.slice(0,3).map(label).join(' / '))
 }
 const largest=lod===2?8000:lod===1?3100:180
 if(total>largest)issue('mass',total,largest)
 console.log(tag,slices.length,'zones,',total,'extra of',g.idx.length/3,'triangles,',attachments,'independent bearings')
 anchors+=attachments
 cases++;fit+=added.length
}
assert(cases>0&&newFaces>0)
console.log({cases,fit,newFaces,anchors,issues:flags.size})
for(const s of [...flags].slice(0,240))console.log(s)
if(flags.size)process.exitCode=1
