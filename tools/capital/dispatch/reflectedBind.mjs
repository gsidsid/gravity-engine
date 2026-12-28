// Hosted Node 24. No WebGL context or renderer. Publish the pipeline's
// own private WeakMap as an additional named export in this process only.
// The lookup, scene binding and observer disposal are the real modules.
import {registerHooks} from 'node:module'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const pipelineURL=new URL('../../../apps/web/src/sandbox/light/pipeline.ts',import.meta.url)
const hook=registerHooks({
  load(url,context,next){
    if(url!==pipelineURL.href)return next(url,context)
    const source=readFileSync(pipelineURL,'utf8')
    assert.match(source,/const pipelines = new WeakMap<Scene, Pipeline>/)
    return {shortCircuit:true,format:'module-typescript',source:source+'\nexport { pipelines as framesForBinding }\n'}
  }
})
const {library}=await import('../terrace/load.mjs')
const {contact}=await library('../urban/daylight/contact.ts')
const {framesForBinding,pipelineOf}=await import(pipelineURL)
hook.deregister()
let live=0
const observers={add(){
  live++
  return {remove(){live--}}
}}
const engine={onContextRestoredObservable:observers}
function setup(){
  const scene={getEngine:()=>engine,onBeforeDrawPhaseObservable:observers}
  const m=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]
  const root={getScene:()=>scene,getWorldMatrix:()=>({m})}
  const shader=contact(root,{x:0,y:1,z:0})
  const sample=gain=>{
    const data={}
    shader.bind({setTexture(){},updateFloat4:(key,...row)=>{data[key]=row}},null)
    assert.deepEqual(data.citySun,[0,1,0,gain])
    assert.deepEqual(data.cityFrame,[1,0,0,1])
  }
  return {scene,sample,remove:shader.dispose}
}
const a=setup(),b=setup()
assert.equal(live,4)
a.sample(1)
b.sample(1)
const frame={kindled:24**.6}
framesForBinding.set(a.scene,{frame})
assert.equal(pipelineOf(a.scene).frame,frame)
a.sample(frame.kindled)
b.sample(1)
framesForBinding.set(b.scene,{frame:{kindled:2.763}})
frame.kindled=1.382
b.sample(2.763)
a.sample(1.382)
framesForBinding.delete(a.scene)
a.sample(1)
b.sample(2.763)
a.remove()
b.remove()
assert.equal(live,0)
console.log('Two independent scene bindings, eight updates, zero remaining observers')
