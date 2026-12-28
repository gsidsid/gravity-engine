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
 if(key==='flood')flood(w,theme,lod)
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
 const name=(['span','underpass','flood'].includes(key)?'Expressway ':'Interurban A1 ')+(gate?'':'street lantern ')+key+'/'+lod
 const buffers={position,portFace,normal:norm,color:tint}
 const mesh={name:'Urban • '+name,getVerticesData:k=>buffers[k],getIndices:()=>idx,
   setVerticesData(k,a){buffers[k]=a},updateVerticesData(k,a){buffers[k]=a},
   onDisposeObservable:{addOnce(){}}}
 const lamps=sources(mesh,w.lamps)
 const data=new Float32Array(16)
 data[0]=data[5]=data[10]=data[15]=1
 return {model:{key:name,count:16,mesh,data,sources:lamps},gate,count:lamps.length/EMBER}
}
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
export {themes,pipe,build,streetLighting,roadSwitch,fall,Vector3}
