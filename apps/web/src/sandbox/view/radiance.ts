import { probeTravel } from '../renderer/probeTravel'
import { needsLandingCapture } from '../renderer/landing'
import { observationProbe } from './observation'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { pipelineOf } from '../light/pipeline'
import type { Scene } from '@babylonjs/core/scene'
import { Vector4 } from '@babylonjs/core/Maths/math.vector'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder'

// Local radiance includes the actual sky, terrain and port. It has no ship,
// HUD or particles, and no sampling of its own target. The covered mesh may
// turn every frame while the world-space cube remains useful between updates.
export function createRadiance(scene:Scene,station:TransformNode){
 const pipeline=pipelineOf(scene)
 if(!pipeline)throw Error('Reflected scenery requires the flight lighting pipeline')
 const {frame}=pipeline
 const engine=scene.getEngine()
 const size=engine.getRenderWidth()>1100?128:64
 const sky=scene.getMeshByName('sky')!
 // Both horizon materials normalise a direction and pin their depth
 // to the far plane. Each 90° face needs only two triangles. At this
 // power-of-two size its pixel centres lie on exact binary fractions
 // instead of crossing the tiny triangles of the main camera sphere.
 const horizon=CreateBox('Reflected horizon',{size:512},scene)
 horizon.isPickable=false
 horizon.alwaysSelectAsActiveMesh=true
 horizon.isVisible=false
 horizon.layerMask=0
 const seen=Vector3.Zero(),now=Vector3.Zero(),travel=probeTravel()
 const focus=Vector3.Zero(),focusAt=Vector3.Zero()
 scene.metadata??={}
 scene.metadata.gravityRadianceTarget='vessel'
 scene.metadata.gravityRadianceOrigin=seen
 const glimpse=new Vector4(),none=new Vector4()
 // A single reflected target and the main four-output pass need separate
 // render pipelines, even when the shader module is shared. Keep the
 // first use of each terrain layout on a different launch fence.
 let prepared=new WeakSet<ShaderMaterial>()
 let staging=false
 function nextMaterial(list:readonly {material:unknown}[]){
   let first:ShaderMaterial|undefined
   for(const {material} of list){
     if(!(material instanceof ShaderMaterial)||material===first||prepared.has(material))continue
     const defines=material.options.defines
     if(!defines.includes('#define TILED')&&!defines.includes('#define CONTACT_GROUND'))continue
     if(first)return first
     first=material
   }
   // The last layout can draw as part of the real cube.
   return undefined
 }
 // Publish only after all six faces have the same viewpoint. Otherwise a
 // half-complete cube reaches even matte surfaces through the mip chain.
 function observation(){
   const {probe,rtt,field}=observationProbe(scene,size)
   const lit=new Set<ShaderMaterial>()
   rtt.onBeforeBindObservable.add(()=>{
     // The camera can have moved to a ringed planet since the last
     // probe. Follow its real sky shader and the anchored probe eye.
     horizon.material=sky.material
     horizon.isVisible=sky.isEnabled()&&sky.isVisible
     horizon.position.copyFrom(probe.position)
     horizon.computeWorldMatrix(true)
     // Setting a missing ShaderMaterial uniform adds it to the material.
     // Only terrain and snow declare this input. Bind each once even if
     // tiles with the same material are far apart in the draw list.
     const sun=.3183/2.9
     glimpse.set(frame.sun.r*sun,frame.sun.g*sun,frame.sun.b*sun,.25*frame.shown)
     for(const m of rtt.renderList??[]){
       const material=m.material
       if(!(material instanceof ShaderMaterial)||lit.has(material)||!material.options.uniforms.includes('glimpse'))continue
       material.setVector4('glimpse',glimpse)
       lit.add(material)
     }
     scene.metadata.portCapture=true
     // A 90 degree face spans 2 / size at its centre. Allow twice that
     // sampling density near the diagonals and on polished surfaces.
     scene.metadata.reflectionGrain=1/size
   })
   rtt.onAfterUnbindObservable.add(()=>{
     horizon.isVisible=false
     for(const material of lit)material.setVector4('glimpse',none)
     lit.clear()
     scene.metadata.portCapture=false
     scene.metadata.reflectionGrain=0
     // Babylon also binds and unbinds for a readiness check. No pixels
     // were rendered then, even though the same callbacks run.
     if(!field.pending&&!scene._viewHistoryIsReadOnly){
       if(field.trial){
         prepared.add(field.trial)
         return
       }
       staging=false
       scene.metadata.gravityRadiance=rtt
       seen.copyFrom(probe.position)
       frame.sky=rtt
     }
   })
   probe.refreshRate=0
   return {probe,rtt,field}
 }
 const a=observation(),b=observation()
 let write=a,warmed=false,last=-Infinity,lastView='',root:TransformNode|undefined
 const off=()=>{
   const i=scene.customRenderTargets.indexOf(write.rtt)
   if(i!==-1)scene.customRenderTargets.splice(i,1)
 }
 const restored=engine.onContextRestoredObservable.add(()=>{
   if(frame.sky===a.rtt||frame.sky===b.rtt)frame.sky=undefined
   delete scene.metadata.gravityRadiance
   prepared=new WeakSet()
   a.field.trial=b.field.trial=undefined
   staging=false
   lastView=''
   last=-Infinity
 })
 // A mesh that reads the capture must never draw into it. Test the
 // metadata flag before touching material or buffer state on city meshes.
 function append(list:AbstractMesh[],root:TransformNode){
   for(const mesh of root.getChildMeshes()){
     if(mesh.metadata?.skipRadiance||!mesh.isVisible||!mesh.isEnabled())continue
     const material=mesh.material
     if(!material||material instanceof StandardMaterial||'terminalSurface' in material||material.pluginManager||
        mesh.isVerticesDataPresent('motorPhase')||material.needAlphaBlendingForMesh(mesh))continue
     list.push(mesh)
   }
 }
 function visible(ground:TransformNode|undefined){
   const list:AbstractMesh[]=[horizon]
   append(list,station)
   if(ground&&ground!==station)append(list,ground)
   return list
 }
 function update(time:number,active:boolean,view:string,ground?:TransformNode,
   followed?:{eye:Vector3;nose:Vector3;range:number},clearance=0){
   scene.metadata.gravityRadianceTarget=active?'vessel':'none'
   if(!active){off();staging=false;lastView='';last=-Infinity;return}
   // The first reflected terrain can trigger a second cold Metal pipeline
   // while the primary ground shader is still compiling. During covered
   // assembly only, let the main camera go first.
   const flags=engine.getRenderingCanvas()?.dataset
   const preparing=flags?.launch==='preparing'
   if(ground&&preparing&&flags.scenery==='loading'){
     off();lastView='';last=-Infinity;return
   }
   if(!warmed&&sky.isReady(true)){warmed=true;last=-Infinity;lastView=''}
   // Capture at the reflective subject. Kestrel is the local origin even
   // when the lens pulls back or swings around it. A roadside follow moves
   // the subject to the tracked craft at the end of the sight line.
   if(followed)followed.nose.scaleToRef(followed.range,focus).addInPlace(followed.eye)
   else focus.setAll(0)
   now.copyFrom(focus)
   if(ground)now.subtractInPlace(ground.position)
   // A new survey can take the very same terrain grid. Its mesh list
   // changes, but the world-space view and the active cube still agree.
   const changed=root!==ground
   const shared=changed&&root&&ground?.metadata?.inheritedTileRoot===root.uniqueId
   const reset=staging||!warmed||!scene.metadata.gravityRadiance||lastView!==view||(changed&&!shared)||needsLandingCapture(ground)
   const {jump:instant,period}=travel(time,now,clearance,reset)
   root=ground
   lastView=view
   // The adapter holds one eye in terrain coordinates. The geometry
   // under that eye is live: a parent can retire and four new children
   // become visible between pairs. Reuse the anchor and update the list.
   if(!instant&&write.field.pending){
     write.probe.renderList=visible(ground)
     return
   }
   const moved=Vector3.DistanceSquared(focusAt,focus)>50*50
   if(!instant&&!shared&&!moved&&Math.abs(time-last)<=(ground?period:.8))return
   if(scene.metadata.gravityRadiance===write.rtt){
     off()
     write=write===a?b:a
   }
   if(!scene.customRenderTargets.includes(write.rtt))scene.customRenderTargets.push(write.rtt)
   focusAt.copyFrom(focus)
   write.probe.position.copyFrom(focusAt)
   write.field.instant=instant
   write.field.pending=false
   const list=visible(ground)
   const trial=write.field.trial=ground&&preparing?nextMaterial(list):undefined
   if(trial)staging=true
   // A trial can touch only the back cube. The following complete
   // observation redraws all six faces before the launch cover lifts.
   write.probe.renderList=trial?list.filter(m=>m.material===trial):list
   write.rtt.resetRefreshCounter()
   last=time
 }
 return {update,get staging(){return staging},dispose(){
   off()
   restored.remove()
   if(frame.sky===a.rtt||frame.sky===b.rtt)frame.sky=undefined
   delete scene.metadata.gravityRadiance
   delete scene.metadata.gravityRadianceOrigin
   delete scene.metadata.portCapture
   delete scene.metadata.reflectionGrain
   delete scene.metadata.gravityRadianceTarget
   a.probe.dispose()
   b.probe.dispose()
   horizon.dispose()
 }}
}
