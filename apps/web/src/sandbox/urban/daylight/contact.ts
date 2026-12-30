import { pipelineOf } from '../../light/pipeline'
import { Constants } from '@babylonjs/core/Engines/constants'
import '@babylonjs/core/Engines/AbstractEngine/abstractEngine.alpha'
import type { Engine } from '@babylonjs/core/Engines/engine'
import type { Effect } from '@babylonjs/core/Materials/effect'
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture'
import type { Texture } from '@babylonjs/core/Materials/Textures/texture'
import type { Eye } from '../../metropolis/intercity'
import type { Prototype } from '../batches'
import { behind, casters, direct, diffuse, floorView, incident, lightView, pixels, reach, span, type Axis, type Cast, type View, type Volume } from './occluders'

// The coarse three-dimensional city survey still handles whole blocks.
// This small orthographic map resolves railings, furniture, eaves and
// overhangs with the same vertex and index buffers as the visible street.
function projector(engine: Engine, {span, behind, reach, layers}: Volume) {
  // WebGL2 with EXT_clip_control clips negative z. A reversed buffer
  // changes the comparison independently of that clip interval.
  const depth = engine.useReverseDepthBuffer ? 'q' : '(1.-q)'
  return engine.createEffect({
    vertexSource: `#version 300 es
precision highp float;
in vec3 position;
uniform vec4 across,vertical,towards;
out float elevation;
void main(){
  vec4 v=vec4(position,1.);
  elevation=dot(v,towards)+${behind}.;
  vec2 xy=vec2(dot(v,across),dot(v,vertical))*(2./${span}.);
  float q=elevation/${reach+behind}.;
  gl_Position=vec4(xy,${engine.isNDCHalfZRange ? depth : '2.*'+depth+'-1.'},1.);
}`,
    fragmentSource: `#version 300 es
precision highp float;
in float elevation;
out vec4 value;
void main(){
  ${layers ? `float band=elevation*.25;
    vec4 mask=1.-step(.5,abs(vec4(0.,1.,2.,3.)-floor(band)));
    value=mask*((1.+254.*fract(band))/255.);` : 'value=vec4(elevation,0.,0.,1.);'}
}`,
  }, {
    attributes: ['position'], uniformsNames: ['across','vertical','towards'],
    uniformBuffersNames: [], samplers: [], defines: '', fallbacks: null,
    onCompiled: null, onError: (_: Effect, message: string) => console.error('City shadows: '+message),
    indexParameters: null,
  }, engine)
}

// Accumulate all translations in double precision before handing the three
// rows to the GPU. The same house may stand hundreds of km from city hall.
function row(effect: Effect, key: string, [x,y,z]: Axis, c: Axis, {data:m,index:i}: Cast) {
  effect.setFloat4(key,
    x*m[i] + y*m[i+1] + z*m[i+2],
    x*m[i+4] + y*m[i+5] + z*m[i+6],
    x*m[i+8] + y*m[i+9] + z*m[i+10],
    x*(m[i+12]-c[0]) + y*(m[i+13]-c[1]) + z*(m[i+14]-c[2]))
}

function draw(engine: Engine, map: RenderTargetTexture, effect: Effect, view: View, items: Cast[], layers: boolean) {
  const target = map.renderTarget!
  const viewport = engine.currentViewport
  const state = engine.depthCullingState
  const {depthFunc, depthTest, depthMask, cull, zOffset, zOffsetUnits} = state
  const alpha = engine.getAlphaMode(), equation = engine.getAlphaEquation(), colour = engine.getColorWrite()
  engine.bindFramebuffer(target, 0, undefined, undefined, true)
  try {
    engine.setAlphaMode(layers ? Constants.ALPHA_ONEONE_ONEONE : Constants.ALPHA_DISABLE)
    if (layers) engine.setAlphaEquation(Constants.ALPHA_EQUATION_MAX)
    engine.setColorWrite(true)
    state.depthFunc = engine.useReverseDepthBuffer ? Constants.GEQUAL : Constants.LEQUAL
    state.depthTest = state.depthMask = !layers
    state.cull = false
    state.zOffset = state.zOffsetUnits = 0
    engine.clear({r:0, g:0, b:0, a:0}, true, !layers)
    engine.enableEffect(effect)
    for (const part of items) {
      const geom = part.mesh.geometry!
      const buffers = geom.getVertexBuffers(), indices = geom.getIndexBuffer()
      if (!buffers?.position || !indices) continue
      row(effect,'across',view.u,view.centre,part)
      row(effect,'vertical',view.v,view.centre,part)
      row(effect,'towards',view.along,view.centre,part)
      engine.bindBuffers(buffers,indices,effect)
      engine.drawElementsType(Constants.MATERIAL_TriangleFillMode,0,geom.getTotalIndices())
    }
  } finally {
    engine.unBindFramebuffer(target)
    if (viewport) engine.setViewport(viewport)
    engine.setColorWrite(colour)
    if (layers) engine.setAlphaEquation(equation)
    engine.setAlphaMode(alpha,true)
    Object.assign(state,{depthFunc, depthTest, depthMask, cull, zOffset, zOffsetUnits})
  }
}

