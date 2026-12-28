// Narrow photometry regression, including the CLOTH panel in the Frost capture.
// Decode real indexed Works surfaces using the shipped light harvester.
import {readFileSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import assert from 'node:assert/strict'
import {Works,library,root} from '../terrace/load.mjs'
const {Kindling,EMBER,candelaOf}=await library('../light/embers.ts')
const {appendSignLights}=await library('companies/spectrum.ts')
const {loading}=await library('tenants/receiving.ts')
const {cityKit}=await library()
const script=readFileSync(new URL('urban/illuminance.ts',root),'utf8')
const source=stripTypeScriptTypes(script.slice(script.indexOf('export function sources'),script.indexOf('type Point=')).replace('export function','function'))
function read(input) {
  return Function('appendSignLights','Kindling','EMBER','candelaOf',input+';return sources')(appendSignLights,Kindling,EMBER,candelaOf)
}
const harvest=read(source)
const baseline=read(source.replace('Math.max(panelFloor,bright[i+7])','bright[i+7]').replace('mode<0?panelFloor:.12','.12'))
const regimes=['alpine','badlands','ice']
const make=(w,name)=>{
 const {pos:position,idx,finish,norm:normal,tint:color,uv}=w.g
 const portFace=new Float32Array(position.length*4/3)
 for(let i=0;i<position.length/3;i++){portFace[4*i+2]=finish[2*i+1];portFace[4*i+3]=finish[2*i]}
 const data={position,normal,portFace,color,uv}
 return {name,getVerticesData:k=>data[k],getIndices:()=>idx}
}
for(const theme of regimes){
 let sources=0,lights=0,corrected=0,markers=0,problem=0
 const sample=(w,name)=>{
    const mesh=make(w,name)
    const b=baseline(mesh,w.lamps),v=harvest(mesh,w.lamps)
    if(!b){assert.equal(v,undefined);return}
    assert.equal(v.length,b.length)
    sources++
    for(let j=0;j<v.length;j+=EMBER){
      for(let k=0;k<EMBER;k++){
        assert(Number.isFinite(v[j+k]))
        if(k!==7)assert.equal(v[j+k],b[j+k],name+' changed power, position, colour or direction')
      }
      lights++
      const old=b[j+7],size=v[j+7]
      if(old===size) { if(size<.13)markers++;continue }
      assert(old<.131&&size>=.13&&size<.132)
      if(old<.13){
        corrected++
        if(name==='shopfront-stitch-loft'&&v[j+1]>2.1)problem++
      }
    }
 }
 for(const id of ['shopfront-stitch-loft','shopfront-leaf-press','shopfront-survey-yard','shopfront-ember-flatbread','shopfront-grain-mill','shopfront-shard-kiln'])for(const mode of [1,2]){
  const w=new Works();loading(w,theme,id,mode);sample(w,id)
 }
 for(const p of cityKit){
   if(!p.themes.includes(theme)||!['kiosk','daily-life','street-furniture','shopfront'].includes(p.category))continue
   const w=new Works();p.draw(w,theme,true);sample(w,p.id)
 }
 const points=new Works()
 for(let j=0;j<4;j++)points.lamp([j*3,1,0],0xd27e4a,1.9,[0,1,2,-1][j])
 const data=harvest(make(points,'markers'),points.lamps)
 assert.deepEqual([0,1,2,3].map(i=>data[i*EMBER+7]<.13),[true,true,true,false])
 assert(problem>=1&&corrected>=10)
 console.log({theme,sources,lights,corrected,markers,problem})
}
