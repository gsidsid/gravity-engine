import { Effect } from '@babylonjs/core/Materials/effect'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { PostProcess } from '@babylonjs/core/PostProcesses/postProcess'
import { Constants } from '@babylonjs/core/Engines/constants'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import type { Camera } from '@babylonjs/core/Cameras/camera'
import type { Scene } from '@babylonjs/core/scene'
import { installVisibility } from '../visibility/index.ts'
import { installRidges } from '../ridges/index.ts'
import { dustUniforms, dustSamplers } from '../entrainment/index.ts'
import { installIllumination } from '../illumination/index.ts'
import { exhaustUniforms, propulsionFor } from '../optics/propulsion'
import { airFor, type Medium } from './weather'
import { fixedPlacements } from '../optics/placements'
import { activeCandidates } from '../optics/activeCandidates'
import { frameBudget } from '../optics/budget'
import { temporalHistory } from '../optics/history'
import { frameTargets } from '../optics/targets'
import { gather, transport } from '../optics/transport'
import { highlight, spread, temporal, finish, direct } from '../optics/film'

// The extractor also draws directly from scene depth. When it leads the
// camera chain it must use the same viewport as the atmospheric integrator.
type Viewport = {
  size: {width:number;height:number}
  targets: ReturnType<typeof frameTargets>
  extractor?: PostProcess
  history?: ReturnType<typeof temporalHistory>
  transfer: boolean
}
const viewports = new WeakMap<Scene, Viewport>()
export const sceneOptics = (scene: Scene) => viewports.get(scene)

export function sceneFormat(scene: Scene) {
  const caps=scene.getEngine().getCaps()
  return caps.textureHalfFloatRender && caps.textureHalfFloatLinearFiltering
    ? Constants.TEXTURETYPE_HALF_FLOAT : Constants.TEXTURETYPE_UNSIGNED_BYTE
}

const shaders={transport,gather,highlight,spread,temporal,finish,direct}
for(const [name,source] of Object.entries(shaders)) Effect.ShadersStore['gravity_'+name+'FragmentShader']=source

// The light pipeline supplies its own draw order and its own ground
// batches. Both paths still need the same conservative bounds and cube
// face selection. Restore every shortened draw before the next pass.
export function sceneVisibility(scene: Scene, camera: Camera, deferred: boolean) {
  const releaseCandidates = activeCandidates(scene, camera)
  const release = fixedPlacements(scene)
  const visibility = installVisibility(scene, camera, { order: !deferred, ground: !deferred })
  const illumination = installIllumination(scene, camera)
  return () => {
    illumination.dispose()
    visibility.dispose()
    release()
    releaseCandidates()
  }
}

