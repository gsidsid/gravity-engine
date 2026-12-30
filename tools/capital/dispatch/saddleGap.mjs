// Hosted only. THEMES=alpine node tools/capital/dispatch/saddleGap.mjs
// Measure the production source -> survey -> direct lighting loop with
// no GL resources. Move the observer, turn the road, then cross dawn.
import {readFileSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {lanePools}=await library('roadlights/spill.ts')
const {Kindling,EMBER,placeEmbers,candelaOf}=await library('../light/embers.ts')
const {flood}=await library('roadlights/heads.ts')
const {control}=await library('interline/customs/index.ts')
const {spanLight}=await library('roadlights/mast.ts')
const {motorpost}=await library('interline/motorpost.ts')
const {roadSwitch}=await library('roadlights/switch.ts')
const {Vector3}=await import('../../../apps/web/node_modules/@babylonjs/core/Maths/math.vector.js')
const script=readFileSync(new URL('urban/illuminance.ts',root),'utf8')
const source=stripTypeScriptTypes(script.slice(script.indexOf('export function sources')).replaceAll('export ',''))
const pipe={lamps:new Set(),haze:{local:new Set(),active:true,pools:true}}
const fall=x=>x*x/12742000
const {appendSignLights}=await library('companies/spectrum.ts')
const {sources,streetLighting}=Function('appendSignLights','Vector3','Kindling','EMBER','placeEmbers','candelaOf','pipelineOf','lanePools','fall',source+';return {sources,streetLighting}')(appendSignLights,Vector3,Kindling,EMBER,placeEmbers,candelaOf,()=>pipe,lanePools,fall)
function build(theme,key,lod){
 const w=new Works()
 if(key==='local')lantern(w,theme,lod)
 else if(key==='flood')flood(w,theme,lod)
 else if(key==='security'||key==='toll')control(w,theme,lod,key)
 else if(key==='mast'||key==='route')motorpost(w,theme,lod,key==='route')
 else spanLight(w,theme,lod,key==='underpass')
 const {pos:position,idx,finish,normal:n, norm,color:c,tint}=w.g
 const portFace=new Float32Array(position.length*4/3)
 for(let i=0;i<position.length/3;i++){
   portFace[4*i+2]=finish[2*i+1]
   portFace[4*i+3]=finish[2*i]
 }
 const gate=['toll','security'].includes(key)
 const name=key==='local'?'fixture street lantern':(['span','underpass','flood'].includes(key)?'Expressway ':'Interurban A1 ')+(gate?'':'street lantern ')+key+'/'+lod
 const buffers={position,portFace,normal:norm,color:tint}
 const mesh={name:'Urban • '+name,getVerticesData:k=>buffers[k],getIndices:()=>idx,
   setVerticesData(k,a){buffers[k]=a},updateVerticesData(k,a){buffers[k]=a},
   onDisposeObservable:{addOnce(){}}}
 const lamps=sources(mesh,w.lamps)
 const data=new Float32Array(16)
 data[0]=data[5]=data[10]=data[15]=1
 return {model:{key:name,count:16,mesh,data,sources:lamps},gate,count:lamps.length/EMBER}
}

import assert from 'node:assert/strict'
const {light}=await library('../light/lamps.ts')
const {lantern}=await library('../urban/lantern.ts')
const flakes=readFileSync(new URL('light/flakes.ts',root),'utf8')
assert.match(flakes,/reach=lampFrom\[i\]\.w;\s*float window=max\(0\.,1\.-l2\*l2\/\(reach\*reach\*reach\*reach\)\);/)
assert(!flakes.includes('pow(reach'))
const request=()=>({from:new Vector3(),to:new Vector3(),radius:0,reach:0,color:[0,0,0]})
const eye=new Vector3(-3,13.7,1.19)
let split=0,ordinary=0,reused=0,rejected=0,weather=0
const ident=[1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]
const banks=lanePools(),store=[request(),request(),request(),request()]
function upload(q,flag){
   const rows={}
   const effect={
     setFloat(key,x){rows[key]=x;return this},
     setFloatArray4(key,v){rows[key]=Array.from(v.slice(0,4));return this},
     setFloatArray3(key,v){rows[key]=Array.from(v.slice(0,3));return this},
   }
   assert(q.color.some(v=>v>.001)&&q.reach>0)
   light(effect,[q],eye)
   assert.equal(rows.lamps,1)
   const f=x=>Math.fround(x)
   assert.deepEqual(rows.lampFrom,[...q.from.asArray(),q.reach*(flag?-1:1)].map(f))
   assert.deepEqual(rows.lampTo,[...q.to.asArray(),q.shielded?-q.radius:q.radius].map(f))
   assert.deepEqual(rows.lampColor,q.color.map(f))
   const old=f(q.reach),actual=rows.lampFrom[3]
   for(const l2 of [1,7,10.5,23.5,337,2748]) {
     const response=r=>Math.max(0,1-f(f(l2*l2)/f(f(f(r*r)*r)*r)))
     assert.equal(response(actual),response(old))
     weather++
   }
}
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
 for(const key of ['span','underpass','route','mast','flood','toll','security','local']){
   const special=['span','underpass'].includes(key)
   for(const lod of [0,1,2]){
     const {model}=build(theme,key,lod)
     let runs=0
     for(const angle of [0,.693,1.563,3.278])for(const stretch of [.68,.937,1]){
       const c=Math.cos(angle),s=Math.sin(angle)
       const posed=[c,0,-s,0, 0,1,0,0, s*stretch,0,c*stretch,0, 4012.25,432,-9967.511,1]
       const out=[]
       placeEmbers(model.sources,posed,0,out)
       const rows=Float32Array.from(out),origin={x:4012.7,y:446,z:-9966.117}
       const n=rows.length/EMBER
       banks.survey(rows,n,origin)
       const count=banks.light(store,ident,0,-.37,true)
       if(special)assert.equal(count,1,theme+'/'+key+' missing split')
       for(const lamp of store.slice(0,count)){
         assert.equal(lamp.splitMedian,special,theme+'/'+key+' '+stretch+' '+angle)
         upload(lamp,special)
         if(special)split++;else ordinary++
       }
       if(special){
         // A missing lamp, a similarly wide unrelated strip, and a
         // transverse flood bank must never pick up a median mask.
         assert.equal(n,6)
         const subset=rows.slice(EMBER)
         const moved=rows.slice()
         moved[0]+=.375*s;moved[2]+=.375*c
         const lateral=rows.map((x,i)=>i%EMBER===11?-2:x)
         for(const invalid of [subset,moved,lateral]){
           banks.survey(invalid,invalid.length/EMBER,origin)
           banks.light(store,ident,0,-.5,false)
           assert(!store.some(q=>q.splitMedian))
           rejected++
         }
         banks.survey(rows,n,origin)
         banks.light(store,ident,0,-.2,false)
         assert(store[0].splitMedian)
         assert.equal(banks.light(store,ident,0,.3,true),0)
         assert(!store.some(q=>q.splitMedian))
         reused++
       }
       runs++
     }
     console.log({theme,key,lod,runs})
   }
 }
}
for(const hood of [false,true])for(const size of [1,6.7,19.88,20.42,33.7]){
 const ordinaryLamp={...request(),from:new Vector3(0,17.18,0),to:new Vector3(0,17.18,size),
   shielded:hood,radius:.73,reach:49.9,color:[10,10,40]}
 upload(ordinaryLamp,false)
 ordinary++
}
assert(split>=72&&ordinary>=48&&reused===split&&rejected===3*split)
console.log({split,ordinary,reused,rejected,weather})
