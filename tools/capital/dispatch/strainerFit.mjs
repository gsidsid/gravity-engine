// Hosted installation survey. Test newly drawn mechanical faces, in the
// actual issued template, against both each other and the signed envelope.
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {tri,contact} from '../infrastructure/contact.mjs'
const {sub,cross,dot}=await library('../vessel/geometry.ts')
const entries=[['serviceSump','a[0].t',0,0,'serviceSump']]
const themes=(process.env.THEMES||'alpine,ice,badlands').split(',')
let bounds=[]
let slices=[]
globalThis.watchRoof=(g,op,args)=>{
 const lo=g.pos.length/3,first=g.idx.length/3
 op(...args)
 slices.push([lo,g.pos.length/3,g.idx.length/3-first])
 bounds=args.slice(1,4)
}
const hook=registerHooks({load(url,ctx,next){
 const f=next(url,ctx)
 for(const [name,read,,,func] of entries){
   if(url!==new URL('citykit/fitout/'+name+'.ts',root).href)continue
   const src=typeof f.source==='string'?f.source:new TextDecoder().decode(f.source)
   const source=src.replace('export function '+func+'(', 'function fitted(')
   assert.notEqual(src,source)
   return {...f,source:source+'\nexport function '+func+'(...a){globalThis.watchRoof('+read+',fitted,a)}\n'}
 }
 return f
}})
const {addressModel}=await library('../urban/models.ts')
const {dimensions}=await library('../urban/chart.ts')
const {prepareWorks}=await library('../port/prepared.ts')
hook.deregister()
const flags=new Set()
const label=p=>p.method+'('+p.low.map((m,k)=>((m+p.high[k])*.5).toFixed(3)).join(',')+')'
const near=(a,b)=>a.low.every((x,k)=>x<=b.high[k]+.000077&&b.low[k]<=a.high[k]+.000077)

const rootPart=p=>p.root===p?p:p.root=rootPart(p.root)
const at=(p,j)=>p.slice(j*3,j*3+3)
let cases=0,fit=0,newFaces=0,anchors=0,samples=0
const k=0
for(const theme of themes)for(const f of [92,99])for(const lod of [0,1,2]){
 const tag=[theme,f,k,lod].join('/')
 const issue=(...args)=>flags.add(tag+' '+args.join(' '))
 const w=new Works(),g=w.g,done=capture(w)
 slices=[]
 addressModel(w,theme,f,k,lod)
 const all=done()
 const [u,v,height]=dimensions(f,k)??dimensions(f,0)
 const total=slices.reduce((s,[,,n])=>s+n,0)
 if(lod!==2){
   if(total)issue('distant template changed',total)
   continue
 }
 if(!total){issue('missing package');continue}
 const [start,z0,z1]=bounds,ice=theme==='ice',kiln=f===99
 const centre=kiln?2.39827:-.19675
 const radius=kiln?1.00419:.99725
 const level=kiln?.020:.019
 if(slices.length!==1||Math.abs((z0+z1)*.5-centre)>.00002||Math.abs((z1-z0)*.5-radius)>.00002)
   issue('seat or mapped wear drift',slices.length,start,z0,z1)
 if(total>120)issue('mass',total)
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
   if(p.new && (p.low[1]<.00599||p.high[1]>level+.00001||p.low[0]<-4.13201||p.high[0]>-start+.00001||p.low[2]<z0-.00001||p.high[2]>z1+.00001))issue('envelope',label(p),[u,v,height])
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
         if(!(len>1e-11)||ids.some(i=>!(dot(norm,at(g.norm,i))<-.62*len)))issue('winding',label(p))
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
 // The terminals in the flutes are vertical. Their area contributes
 // exactly zero to walk coverage. The sloped cheeks are real steel.
 let area=0,ceramic=0,screen=0,probes=0
 const limit=ice?3.397:3.246
 const {finish,uv}=g.content()
 for(const p of added){
   for(const {n} of p.tris)if(n[1]<0)area-=n[1]*.5
   const h=p.high[1],stock=finish[p.start*2+1]
   if(p.low[1]<level-1e-6&&p.high[0]>-limit+.00001)issue('recess in walkway',label(p))
   if(stock===64)ceramic+=p.tris.length
   if(stock===65&&Math.abs(h-level+.001)<.000001&&h-p.low[1]<1e-6){
     for(let j=p.start;j<p.end;j++){
       const sheet=Math.floor((7-uv[2*j+1])/16)
       if(sheet!==(kiln?15:14)||uv[j*2]>=-.5)issue('lost screen wear UV',sheet,label(p))
     }
     screen+=p.tris.length
   }
 }
 if(Math.abs(area-(4.132-start)*(z1-z0))>.000001)issue('plan area',area)
 if(ceramic!==(kiln&&!ice?12:0))issue('trapped slip',ceramic)
 if(screen!==(ice?14:kiln?12:20))issue('screen',screen)
 const depthAt=(x,z)=>{
   let y=-Infinity
   for(const p of added){
     if(x<p.low[0]||x>p.high[0]||z<p.low[2]||z>p.high[2])continue
     for(const {a,b,c,n} of p.tris){
       if(n[1]>=0)continue
       const v=sub(b,a),u=sub(c,a),det=v[0]*u[2]-u[0]*v[2]
       const l=((x-a[0])*u[2]-(z-a[2])*u[0])/det
       const r=((z-a[2])*v[0]-(x-a[0])*v[2])/det
       if(l<-.000001||r<-.000001||l+r>1.000001)continue
       y=Math.max(y,a[1]+l*v[1]+r*u[1])
     }
   }
   probes++
   return y
 }
 for(let j=0;j<151;j++)for(let i=0;i<67;i++){
   const x=-start-(4.132-start)*(i+.3661)/67,z=z0+(z1-z0)*(j+.6341)/151
   const y=depthAt(x,z)
   if(!(y>=.00599&&y<=level+.00001))issue('open pocket',x,y,z)
 }
 const first=z0+(ice?.237:.082)+.094
 const last=z1-(ice?.237:.091)-.094
 const rows=ice?7:kiln?6:5
 const left=limit+.094,right=(ice?3.941:4.031)-.094
 for(let row=1;row<rows;row++)for(let j=1;j<22;j++){
   const x=j/22
   if(!ice&&kiln&&row===2&&x>.236&&x<.441)continue
   const tip=ice||kiln?0:.183*(1-2*Math.abs(x-.5))
   const z=first+(last-first)*row/rows+tip
   const y=depthAt(-left-x*(right-left),z)
   if(!(Math.abs(y-(ice?.011:.006))<.00001))issue('false throat',row,x,y)
 }
 const prep=prepareWorks(w,false,true)
 let next
 do{next=prep.next()}while(!next.done)
 const {panel}=next.value
 let peak=0
 for(const [a,d] of slices)for(let j=a;j<d;j++){
    if(panel[j*4]!==-2||!Number.isFinite(panel[j*4+1]))issue('shelter',j)
    peak=Math.max(peak,Math.abs(panel[j*4+1]))
 }
 console.log(tag,{z0,z1,area,ceramic,screen,probes,peak,triangles:total,attachments})
 samples+=probes;anchors+=attachments;cases++;fit+=added.length
}
assert.equal(cases,themes.length*2)
console.log({cases,samples,fit,newFaces,anchors,issues:flags.size})
for(const s of [...flags].slice(0,40))console.log(s)
if(flags.size)process.exitCode=1
