import {Constants} from '@babylonjs/core/Engines/constants'
import {gpu} from '../../gpu/device.ts'
import {EffectRenderer,EffectWrapper} from '@babylonjs/core/Materials/effectRenderer'
import {BaseTexture} from '@babylonjs/core/Materials/Textures/baseTexture'
import type {RenderTargetWrapper} from '@babylonjs/core/Engines/renderTargetWrapper'
import type {Camera} from '@babylonjs/core/Cameras/camera'
import type {Effect} from '@babylonjs/core/Materials/effect'
import {Matrix} from '@babylonjs/core/Maths/math.vector'
import type {Scene} from '@babylonjs/core/scene'
import {heightView} from './shader.ts'
import {drawSkyPass, skyTrial} from '../sky/target.ts'

/** Pixels of the frame along one of this small picture. */
const block=4
// Finding where a ray meets the mountains takes many looks at the map. One ray
// for a block of pixels goes most of the way for all of them. It stops where any
// ray of the block could touch the land, and each goes on alone from there.
const wayShader=`
precision highp float;precision highp int;precision highp sampler2DArray;
varying vec2 vUV;
uniform mat4 fromScreen;
uniform vec3 center;
uniform float planetKm,pixel;
float sat(float x){return clamp(x,0.,1.);}
#define REFINING_CHART
${heightView}
void main(){
  vec4 far=fromScreen*vec4(vUV*2.-1.,0.,1.);
  vec3 d=normalize(far.xyz/far.w);
  float b=dot(center,d),c=dot(center,center)-1.;
  // From the middle of a block to the far edge of its corner pixels.
  float reach=pixel*${(block*.75+.3).toFixed(2)};
  float k=TALL*(2.+TALL),disc=b*b-(c-k);
  float t=0.;
  if(c>k){
    // The block may see the shell of the highest land where its middle does not.
    float near=b-sqrt(max(0.,disc));
    if(disc<=0.||b<=0.){gl_FragColor=vec4(0.);return;}
    t=near*(1.-reach)-4.*reach*near*near/max(1e-3,sqrt(disc));
    t=max(0.,t);
  }
  for(int i=0;i<44;i++){
    vec3 p=t*d-center;
    float r=length(p),wide=max(1e-6,t*pixel);
    float gap=(r-1.)*planetKm-max(0.,landAt(p/r,wide*1.6))-2.2*t*reach*planetKm;
    if(gap<.35*wide*planetKm)break;
    t+=gap/(planetKm*(.42+max(0.,-dot(d,p)/r)));
    if(t>4.)break;
  }
  gl_FragColor=vec4(t*.997);
}`

export function createWay(scene:Scene,samplers:string[]){
 const engine=gpu(scene.getEngine()),quad=new EffectRenderer(engine)
 const wrapper=new EffectWrapper({engine,name:'way to the land',fragmentShader:wayShader,useShaderStore:false,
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
