// Measure the production source -> survey -> direct lighting loop with
// no GL resources. Move the observer, turn the road, then cross dawn.
import {readFileSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {lanePools}=await library('roadlights/spill.ts')
const {Kindling,EMBER,placeEmbers,candelaOf}=await library('../light/embers.ts')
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
 if(key==='security'||key==='toll')control(w,theme,lod,key)
 else if(key==='mast'||key==='route')motorpost(w,theme,lod,key==='route')
 else spanLight(w,theme,lod,key==='underpass')
 const {pos:position,idx,finish,normal:n, norm,color:c,tint}=w.g
 const portFace=new Float32Array(position.length*4/3)
 for(let i=0;i<position.length/3;i++){
   portFace[4*i+2]=finish[2*i+1]
   portFace[4*i+3]=finish[2*i]
 }
 const gate=['toll','security'].includes(key)
 const name=(['span','underpass'].includes(key)?'Expressway ':'Interurban A1 ')+(gate?'':'street lantern ')+key+'/'+lod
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
let tests=0
for(const theme of themes)for(const key of ['span','underpass','route','mast','toll','security'])for(const lod of [0,1,2]){
 const {model,gate,count}=build(theme,key,lod),sw=roadSwitch()
 sw.install(model)
 const eye={x:1.6,y:2.1,z:4.5}
 let min=Infinity,max=0
 for(const angle of [0,1.545,3.21]){
  const r=Math.cos(angle),s=Math.sin(angle)
  const m=[r,0,-s,0, 0,1,0,0, s,0,r,0, 9018,12,6201,1]
  let dispose
  const road=streetLighting({getScene(){},onDisposeObservable:{addOnce:f=>dispose=f},computeWorldMatrix:()=>({m})})
  const cycle=sun=>{sw.update(sun);road.survey([model],eye);road.update(sun)}
  cycle(-.24)
  const slot=[...pipe.haze.local][0],lights=[...pipe.lamps].filter(q=>q.reach)
  const label=theme+'/'+key+'/'+lod
  if(!lights.length||slot.count===0||slot.count>count)throw Error(label+' no sources')
  const strips=lights.filter(l=>l.to.subtract(l.from).length()>6)
  if(!strips.length||!gate&&strips.length!==1)throw Error(label+' incomplete bars '+strips.length+' '+JSON.stringify(lights))
  const y=slot.data[1]
  for(let n=0;n<4;n++)road.update(-.24)
  if(slot.data[1]!==y)throw Error(label+' cumulative fall')
  for(const lamp of strips){
    for(const v of [lamp.from,lamp.to]){
      const level=v.y+fall(Math.hypot(v.x,v.z))-m[13]
      if(!(level>4.2&&level<25.8))throw Error(label+' height '+level)
    }
  }
  if(!gate){
   const cross=key==='underpass'||key==='span'
   const Y=model.sources[1]
   const lamp=strips[0]
   for(const z of (cross?[2.48,6.135,9.987]:[4.5,9.9]).flatMap(v=>[v,-v])){
    const x=m[12]+z*s,p=m[14]+z*r
    const point=new Vector3(x,m[13]-fall(Math.hypot(x,p)),p)
    const edge=lamp.to.subtract(lamp.from),w=point.subtract(lamp.from)
    const t=Vector3.Dot(edge,w)/edge.lengthSquared()
    if(t<0||t>1)throw Error(label+' outside bar')
    const v=edge.scale(t).subtract(w),d=v.length()
    const facing=v.y/d
    const gain=(1-(d/lamp.reach)**4)**2/(d*d+lamp.radius*lamp.radius+.5*d*edge.length())
    const lit=gain*facing*(lamp.color[0]*.2126+lamp.color[1]*.7152+lamp.color[2]*.0722)
    if(!(d<lamp.reach&&Math.abs(d-Y)<.03&&lit>.18&&lit<8.5))throw Error(label+' response '+[z,t,d,Y,lit,lamp.reach])
    min=Math.min(min,lit);max=Math.max(max,lit)
   }
   cycle(.13)
   // Direction signs keep their own panels at noon. All overhead
   // apertures and the corresponding width of light must disappear.
   const overhead=slot.data.subarray(0,slot.count*EMBER).some((v,i)=>i%EMBER===11&&v<0)
   if(overhead||[...pipe.lamps].some(l=>l.reach&&l.to.subtract(l.from).length()>6))throw Error(label+' on in daylight')
   if(key!=='route'&&slot.count)throw Error(label+' residual light')
   if(key==='route'&&(!slot.count||slot.count>count-4))throw Error(label+' missing route indication')
  }
  dispose()
  if(pipe.haze.local.size||pipe.lamps.size)throw Error(label+' stale lamps')
  tests++
 }
 if(!lod)console.log(theme,key,count,'sources',gate?'open':min.toFixed(3)+'–'+max.toFixed(3))
}
console.log('verified',tests)
