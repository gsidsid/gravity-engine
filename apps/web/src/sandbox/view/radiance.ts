import { probeTravel } from '../renderer/probeTravel'
import { probeCadence } from '../renderer/probeCadence'
import { needsLandingCapture } from '../renderer/landing'
import type { tileWarm } from '../renderer/tileWarm'
import { ReflectionProbe } from '@babylonjs/core/Probes/reflectionProbe'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { pipelineOf } from '../light/pipeline'
import type { Scene } from '@babylonjs/core/scene'
import { Vector4 } from '@babylonjs/core/Maths/math.vector'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder'

// Local radiance includes the actual sky, terrain and port. It has no ship,
// HUD or particles, and no sampling of its own target. The covered mesh may
// turn every frame while the world-space cube remains useful between updates.
export function createRadiance(scene:Scene,station:TransformNode,mode:'classic'|'fast'|'paced'='fast',tiles?:ReturnType<typeof tileWarm>){
 const engine=scene.getEngine()
 if(engine.version<2)return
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
 const cadence=mode==='classic'?undefined:probeCadence(mode==='paced')
 const focusAt=Vector3.Zero()
 scene.metadata??={}
 scene.metadata.gravityRadianceTarget='vessel'
 scene.metadata.gravityRadianceOrigin=seen
 const glimpse=new Vector4(),none=new Vector4()
 // A single reflected target and the main four-output pass need separate
 // Metal pipelines, even when the WebGL program already linked. Keep the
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
 let retry=false
 function observation(){
   const probe=new ReflectionProbe('Forward observation',size,scene,true,false,false)
   const rtt=probe.cubeTexture
   const field={origin:probe.position,pending:false,instant:true,trial:undefined as ShaderMaterial|undefined}
   let finish: (()=>boolean)|undefined
   rtt.metadata={...rtt.metadata,observation:field}
   const light=(v:Vector4)=>{
     let prior
     for(const m of rtt.renderList??[]){
       const material=m.material
       if(material!==prior&&material instanceof ShaderMaterial)material.setVector4('glimpse',v)
       prior=material
     }
   }
   rtt.onBeforeBindObservable.add(()=>{
     finish=tiles?.capture(rtt)
     // The camera can have moved to a ringed planet since the last
     // probe. Follow its real sky shader and the anchored probe eye.
     horizon.material=sky.material
     horizon.isVisible=sky.isEnabled()&&sky.isVisible
     horizon.position.copyFrom(probe.position)
     horizon.computeWorldMatrix(true)
     const frame=pipelineOf(scene)?.frame
     if(frame){
       const sun=.3183/2.9
       light(glimpse.set(frame.sun.r*sun,frame.sun.g*sun,frame.sun.b*sun,.25*frame.shown))
     }
     scene.metadata.portCapture=true
     // A 90 degree face spans 2 / size at its centre. Allow twice that
     // sampling density near the diagonals and on polished surfaces.
     scene.metadata.reflectionGrain=1/size
   })
   rtt.onAfterUnbindObservable.add(()=>{
     horizon.isVisible=false
     light(none)
     scene.metadata.portCapture=false
     scene.metadata.reflectionGrain=0
     if(finish?.()){
       // Keep the published cube intact. A shortened face or an
       // unready tile requires a complete replacement from one eye.
       field.pending=false
       retry=true
       return
     }
     // Babylon also binds and unbinds for a readiness check. No pixels
     // were rendered then, even though the same callbacks run.
     if(!field.pending&&!scene._viewHistoryIsReadOnly){
       if(field.trial){
         prepared.add(field.trial)
         return
       }
       staging=false
       cadence?.complete()
       scene.metadata.gravityRadiance=rtt
       seen.copyFrom(probe.position)
       const frame=pipelineOf(scene)?.frame
       if(frame)frame.sky=rtt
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
   delete scene.metadata.gravityRadiance
   prepared=new WeakSet()
   a.field.trial=b.field.trial=undefined
   staging=false
   lastView=''
   last=-Infinity
 })
 function visible(ground:TransformNode|undefined,lumen:boolean){
   const meshes=[...station.getChildMeshes(),...ground?.getChildMeshes()??[]]
   // A mesh that reads the capture must never draw into it.
   return [horizon,...meshes.filter(m=>(!lumen||!m.material?.pluginManager)&&!(lumen&&m.material instanceof StandardMaterial)&&!m.metadata?.skipRadiance&&!m.isVerticesDataPresent('motorPhase')&&m.isEnabled()&&m.isVisible&&m.material&&!m.material.needAlphaBlendingForMesh(m))]
 }
 function update(time:number,active:boolean,view:string,ground?:TransformNode,focus?:Vector3,clearance=0,safe=false){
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
   if(focus)now.copyFrom(focus)
   else now.setAll(0)
   if(ground)now.subtractInPlace(ground.position)
   // A new survey can take the very same terrain grid. Its mesh list
   // changes, but the world-space view and the active cube still agree.
   const changed=root!==ground
   const shared=changed&&root&&ground?.metadata?.inheritedTileRoot===root.uniqueId
   const reset=retry||staging||!warmed||!scene.metadata.gravityRadiance||lastView!==view||(changed&&!shared)||needsLandingCapture(ground)
   retry=false
   const {jump:instant,period}=travel(time,now,clearance,reset)
   root=ground
   lastView=view
   const lumen=!!pipelineOf(scene)
   // An inherited grid keeps the world-space eye. Refresh its mesh list
   // even within the ordinary interval, without treating it as a teleport.
   const moved=!!shared||(focus?Vector3.DistanceSquared(focusAt,focus)>(lumen?50*50:8*8):focusAt.lengthSquared()>0)
   const pending=write.field.pending,due=Math.abs(time-last)>(ground?period:.8)
   // Babylon re-arms a render-once target when a mesh isn't ready. A
   // "hold" would still redraw it in place, using the old mesh list.
   // Refresh into the back cube at the current eye on a long stride.
   const rearmed=scene.metadata.gravityRadiance===write.rtt&&write.rtt.currentRefreshId===-1
   const action=cadence?.step({time,eye:now,clearance,safe:safe&&!rearmed,reset,jump:instant,moved,pending,due})
   if(action? action==='wait' : !instant&&(pending||(!moved&&!due))){
     // Keep the anchored eye but include children activated between pairs.
     if(pending)write.probe.renderList=visible(ground,lumen)
     return
   }
   if(scene.metadata.gravityRadiance===write.rtt){
     off()
     write=write===a?b:a
   }
   if(!scene.customRenderTargets.includes(write.rtt))scene.customRenderTargets.push(write.rtt)
   if(focus)focusAt.copyFrom(focus)
   else focusAt.setAll(0)
   write.probe.position.copyFrom(focusAt)
   write.field.instant=action?action==='full':instant
   write.field.pending=false
   const list=visible(ground,lumen)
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
