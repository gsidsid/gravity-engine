// Run one physical prototype through Works and the actual source
// extraction function. The Babylon scene pipeline is not instantiated.
import {Works,library,root} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
import {readFileSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import assert from 'node:assert/strict'
const {spanLight}=await library('roadlights/mast.ts')
const {flood}=await library('roadlights/heads.ts')
const {high,low}=await library('roadlights/survey.ts')
const {roadSwitch}=await library('roadlights/switch.ts')
const {lantern}=await library('../urban/lantern.ts')
const {Kindling,EMBER,placeEmbers,candelaOf}=await library('../light/embers.ts')
const illum=readFileSync(new URL('urban/illuminance.ts',root),'utf8')
const text=illum.slice(illum.indexOf('export function sources'),illum.indexOf('type Point=')).replace('export ','')
const sources=Function('Kindling','EMBER','placeEmbers','candelaOf',stripTypeScriptTypes(text)+';return sources')(Kindling,EMBER,placeEmbers,candelaOf)
const [kind='span',theme='badlands',modes='012']=process.argv.slice(2)
const run=kind==='street'?lantern:kind==='flood'?flood:(w,t,l)=>spanLight(w,t,l,kind==='underpass')
for(const char of modes){
 const lod=+char,w=new Works(),g=w.g,done=capture(w)
 run(w,theme,lod)
 const parts=done(),dups=new Set(),issues=kind==='street'?[]:skins(g,parts)
 if(kind!=='street')for(const group of islands(g,parts)){
   const a=group[0]
   issues.push('island '+group.length+' '+a.method+' '+a.low.map((x,i)=>((x+a.high[i])*.5).toFixed(3)))
 }
 const p=g.pos,n=g.norm
 const peak=kind==='underpass'?low:high
 assert(p.every(Number.isFinite)&&n.every(Number.isFinite)&&g.finish.every(Number.isFinite))
 const portFace=new Float32Array(p.length*4/3)
 for(let i=0;i<p.length;i+=3){
   const [x,y,z]=p.slice(i,i+3)
   const at=i*4/3
   portFace[at+2]=g.finish[2*i/3+1]
   portFace[at+3]=g.finish[2*i/3]
   if(kind==='street')continue
   const ok=kind==='flood'?(Math.abs(x)<3.4&&Math.abs(z)<3.2&&y<13&&y>10.6):
     y>=1.02&&y<=peak&&Math.abs(x)<=(y<peak-2.74?.54:1.98)&&Math.abs(z)<=(y<peak-2.74?.22:7.95)
   if(!ok)issues.push('bounds '+[x,y,z])
 }
 for(let i=0;i<g.idx.length;i+=3){
   const [a,b,c]=g.idx.slice(i,i+3).map(j=>j*3)
   const vec=(u,v)=>[0,1,2].map(k=>p[u+k]-p[v+k])
   const [x,y,z]=vec(b,a),[q,r,s]=vec(c,a)
   const normal=[y*s-z*r,z*q-x*s,x*r-y*q]
   if(!(normal.reduce((sum,d,j)=>sum+d*(n[a+j]+n[b+j]+n[c+j]),0)<-1e-11))issues.push('winding '+i/3)
   const key=[a,b,c].map(k=>p.slice(k,k+3).map(v=>Math.round(v*1e6)).join(',')).sort().join('/')
   if(dups.has(key))issues.push('repeated '+i/3)
   dups.add(key)
 }
 let close
 const data={position:p,normal:n,color:g.tint,portFace}
 const key=kind==='street'?['civic silhouette','fixture','hardware'][lod]+' street lantern':'Expressway street lantern '+kind+'/'+lod
 const mesh={name:'Urban • '+key,getVerticesData:k=>data[k],getIndices:()=>g.idx,
    setVerticesData(k,a,mutable,stride){assert(mutable&&stride===4);data[k]=a},
    updateVerticesData(k,a){data[k]=a},onDisposeObservable:{addOnce(cb){close=cb}}}
 const light=roadSwitch()
 const shape={key,mesh,sources:sources(mesh,w.lamps)}
 const full=shape.sources.length/EMBER
 assert.equal(full,kind==='street'||kind==='flood'?3:4)
 const illumCount=()=>data.portFace.reduce((s,v,i)=>s+Number(i%4===2&&v===70),0)
 light.install(shape)
 assert.equal(illumCount(),0)
 assert(!shape.sources)
 assert(!light.update(.94))
 assert(light.update(-.19))
 assert.equal(illumCount(),4*full)
 assert.equal(shape.sources.length,full*EMBER)
 assert(!light.update(-.002))
 assert(light.update(.001))
 assert.equal(illumCount(),0)
 assert(!shape.sources)
 close()
 assert(!light.update(-.6))
 if(process.env.PLATE){
   const {inspect}=await import('../terrace/materials.mjs')
   const {createRequire}=await import('node:module')
   const sharp=createRequire(new URL('../../../apps/web/package.json',import.meta.url))('sharp')
   sharp.concurrency(1)
   const width=420,height=378
   await sharp(inspect(g,width,height,-59,-17),{raw:{width,height,channels:3}}).png().toFile([kind,theme,lod].join('-')+'.png')
 }
 console.log(kind,theme,lod,g.idx.length/3+' tris',full+' lenses',issues.length+' issues',issues.slice(0,4))
 if(issues.length)process.exitCode=1
}
