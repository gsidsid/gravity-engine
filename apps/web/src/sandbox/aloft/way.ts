import {Constants} from '@babylonjs/core/Engines/constants'
import {gpu} from '../../gpu/device.ts'
import {EffectRenderer,EffectWrapper} from '@babylonjs/core/Materials/effectRenderer'
import {BaseTexture} from '@babylonjs/core/Materials/Textures/baseTexture'
import type {RenderTargetWrapper} from '@babylonjs/core/Engines/renderTargetWrapper'
import type {Camera} from '@babylonjs/core/Cameras/camera'
import type {Effect} from '@babylonjs/core/Materials/effect'
import {Matrix} from '@babylonjs/core/Maths/math.vector'
import type {Scene} from '@babylonjs/core/scene'
import {ShaderLanguage} from '@babylonjs/core/Materials/shaderLanguage'
import {heightView} from './relief.wgsl.ts'
import {drawSkyPass, skyTrial} from '../sky/target.ts'

/** Pixels of the frame along one of this small picture. */
const block=4
// Finding where a ray meets the mountains takes many looks at the map. One ray
// for a block of pixels goes most of the way for all of them. It stops where any
// ray of the block could touch the land, and each goes on alone from there.
const wayShader = /* wgsl */ `
varying vUV: vec2f;
uniform fromScreen: mat4x4f;
uniform center: vec3f;
uniform planetKm: f32;
uniform pixel: f32;
#define REFINING_CHART
${heightView}

fn march(d: vec3f) -> f32 {
  let radius = uniforms.planetKm;
  let b = dot(uniforms.center,d);
  let c = dot(uniforms.center,uniforms.center)-1.;
  let reach = uniforms.pixel*${(block*.75+.3).toFixed(2)};
  let high = tallest/radius;
  let k = high*(2.+high);
  var t = 0.;
  if (c>k) {
    let disc = b*b-(c-k);
    if (disc<=0. || b<=0.) { return 0.; }
    let near = b-sqrt(disc);
    t=max(0.,near*(1.-reach)-4.*reach*near*near/max(1e-3,sqrt(disc)));
  }
  for (var i=0; i<44; i++) {
    let p = t*d-uniforms.center;
    let r = length(p);
    let wide = max(1e-6,t*uniforms.pixel);
    let gap = (r-1.)*radius-max(0.,landAt(p/r,wide*1.6))-2.2*t*reach*radius;
    if (gap<.35*wide*radius) { break; }
    t+=gap/(radius*(.42+max(0.,-dot(d,p)/r)));
    if (t>4.) { break; }
  }
  return t*.997;
}
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let far = uniforms.fromScreen*vec4f(fragmentInputs.vUV*2.-1.,0.,1.);
  fragmentOutputs.color=vec4f(march(normalize(far.xyz/far.w)));
}
`

export function createWay(scene:Scene,samplers:string[]){
 const engine=gpu(scene.getEngine()),quad=new EffectRenderer(engine)
 const wrapper=new EffectWrapper({engine,name:'way to the land',fragmentShader:wayShader,shaderLanguage:ShaderLanguage.WGSL,useShaderStore:false,
  uniformNames:['fromScreen','center','planetKm','pixel','globeAxes','faceAxes','charts','chartMix'],samplerNames:[...samplers,'priorRelief']})
 let target:RenderTargetWrapper|undefined
 const create=(width:number,height:number)=>engine.createRenderTargetTexture({width,height},{generateDepthBuffer:false,generateMipMaps:false,
   type:Constants.TEXTURETYPE_HALF_FLOAT,format:Constants.TEXTUREFORMAT_R,samplingMode:Constants.TEXTURE_NEAREST_SAMPLINGMODE,label:'way to the land'})
 const texture=new BaseTexture(scene),toScreen=new Matrix(),fromScreen=new Matrix()
 texture.name='Way to the land'
 return {
  texture,
  prepare:skyTrial(scene,engine,quad,wrapper,create),
  /** World directions to the picture. */toScreen,
  draw(camera:Camera,set:(effect:Effect)=>void){
   if(!wrapper.effect.isReady())return false
   const w=Math.max(4,Math.ceil(engine.getRenderWidth(true)/block))
   const h=Math.max(4,Math.ceil(engine.getRenderHeight(true)/block))
   if(target?.width!==w||target.height!==h){
    texture._texture=null
    target?.dispose()
    target=create(w,h)
    texture._texture=target.texture
   }
   camera.getViewMatrix().getRotationMatrixToRef(toScreen)
   toScreen.multiplyToRef(camera.getProjectionMatrix(),toScreen)
   toScreen.invertToRef(fromScreen)
   drawSkyPass(engine,scene,camera,quad,()=>{
    engine.bindFramebuffer(target!)
    quad.setViewport()
    quad.applyEffectWrapper(wrapper)
    set(wrapper.effect)
    wrapper.effect.setMatrix('fromScreen',fromScreen)
    wrapper.effect.setFloat('pixel',2*Math.tan(camera.fov/2)/engine.getRenderHeight(true))
    quad.draw()
   })
   return true
  },
  dispose(){
   // The target owns the attachment. The sampled alias owns no GPU memory.
   texture._texture=null
   texture.dispose()
   target?.dispose()
   wrapper.dispose()
   quad.dispose()
  },
 }
}
