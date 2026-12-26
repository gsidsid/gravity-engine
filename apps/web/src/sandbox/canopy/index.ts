import type {Camera} from '@babylonjs/core/Cameras/camera'
import {Effect} from '@babylonjs/core/Materials/effect'
import {Texture} from '@babylonjs/core/Materials/Textures/texture'
import {Vector3} from '@babylonjs/core/Maths/math.vector'
import {PostProcess} from '@babylonjs/core/PostProcesses/postProcess'
import type {Scene} from '@babylonjs/core/scene'
import type {TransformNode} from '@babylonjs/core/Meshes/transformNode'
import type {Tick} from '../simulation/schema'
import {sceneOptics} from '../view/lensLight'
import {clamp} from '../simulation/frames'
import {laminate,rimeMap,waterMap} from './film'
import {glazing} from './weather'
import {beadField} from './water'
import fragment from './window.glsl?raw'

Effect.ShadersStore.gravityWindscreenFragmentShader=fragment

/** Refraction samples the final high-resolution exterior, after haze and
 * exposure. The scene depth still identifies the physical canopy returns.
 * No extra camera, capture pass or CPU readback. */
export function windscreen(scene:Scene,camera:Camera){
  const engine=scene.getEngine(), canvas=engine.getRenderingCanvas()
  const model=glazing(),water=beadField(),incident=Vector3.Zero()
  let coat:ReturnType<typeof laminate>|undefined,drops:ReturnType<typeof waterMap>|undefined,rime:ReturnType<typeof rimeMap>|undefined
  let pass:PostProcess|undefined,attached=false
  let current:ReturnType<typeof model.sample>|undefined
  let exposure=0,visibility=0,dx=0,dy=0,lastUpload=-1
  function detach(){
    if(pass&&attached)camera.detachPostProcess(pass)
    attached=false
  }
  function create(){
    coat=laminate(scene); drops=waterMap(scene); rime=rimeMap(scene)
    const lens=new PostProcess('Pressure glass · forward refraction','gravityWindscreen',{
      engine,size:1,samplingMode:Texture.BILINEAR_SAMPLINGMODE,
      uniforms:['surfaceState','weather','slip','eyeSun','depth'],
      samplers:['thickness','coating','rime','rangeMap']
    })
    lens.autoClear=false
    lens.onApplyObservable.add(effect=>{
      const z=sceneOptics(scene)?.targets.depth
      if(z)effect._bindTexture('rangeMap',z)
      else effect.setTexture('rangeMap',coat!)
      effect.setFloat3('depth',camera.minZ,camera.maxZ,z?1:0)
      const f=current!.frame
      effect.setTexture('thickness',drops!.texture)
      effect.setTexture('coating',coat!)
      effect.setTexture('rime',rime!.texture)
      effect.setFloat4('surfaceState',f.wet,f.frost,f.fog,f.dust)
      effect.setFloat3('weather',f.rain,visibility,f.thaw)
      effect.setFloat4('slip',f.slip,f.up,dx,dy)
      effect.setFloat4('eyeSun',incident.x,incident.y,-incident.z,exposure)
    })
    return lens
  }
  function update(t:Tick,seat:number,shelter:number,sun:Vector3,root?:TransformNode){
    const recent=current=model.sample(t,shelter)
    const f=recent.frame
    if(!seat||!root){
      detach()
      lastUpload=-1
      if(canvas?.dataset.glass)delete canvas.dataset.glass
      return
    }
    pass??=create()
    rime!.grow()
    if(recent.start||lastUpload<0||f.time-lastUpload>=1/36){
      water.advance(f,Math.max(0,f.time-lastUpload),recent.start||lastUpload<0,rime!.at)
      drops!.draw(water.beads,f.time)
      lastUpload=f.time
    }
    Vector3.TransformNormalToRef(sun,camera.getViewMatrix(),incident)
    exposure=clamp((sun.y+.04)*2.8)
    visibility=seat
    dx=-.48*(root.position.x-root.rotation.y)
    dy=.76*(root.position.y+root.rotation.x)
    // Atmospheric and orbital pipelines swap on a flight boundary.
    // Keep this single stage after either one and reuse detached slots.
    const passes=camera._postProcesses
    let end=passes.length
    while(end>0&&!passes[end-1])end--
    if(attached&&passes[end-1]!==pass)detach()
    if(!attached&&end>0&&pass.isReady()){
      camera.attachPostProcess(pass,end);attached=true
    }
    if(canvas){
      canvas.dataset.glass=attached?'active':'loading'
      canvas.dataset.moisture=[f.wet,f.frost,f.fog,f.glassK,water.beads.length].map(n=>n.toFixed(3)).join(',')
    }
  }
  return {update,dispose(){
    detach();pass?.dispose();coat?.dispose();rime?.texture.dispose();drops?.texture.dispose()
    if(canvas){delete canvas.dataset.glass;delete canvas.dataset.moisture}
  }}
}