export function lensLight(scene:Scene,camera:Camera) {
  const engine=scene.getEngine(), format=sceneFormat(scene)
  const canvas=engine.getRenderingCanvas()
  const budget=frameBudget()
  const targets=frameTargets(engine,format,budget.size)
  const view:Viewport={size:budget.size,targets,transfer:false}
  viewports.set(scene,view)
  // The input to the second volume can be a transfer field at the same
  // low resolution as the atmosphere itself. The original scene remains
  // untouched until the joint depth-aware reconstruction.
  const incidence={...view.size}
  const releaseVisibility=sceneVisibility(scene,camera,false)
  const ridges=installRidges(scene,camera)
  const make=(label:string, shader:keyof typeof shaders, size:typeof budget.size, uniforms:string[]=[], samplers:string[]=[], defines='')=>{
    const pass=new PostProcess(label,'gravity_'+shader,{
      uniforms:['pitch','strength','surface',...uniforms],samplers,size,
      samplingMode:Texture.BILINEAR_SAMPLINGMODE,engine,textureType:format,defines,
    })
    // The final display reads the alternating full-size history instead.
    if(shader!=='finish')targets.register(pass,size)
    return pass
  }
  const source=make('Photosites','highlight',budget.size)
  const inner=make('Near scattering','spread',budget.half)
  const outer=make('Outer scattering','spread',budget.quarter)
  const bloom=['plate','nearGlow','farGlow']
  const simple=make('Film response','direct',budget.eighth,[],bloom)
  const basic=[source,inner,outer,simple]
  const solar=Matrix.Identity(), lens=Vector3.Zero()
  let energy=0, air:Medium|undefined, output=0
  let sunMap:ShadowGenerator|undefined

  // Only the first pass sees the real occluding surface. During a hangar
  // transition that can be the extraction volume. Never render the world a
  // second time just to recover its depth.
  function depth(effect: Effect) {
    effect._bindTexture('sceneDepth',targets.depth)
    effect.setFloat2('clipRange',camera.minZ,camera.maxZ)
  }
  function compose(effect: Effect){
    effect.setTextureFromPostProcess('plate',source)
    effect.setTextureFromPostProcess('nearGlow',inner)
    effect.setTextureFromPostProcess('farGlow',outer)
    effect.setFloat2('pitch',1/source.width,1/source.height)
    effect.setFloat('strength',energy)
    effect.setFloat('surface',0)
  }
  for(const pass of [source,inner,outer])pass.onApplyObservable.add(effect=>{
    const scale=pass===outer?1.73:1
    effect.setFloat2('pitch',scale/pass.width,scale/pass.height)
  })
  simple.onApplyObservable.add(compose)

  // This path is only used where a real terrain survey and a filterable
  // floating-point target are available. Off-world views stay single-frame.
  function surfacePasses(){
    const final=make('Lens response','finish',budget.size,['sunUV'],['highlights'])
    final.autoClear=false
    const history=temporalHistory(scene,camera,final)
    const resolve=make('Temporal reconstruction','temporal',budget.eighth,
      ['projection','cameraWorld','resolve','previousShip','previousWorld','shipLocal','liftMotion','stillFrames'],[...bloom,'memory'])
    const upsample=make('Depth-aware light','gather',budget.light,['fieldSize','clipRange'],['plate','sceneDepth'])
    let field:PostProcess
    function volume(port:boolean){
      const pass=make(port?'Port atmosphere':'Air scattering','transport',incidence,
        ['projection','cameraWorld','clipRange','positionLocal','weather','tint','drift','sun','grid','surveyed','altitudeMix','sequence','solar','withLift',...dustUniforms,...exhaustUniforms,'lamps','lampFrom','lampTo','lampColor'],
        ['bottom','bank','portFlux','sceneDepth','unlit',...dustSamplers,...(port?['portSun']:[])],port?'#define PORT_SHADOW':'')
      pass.onApplyObservable.add(effect=>{
        depth(effect)
        history.bindProjection(effect)
        effect.setFloat2('pitch',1/view.size.width,1/view.size.height)
        effect.setFloat('withLift',Number(view.transfer))
        effect.setTextureFromPostProcess('unlit',view.transfer?view.extractor!:pass)
        air!.bind(effect)
        if(port&&sunMap){
          effect.setDepthStencilTexture('portSun',sunMap.getShadowMap())
          // March from the eye, in coordinates relative to the camera.
          const eye=camera.globalPosition
          Matrix.TranslationToRef(eye.x,eye.y,eye.z,solar)
          solar.multiplyToRef(sunMap.getTransformMatrix(),solar)
          effect.setMatrix('solar',solar)
        }
      })
      return pass
    }
    const airOnly=volume(false),litSite=volume(true)
    upsample.onApplyObservable.add(effect=>{
      depth(effect)
      effect.setTextureFromPostProcess('plate',view.transfer?view.extractor!:field)
      effect.setFloat2('fieldSize',upsample.width,upsample.height)
    })
    resolve.onApplyObservable.add(effect=>{compose(effect); history.bind(effect)})
    final.onApplyObservable.add(effect=>{
      const sun=air!.sun
      Vector3.TransformNormalToRef(sun,camera.getViewMatrix(),lens)
      const p=camera.getProjectionMatrix().m
      const u=.5+.5*(p[0]*lens.x/Math.max(.001,-lens.z)-p[8])
      const v=.5+.5*(p[5]*lens.y/Math.max(.001,-lens.z)-p[9])
      const border=Math.min(u,v,1-u,1-v)
      const visible=lens.z<0&&sun.y>0&&air!.amount>0?Math.min(1,Math.max(0,border*28)):0
      effect.setFloat4('sunUV',u,v,visible,final.width/final.height)
      effect.setTextureFromPostProcess('highlights',inner)
      effect.setFloat2('pitch',1/final.width,1/final.height)
      effect.setFloat('strength',Math.max(0,1-source.width/final.width))
      effect.setFloat('surface',sun.y<0?-1:1)
    })
    const valley=[airOnly,upsample,source,inner,outer,resolve,final]
    const port=[litSite,...valley.slice(1)]
    return {
      stack() {
        field=sunMap&&litSite.isReady()?litSite:airOnly
        return field===litSite?port:valley
      },
      history,
      dispose(){
        history.dispose()
        for(const stage of [airOnly,litSite,upsample,resolve,final])stage.dispose()
      },
    }
  }
  const advanced=engine.version>=2 && format===Constants.TEXTURETYPE_HALF_FLOAT &&
    engine.getCaps().depthTextureExtension ? surfacePasses():undefined
  const empty:PostProcess[]=[]
  let current:PostProcess[]=empty
  function attach(next:PostProcess[]){
    if(next===current)return
    // Detach leaves null slots in Babylon. Reuse our slots when moving
    // from atmosphere to orbit and back, keeping earlier effects in place.
    let first=current.length?camera._postProcesses.indexOf(current[0]):camera._postProcesses.length
    if(!current.length)while(first>0 && camera._postProcesses[first-1]===null)first--
    for(const stage of current)camera.detachPostProcess(stage)
    for(let i=0;i<next.length;i++)camera.attachPostProcess(next[i],first+i)
    current=next
  }
  function suspend(){
    attach(empty)
    view.transfer=false
    view.history=undefined
    advanced?.history.disable()
    budget.reset()
    output=0
  }
  const reset=engine.onContextRestoredObservable.add(suspend)
  return {
    cut(){advanced?.history.reset()},
    update(amount:number){
      energy=Math.max(0,Math.min(.3,amount))
      const w=Math.max(1,engine.getRenderWidth(true)),h=Math.max(1,engine.getRenderHeight(true))
      const extractor=camera._getFirstPostProcess()===view.extractor?view.extractor:undefined
      if(!basic.every(pass=>pass.isReady())){
        if(current.length)suspend()
        budget.update(w,h,0,false)
        targets.prepare(empty,extractor)
        return
      }
      const field=advanced?airFor(scene):undefined
      air=field&&(field.amount>0||extractor||field.dust||propulsionFor(scene)?.count)?field:undefined
      const light=air?.port&&air.amount>0?scene.getLightByName('Sun'):undefined
      const sun=light?.shadowEnabled?light.getShadowGenerator() as ShadowGenerator|undefined:undefined
      sunMap=sun?.usePercentageCloserFiltering&&sun.getShadowMap()?sun:undefined
      const next=air&&advanced?advanced.stack():basic
      const surface=next!==basic&&next.every(p=>p.isReady())
      // Full output resizes reset the history inside begin(). Changes in
      // internal sampling density retain the same normalized viewport.
      const changed=budget.update(w,h,engine.getDeltaTime(),surface)
      const {width,height}=budget.size
      view.history=surface?advanced?.history:undefined
      view.transfer=!!(view.history && extractor)
      const incident=view.transfer?budget.light:budget.size
      incidence.width=incident.width
      incidence.height=incident.height
      advanced?.history.begin(surface?air:undefined,w,h,width,height,!output||next!==current)
      attach(surface?next:basic)
      targets.prepare(current,extractor)
      if(canvas&&(changed||output!==current.length)){
        canvas.dataset.renderSize=width+'x'+height
        canvas.dataset.optics=surface?'temporal':'direct'
      }
      output=current.length
    },
    dispose(){
      reset.remove()
      viewports.delete(scene)
      attach(empty)
      targets.dispose()
      advanced?.dispose()
      for(const stage of basic)stage.dispose()
      releaseVisibility()
      ridges.dispose()
      if(canvas){
        delete canvas.dataset.renderSize
        delete canvas.dataset.optics
      }
    }
  }
}