function sheet(root: TransformNode, size: Volume) {
  const scene = root.getScene(), engine = scene.getEngine() as Engine
  const {layers}=size
  let active: View | undefined, surveyed: View | undefined, stamped = 0
  let map: RenderTargetTexture | undefined, effect: Effect | undefined
  const marks = new Float64Array(96*17)
  function changed(items: Cast[]) {
    let k=0, change=false
    for (const {mesh,data,index} of items) {
      if (marks[k]!==mesh.uniqueId) change=true
      marks[k++]=mesh.uniqueId
      for(let i=index;i<index+16;i++) {
        if (marks[k]!==data[i]) change=true
        marks[k++]=data[i]
      }
    }
    if (k!==stamped) change=true
    stamped=k
    return change
  }
  function update(eye: Eye, models: ReadonlyMap<string,Prototype>, direction: Axis, dirty: boolean) {
    if (!layers && (!engine.getCaps().textureFloatRender || direction[1]<.015)) {
      active=surveyed=undefined
      return
    }
    const view=layers ? floorView(eye,surveyed) : lightView(eye,direction,surveyed)
    if (view===surveyed && !dirty) return
    const items=casters(models.values(),view,size)
    if (!items.length) {
      active=undefined
      surveyed=view
      return
    }
    effect??=projector(engine,size)
    if (!effect.isReady()) {surveyed=undefined; return}
    surveyed=view
    if (!changed(items) && view===active) return
    if (!map) {
      map=new RenderTargetTexture(layers?'City • Near relief':'City • Near sunlight',size.pixels,scene,{
        generateMipMaps:false, generateDepthBuffer:!layers, generateStencilBuffer:false,
        type:layers?Constants.TEXTURETYPE_UNSIGNED_BYTE:Constants.TEXTURETYPE_FLOAT,
        format:layers?Constants.TEXTUREFORMAT_RGBA:Constants.TEXTUREFORMAT_R,
        samplingMode:Constants.TEXTURE_NEAREST_SAMPLINGMODE,
      })
    }
    draw(engine,map,effect,view,items,layers)
    if(layers){
      const env=globalThis as typeof globalThis & {__tierOne?:unknown}
      env.__tierOne={relief:map.renderTarget,view,items:items.map(({mesh,data,index})=>[mesh.name,Array.from(data.slice(index,index+16))])}
    }
    active=view
  }
  return {
    update,
    get view(){return active},
    get texture(){return active?map:undefined},
    reset(){active=surveyed=undefined},
    dispose(){effect?.dispose();map?.dispose()}
  }
}

export function contact(root: TransformNode, sun: Eye) {
  const scene = root.getScene(), engine = scene.getEngine() as Engine
  let eye: Eye | undefined, models: ReadonlyMap<string,Prototype> | undefined
  let dirty=false, direction: Axis = [0,1,0]
  const shade=sheet(root,direct), relief=sheet(root,diffuse)
  // Run before the scene binds its deferred buffers. In particular never
  // nest inside another render target (mirrors and environment probes).
  const before = scene.onBeforeDrawPhaseObservable.add(()=>{
    if (!eye || !models || !root.isEnabled() || engine._currentRenderTarget) return
    direction=incident(sun,root.getWorldMatrix().m)
    if (engine.webGLVersion<2) return
    shade.update(eye,models,direction,dirty)
    relief.update(eye,models,direction,dirty)
    dirty=false
  }, -1, true)
  const reset = engine.onContextRestoredObservable.add(()=>{shade.reset();relief.reset()})
  return {
    blocks(list: ReadonlyMap<string,Prototype>){models=list; dirty=true},
    update(at: Eye){
      // The observer vector is reused for weather and terrain later in
      // this frame. Freeze its uncurved city coordinates for the draw.
      eye??={x:0,y:0,z:0}
      eye.x=at.x
      eye.y=at.y
      eye.z=at.z
    },
    bind(ubo: UniformBuffer, fallback: Texture){
      const m=root.getWorldMatrix().m
      // Lumen applies this scene's settled window gain in light/passes.
      // A gallery article receives reflected light in absolute scene
      // units. Reuse the unused fourth component for its inverse correction.
      ubo.updateFloat4('citySun', ...direction, pipelineOf(scene)?.frame.kindled ?? 1)
      ubo.updateFloat4('cityFrame',m[0],m[2],m[8],m[10])
      ubo.setTexture('cityDepth',shade.texture??fallback)
      ubo.setTexture('cityRelief',relief.texture??fallback)
      if (relief.view) ubo.updateFloat4('streetFloor',...relief.view.centre,1/diffuse.span)
      else ubo.updateFloat4('streetFloor',0,0,0,0)
      const active=shade.view
      if (active) {
        ubo.updateFloat4('streetCentre',...active.centre,span/pixels)
        ubo.updateFloat4('streetAcross',...active.u,1/span)
        ubo.updateFloat4('streetVertical',...active.v,behind)
        ubo.updateFloat4('streetTowards',...active.along,reach)
      } else ubo.updateFloat4('streetCentre',0,0,0,0)
    },
    dispose(){before.remove();reset.remove();shade.dispose();relief.dispose();models=undefined}
  }
}
