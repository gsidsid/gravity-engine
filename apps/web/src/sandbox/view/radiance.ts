import { ReflectionProbe } from '@babylonjs/core/Probes/reflectionProbe'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { pipelineOf } from '../light/pipeline'
import type { Scene } from '@babylonjs/core/scene'
import { Vector4 } from '@babylonjs/core/Maths/math.vector'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'

// Local radiance includes the actual sky, terrain and port. It has no ship,
// HUD or particles, and no sampling of its own target. The covered mesh may
// turn every frame while the world-space cube remains useful between updates.
export function createRadiance(scene:Scene,station:TransformNode){
 const engine=scene.getEngine()
 if(engine.version<2)return
 const size=engine.getRenderWidth()>1100?128:64
 const probe=new ReflectionProbe('Forward observation',size,scene,true,false,false)
 const sky=scene.getMeshByName('sky')!
 const rtt=probe.cubeTexture,position=new Vector3()
 scene.metadata??={}
 scene.metadata.gravityRadianceTarget='vessel'
 scene.metadata.gravityRadianceOrigin=probe.position
 // The visible skydome follows the camera. It must instead be centred on
 // the vehicle during all six faces or the horizon would swim in the glass.
 const glimpse=new Vector4(),none=new Vector4()
 // The ground hands itself to the light stage unlit, but this picture needs it lit.
 const light=(v:Vector4)=>{for(const m of rtt.renderList??[])if(m.material instanceof ShaderMaterial)m.material.setVector4('glimpse',v)}
 rtt.onBeforeBindObservable.add(()=>{
    const frame=pipelineOf(scene)?.frame
    if(frame){
     const sun=.3183/2.9 // the light stage multiplies this picture by its skyGain
     light(glimpse.set(frame.sun.r*sun,frame.sun.g*sun,frame.sun.b*sun,.25*frame.shown))
    }
    scene.metadata.portCapture=true
    position.copyFrom(sky.position)
    sky.position.copyFrom(probe.position);sky.computeWorldMatrix(true)
 })
 rtt.onAfterUnbindObservable.add(()=>{
    light(none)
    scene.metadata.portCapture=false
    sky.position.copyFrom(position);sky.computeWorldMatrix(true)
    scene.metadata.gravityRadiance=rtt
 })
 probe.refreshRate=0
 // All six sides together draw the whole ground six times. In one frame that
 // took a slow graphics card several seconds, so a new picture is drawn one side
 // per frame. Only the first comes whole, because there is none to show before it.
 const sides=6
 let side=sides,whole=true
 const target=rtt as unknown as {_renderToTarget(face:number,...rest:unknown[]):void}
 const drawSide=target._renderToTarget.bind(rtt)
 target._renderToTarget=(face,...rest)=>{if(whole||face===side)drawSide(face,...rest)}
 let warmed=false,last=-Infinity,lastView='',root:TransformNode|undefined
 const off=()=>{const i=scene.customRenderTargets.indexOf(rtt);if(i!==-1)scene.customRenderTargets.splice(i,1)}
 function update(time:number,active:boolean,view:string,ground?:TransformNode,focus?:Vector3){
   scene.metadata.gravityRadianceTarget=active?'vessel':'none'
   if(!active){off();lastView='';return}
   if(!warmed&&sky.isReady(true)){warmed=true;last=-Infinity}
   if(lastView!==view||root!==ground){
     root=ground;lastView=view;last=-Infinity
     if(!scene.customRenderTargets.includes(rtt))scene.customRenderTargets.push(rtt)
   }
   // The light stage reads the sky from it alone, so a coarser step is enough.
   const lumen=!!pipelineOf(scene)
   // The same probe can ride the observer target. Following an apron or
   // airborne vehicle no longer reflects a sky several kilometres away.
   const moved=focus?Vector3.DistanceSquared(probe.position,focus)>(lumen?50*50:8*8):probe.position.lengthSquared()>0
   // Throttle cube capture independently from direct and specular lighting.
   // A time jump, payload or camera change invalidates the previous capture.
   // A picture that has begun is finished first, or a sun that moves fast would
   // leave its last sides undrawn.
   if(side<sides-1)side++
   else if(!warmed||moved||Math.abs(time-last)>(ground?.25:.8)||!scene.metadata.gravityRadiance){
     // The sample origin is the last capture, not the live eye. Updating
     // it every frame would lose cumulative movement while time is paused.
     if(focus)probe.position.copyFrom(focus)
     else probe.position.setAll(0)
     whole=!scene.metadata.gravityRadiance
     side=whole?sides:0
     last=time
   }else return
   // Tiles come and go between two sides, so each has its own list.
   const meshes=[...station.getChildMeshes(),...ground?.getChildMeshes()??[]]
   // A mesh that reads the capture must never draw into it.
   probe.renderList=[sky,...meshes.filter(m=>(!lumen||!m.material?.pluginManager)&&!(lumen&&m.material instanceof StandardMaterial)&&!m.metadata?.skipRadiance&&!m.isVerticesDataPresent('motorPhase')&&m.isEnabled()&&m.isVisible&&m.material&&!m.material.needAlphaBlendingForMesh(m))]
   rtt.resetRefreshCounter()
 }
 return {update,dispose(){off();delete scene.metadata.gravityRadiance;delete scene.metadata.gravityRadianceOrigin;delete scene.metadata.portCapture;delete scene.metadata.gravityRadianceTarget;probe.dispose()}}
}
