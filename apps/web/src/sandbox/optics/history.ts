import type { Camera } from '@babylonjs/core/Cameras/camera'
import type { Effect } from '@babylonjs/core/Materials/effect'
import type { RenderTargetWrapper } from '@babylonjs/core/Engines/renderTargetWrapper'
import type { PostProcess } from '@babylonjs/core/PostProcesses/postProcess'
import { Constants } from '@babylonjs/core/Engines/constants.js'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import type { Scene } from '@babylonjs/core/scene'
import type { Medium } from '../view/weather'
import { terrainFrame } from '../land/revisions.ts'

// Halton (bases 2 and 3), centred over the cycle. Offset the opaque scene,
// never the HUD, the picking ray, the six cube faces or the shadow maps.
const points = Array.from({length: 8}, (_, i) => {
  function radical(base:number){
    let result=0
    for(let j=i+1, k=1/base; j>0; j=Math.floor(j/base), k/=base) result+=j%base*k
    return result
  }
  return [radical(2)-.4453125,radical(3)-.5]
})

/**
 * The sandbox keeps the vessel near zero and translates the surveyed
 * world. A camera-only history would smear all terrain during descent.
 * Reproject those two rigid frames separately; the shader rejects newly
 * revealed depths and clips independently moving lights to this frame.
 */
export function temporalHistory(scene: Scene, camera: Camera, output: PostProcess) {
  const engine = scene.getEngine()
  const ship = scene.getTransformNodeByName('KESTREL')
  const previous = Matrix.Identity(), previousHull = Matrix.Identity(), current = Matrix.Identity()
  const projection = Matrix.Identity(), view = Matrix.Identity()
  const currentHull = Matrix.Identity(), toLocal = Matrix.Identity()
  const shipClip = Matrix.Identity(), worldClip = Matrix.Identity()
  const anchor = Vector3.Zero(), offset = Vector3.Zero()
  const buffers: RenderTargetWrapper[] = []
  let width = 0, height = 0
  let medium: Medium | undefined, last: Medium | undefined
  let frame = 0, time = 0, enabled = false, ready = false, still = 0
  let terrain = -1
  let jx = 0, jy = 0
  let deck: number | undefined, previousDeck: number | undefined
  let original: Matrix | undefined

  function reset(){
    ready = false
    still = 0
    frame = 0
    previousDeck=undefined
  }
  function release(){
    output.restoreDefaultInputTexture()
    for(const buffer of buffers)buffer.dispose()
    buffers.length = 0
    last = undefined
    reset()
  }
  const restored = engine.onContextRestoredObservable.add(reset)

  function disable(){
    enabled=false
    medium=undefined
    if(buffers.length)release()
  }

  function begin(air: Medium | undefined, w: number, h: number, internalWidth: number, internalHeight: number, changed: boolean){
    if(!air)return disable()
    enabled = true
    medium = air
    deck=undefined
    if (!buffers.length || width !== w || height !== h) {
      release()
      width=w
      height=h
      for (let j=0;j<2;j++) {
        buffers.push(engine.createRenderTargetTexture({width,height},{
          generateDepthBuffer:false, generateStencilBuffer:false, generateMipMaps:false,
          samplingMode:Constants.TEXTURE_BILINEAR_SAMPLINGMODE,
          type:Constants.TEXTURETYPE_HALF_FLOAT, label:'Flight history '+j,
        }))
      }
    }
    if(changed || air!==last || air.time<time || air.time-time>.33 ||
       Vector3.DistanceSquared(anchor,air.anchor)>160*160) reset()
    output.inputTexture = buffers[frame%2]
    const [x,y] = points[frame%points.length]
    jx = x/internalWidth
    jy = y/internalHeight
  }

  function start(){
    if(!enabled || !scene.postProcessesEnabled || scene.activeCamera!==camera)return
    original=scene.getProjectionMatrix()
    view.copyFrom(scene.getViewMatrix())
    projection.copyFrom(original)
    const m=original.m
    projection.setRowFromFloats(2, m[8]-2*jx, m[9]-2*jy, m[10], m[11])
    scene.setTransformMatrix(view,projection)
  }
  function finish(){
    if(original)scene.setTransformMatrix(view,original)
    original=undefined
  }
  const draw = scene.onBeforeDrawPhaseObservable.add(start)
  const after = scene.onAfterDrawPhaseObservable.add(finish)

  function bindProjection(effect: Effect) {
    const p = projection.m
    effect.setFloat4('projection',p[0]*.5,p[5]*.5,.5-.5*p[8],.5-.5*p[9])
    effect.setMatrix('cameraWorld',camera.getWorldMatrix())
    effect.setFloat('sequence', (frame*.61803398875)%1)
  }

  function bind(effect: Effect){
    if(!medium)return
    bindProjection(effect)
    medium.anchor.subtractToRef(anchor,offset)
    Matrix.TranslationToRef(offset.x,offset.y,offset.z,worldClip)
    worldClip.multiplyToRef(previous,worldClip)
    if(ship?.isEnabled()){
      currentHull.copyFrom(ship.getWorldMatrix())
      currentHull.invertToRef(toLocal)
      previousHull.multiplyToRef(previous,shipClip)
    }
    effect.setMatrix('previousWorld',worldClip)
    effect.setMatrix('previousShip',shipClip)
    effect.setMatrix('shipLocal',toLocal)
    // The table and the enclosing walls do not share a velocity when
    // the lift moves. Only points on the table need the extra shift.
    const relative=deck!==undefined&&previousDeck!==undefined?previousDeck-deck-offset.y:0
    effect.setFloat2('liftMotion',deck??0,relative)
    // Compare the restored, unjittered lens. Paused flight still allows
    // panning, scrubbing, moving the service lift and streaming scenery.
    scene.getViewMatrix().multiplyToRef(scene.getProjectionMatrix(),current)
    const ground=terrainFrame(scene)
    const fixed=ready && terrain===ground && current.equals(previous) && medium.anchor.equals(anchor) &&
      previousHull.equals(currentHull) && deck===previousDeck && time===medium.time
    terrain=ground
    still=fixed?Math.min(48,still+1):0
    effect.setFloat('stillFrames',still)
    previousDeck=deck
    effect.setFloat4('resolve',jx,jy,ready?1:0,ship?.isEnabled()?1:0)
    effect._bindTexture('memory',buffers[(frame+1)%2].texture)
    previous.copyFrom(current)
    previousHull.copyFrom(currentHull)
    anchor.copyFrom(medium.anchor)
    time=medium.time
    last=medium
    ready=true
    frame++
  }
  return {
    begin,bind,bindProjection,projection,disable,reset,
    trackDeck(y:number){deck=y},
    get phase(){return (frame*.61803398875)%1},
    dispose(){ finish(); draw.remove();after.remove();restored.remove();release() }
  }
}
