import { Effect } from '@babylonjs/core/Materials/effect'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { PostProcess } from '@babylonjs/core/PostProcesses/postProcess'
import { Constants } from '@babylonjs/core/Engines/constants'
import type { Camera } from '@babylonjs/core/Cameras/camera'
import type { Scene } from '@babylonjs/core/scene'

// Keep the scene and the atmospheric integral unclipped until after the
// lens response. The authored materials supply display-referred radiance.
// Converting the bright samples to light before averaging keeps saturated
// lamps bright without painting a second sprite on top of every fixture.
export function sceneFormat(scene:Scene) {
 const caps=scene.getEngine().getCaps()
 return caps.textureHalfFloatRender&&caps.textureHalfFloatLinearFiltering?
   Constants.TEXTURETYPE_HALF_FLOAT:Constants.TEXTURETYPE_UNSIGNED_BYTE
}
const common=`
precision highp float;
varying vec2 vUV;
uniform sampler2D textureSampler;
uniform vec2 pitch;
`
Effect.ShadersStore.gravityHighlightFragmentShader=common+`
vec3 light(vec2 uv){
 vec3 l=min(max(texture2D(textureSampler,uv).rgb,vec3(.0)),vec3(4.5));
 float peak=max(max(l.r,l.g),l.b);
 float energy=mix(dot(l,vec3(.2126,.7152,.0722)),peak,.65);
 float band=smoothstep(.695,1.12,energy);
 return l*l*band*min(1.,2.8/max(.002,peak));
}
void main(){
 vec2 t=pitch*.5;
 vec3 a=light(vUV+t)+light(vUV-t);
 vec3 b=light(vUV+vec2(t.x,-t.y))+light(vUV+vec2(-t.x,t.y));
 gl_FragColor=vec4(.25*(a+b),1.);
}
`
Effect.ShadersStore.gravitySpreadFragmentShader=common+`
vec3 pair(vec2 t){return texture2D(textureSampler,vUV+t*pitch).rgb+texture2D(textureSampler,vUV-t*pitch).rgb;}
void main(){
 vec3 center=texture2D(textureSampler,vUV).rgb;
 vec3 inner=pair(vec2(1.42,.38))+pair(vec2(-.38,1.42));
 vec3 mid=pair(vec2(1.89,-1.65))+pair(vec2(1.65,1.89));
 vec3 outer=pair(vec2(3.61,.11))+pair(vec2(.11,-3.61));
 gl_FragColor=vec4(.16*center+.128*inner+.056*mid+.026*outer,1.);
}
`
Effect.ShadersStore.gravityDevelopFragmentShader=common+`
uniform sampler2D plate,nearGlow,farGlow;
uniform float strength;
float luma(vec3 rgb){return dot(rgb,vec3(.241,.645,.114));}
vec3 tap(vec2 d){return texture2D(plate,vUV+pitch*d).rgb;}
void main(){
 vec3 rgb=texture2D(plate,vUV).rgb;
 // The volume pass uses a depth texture. A small directional edge resolve
 // here smooths the high contrast silhouette without blurring the UI plane.
 float a=luma(tap(vec2(-.75,-.75))),b=luma(tap(vec2(.75,-.75)));
 float c=luma(tap(vec2(-.75,.75))),d=luma(tap(vec2(.75,.75)));
 float lo=min(min(a,b),min(c,d)),hi=max(max(a,b),max(c,d));
 vec2 edge=vec2(c+d-a-b,a+c-b-d);
 float cut=smoothstep(.045,.17,hi-lo)*.61;
 edge*=.57/(length(edge)+.015);
 vec3 along=.5*(tap(edge)+tap(-edge));
 if(luma(along)<=hi&&luma(along)>=lo)rgb=mix(rgb,along,cut);
 vec3 bloom=texture2D(nearGlow,vUV).rgb*.28+texture2D(farGlow,vUV).rgb*.39;
 vec2 t=pitch*6.;
 bloom+=.0825*(texture2D(textureSampler,vUV+t).rgb+texture2D(textureSampler,vUV-t).rgb+
           texture2D(textureSampler,vUV+vec2(t.x,-t.y)).rgb+texture2D(textureSampler,vUV+vec2(-t.x,t.y)).rgb);
 // Add energy in approximate linear space. The response rolls smoothly
 // into white while retaining the warm core and cyan rim of an engine.
 vec3 signal=max(vec3(.0),rgb);
 vec3 exposed=sqrt(signal*signal+bloom*strength);
 vec3 excess=max(exposed-.84,vec3(0.));
 vec3 film=min(exposed,vec3(.84))+.16*(1.-exp(-6.25*excess));
 gl_FragColor=vec4(film,1.);
}
`

export function lensLight(scene:Scene,camera:Camera){
 const engine=scene.getEngine(),format=sceneFormat(scene)
 const make=(label:string,shader:string,size:number,inputs:string[]=[])=>new PostProcess(
   label,shader,['pitch','strength'],inputs,size,null,Texture.BILINEAR_SAMPLINGMODE,engine,false,null,format)
 const source=make('Photosites','gravityHighlight',1)
 const inner=make('Near scattering','gravitySpread',.5)
 const outer=make('Outer scattering','gravitySpread',.25)
 const image=make('Film response','gravityDevelop',.125,['plate','nearGlow','farGlow'])
 const stack=[source,inner,outer,image]
 let active=false,energy=0
 for(const pass of [source,inner,outer])pass.onApplyObservable.add(effect=>{
    const scale=pass===outer?1.27:1
    effect.setFloat2('pitch',scale/pass.width,scale/pass.height)
 })
 image.onApplyObservable.add(effect=>{
    effect.setTextureFromPostProcess('plate',source)
    effect.setTextureFromPostProcess('nearGlow',inner)
    effect.setTextureFromPostProcess('farGlow',outer)
    effect.setFloat2('pitch',1/source.width,1/source.height)
    effect.setFloat('strength',energy)
 })
 return {
   update(amount:number){
    energy=Math.max(0,Math.min(.3,amount))
    if(!active&&stack.every(p=>p.isReady())){
      for(const stage of stack)camera.attachPostProcess(stage)
      active=true
    }
   },
   dispose(){
     for(const stage of stack){
       if(active)camera.detachPostProcess(stage)
       stage.dispose()
     }
   }
 }
}

