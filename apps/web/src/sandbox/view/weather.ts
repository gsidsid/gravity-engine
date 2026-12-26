import { EffectWrapper } from '@babylonjs/core/Materials/effectRenderer'
import { pipelineOf } from '../light/pipeline'
import { response } from '../light/glsl'
import { Effect } from '@babylonjs/core/Materials/effect'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import type {Camera} from '@babylonjs/core/Cameras/camera'
import type {Region} from '../simulation/survey'
import type {Theme} from '../simulation/worlds'
import type {PlanetWeather} from './planet'
import {clamp} from '../simulation/frames'
import {shadeGround} from '../optics/geology'
import {smooth} from './navigation'

// Height and suspended aerosol are in metres. The RGB triplet is the forward
// scatter tint. Arid worlds carry a taller layer of dust, snow drifts down
// shaded slopes, and moist basins hold a shallow bank of condensation.
const phases:Record<Theme,[number,number,number,number,number]>={
  alpine: [133,1.25,.78,.852,.916],
  ice: [201,2.17,.877,.933,.989],
  meadow:[89,1.18,.792,.81,.729],
  badlands:[230,2.21,.946,.597,.347],
  dune:[182,2.29,.977,.732,.49],
  marsh:[57,3.3,.751,.777,.619],
  ocean:[71,.88,.724,.843,.883]
}

// A compact secondary field for the optical integral only. Preserve the
// origin of the non-uniform physical mesh and take its actual triangle split.
const fieldSpan=12288
function poolMap(scene:Scene,region:Region,sun:Vector3){
 const n=512,d=fieldSpan/n
 const pixels=new Uint8Array(n*n*4),floor=new Float32Array(n*n)
 const {east,vertices,sea}=region
 const indices=new Uint16Array(n),weights=new Float32Array(n)
 const w=east.length
 if(w>1){
   let j=0
   for(let i=0;i<n;i++){
     const x=(i+.5-n/2)*d
     while(j<w-2&&east[j+1]<x)j++
     indices[i]=j
     weights[i]=clamp((x-east[j])/(east[j+1]-east[j]))
   }
   for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const k=4*(indices[y]*w+indices[x])
      const b=vertices[k+4],c=vertices[k+w*4]
      let a=vertices[k],u=weights[x],v=weights[y]
      if(u+v>1){a=vertices[k+4*(w+1)];[u,v]=[1-v,1-u]}
      floor[y*n+x]=Math.max(sea,a+u*(b-a)+v*(c-a))
   }
 }else floor.fill(sea)
 const steps=[]
 for(let i=1;i<100;i*=1.63){
    steps.push({x:Math.round(i*sun.x),z:Math.round(i*sun.z),height:i*sun.y*d})
 }
 // Horizon height in the light direction allows shafts to continue
 // through the valley even when the sun is hidden from the surface itself.
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const index=x+n*y,at=index*4
    const level=floor[index],height=Math.max(0,Math.min(65535,Math.round(level*16)))
    let blocker=level
    for(const s of steps){
       const i=x+s.x,j=y+s.z
       if(i<0||j<0||i>=n||j>=n)break
       blocker=Math.max(blocker,floor[i+n*j]-s.height)
    }
    pixels[at]=height>>8;pixels[at+1]=height&255
    pixels[at+2]=Math.min(255,(blocker-level)*.35)
    pixels[at+3]=255
 }
 const image=RawTexture.CreateRGBATexture(pixels,n,n,scene,false,false,Texture.BILINEAR_SAMPLINGMODE)
 image.name='Terrain height and solar horizon'
 image.wrapU=image.wrapV=Texture.CLAMP_ADDRESSMODE
 return image
}

// One region owns the density/illumination data. The camera owns the screen
// buffers so changing the survey does not allocate a second temporal history.
export type Medium = {
  amount: number
  time: number
  anchor: Vector3
  origin: Vector3
  sun: Vector3
  port: boolean
  bind(effect: Effect): void
}
const fields = new WeakMap<Scene, Medium>()
export const airFor = (scene: Scene) => fields.get(scene)

Effect.ShadersStore.gravityValleyFragmentShader=`
precision highp float;
varying vec2 vUV;
uniform sampler2D textureSampler,bottom,sceneDepth;
uniform highp sampler3D bank;
uniform mat4 inverseProjection,cameraWorld,screenProjection;
uniform vec4 weather;
uniform vec3 sun,drift,positionLocal,tint;
uniform vec2 clipRange;
uniform float phase,altitudeMix;
float sat(float x){ return clamp(x,0.,1.); }
float hash(vec2 v){
 vec3 a=fract(v.xyx*vec3(.1031,.103,.0973));
 a+=dot(a,a.yzx+33.33);
 return fract((a.x+a.y)*a.z);
}
float haze(vec3 p){return textureLod(bank,p,0.).r;}
float depthMetres(float z){
  return clipRange.x*clipRange.y/(clipRange.y*(1.-z)+clipRange.x*z);
}
// Trace from a visible surface toward the light in view-space metres.
// Thin contacts on the sunward ray complement the long terrain shadows.
// Soften the screen edge and reject foreground hills seen in projection.
float contact(vec3 viewPoint,float distanceM){
  if(distanceM>275.||sun.y<.025)return 0.;
  vec3 direction=sun*mat3(cameraWorld);
  float start=clamp(distanceM*.0024,.014,.58);
  float reach=clamp(distanceM*.061,.24,5.2);
  float response=0.;
  float noise=hash(gl_FragCoord.xy)*.41;
  for(int j=0;j<9;j++){
    float t=(float(j)+.6+noise)*(1./9.);
    float lengthM=mix(start,reach,t*t);
    vec3 sampleAt=viewPoint+direction*lengthM;
    vec4 projected=screenProjection*vec4(sampleAt,1.);
    if(projected.w<=0.)break;
    vec2 uv=.5+.5*projected.xy/projected.w;
    vec2 border=min(uv,1.-uv);
    if(min(border.x,border.y)<0.)break;
    float surface=depthMetres(textureLod(sceneDepth,uv,0.).r);
    float gap=abs(sampleAt.z)-surface;
    float bias=start*.63;
    float hit=smoothstep(bias,bias*1.86,gap)*(1.-smoothstep(lengthM*.47+bias,lengthM*.94+2.*bias,gap));
    hit*=smoothstep(0.,.032,min(border.x,border.y))*(1.-t*t*.79);
    response=max(response,hit);
    if(response>.95)break;
  }
  return response*(1.-smoothstep(90.,275.,distanceM));
}
void main(){
 vec4 source=texture2D(textureSampler,vUV);
 float z=texture2D(sceneDepth,vUV).r;
 vec3 at=(inverseProjection*vec4(vUV*2.-1.,0.,1.)).xyz;
 vec3 ray=normalize(mat3(cameraWorld)*at);
 float depth=depthMetres(z);
 float lengthM=min(5450.,depth*length(at)/max(.001,abs(at.z)));
 // A literal depth texture stops the integral at the actual moving hull,
 // branches, displaced ocean or canopy, including the near glass displays.
 if(altitudeMix<.001){gl_FragColor=source;return;}
 if(lengthM>1.65&&lengthM<=275.){
    float obstacle=contact(normalize(at)*lengthM,lengthM);
    float shadow=obstacle*altitudeMix*(1.-.64*weather.w)*smoothstep(1.65,3.5,lengthM);
    source.rgb*=1.-vec3(.48,.43,.37)*shadow;
 }
 if(lengthM<=7.){gl_FragColor=source;return;}
 float mu=dot(sun,ray);
 float glare=pow(sat(mu),10.)+.44*pow(sat(mu),43.);
 float lit=smoothstep(.023,.31,sun.y);
 vec3 shade=mix(tint*vec3(.55,.68,.82),tint*vec3(.39,.5,.68),weather.w);
 vec3 direct=mix(tint,vec3(1.,.889,.701),sat(glare*.52));
 float illum=1.-weather.w*.36;
 float jitter=(hash(gl_FragCoord.xy)-.5)*.38;
 float opacity=1.;
 vec3 result=vec3(0.);
 float damp=weather.z;
 float profile=weather.x;
 float dense=weather.y;
 float baseFalloff=1./max(8.,profile);
 const int count=20;
 for(int i=0;i<count;i++){
    float edge=float(i)/float(count);
    float edge2=(float(i)+1.)/float(count);
    float t=(float(i)+.5+jitter)/float(count);
    float dist=lengthM*t*(.4+.6*t);
    float segment=lengthM*(edge2-edge)*(.4+.6*(edge+edge2));
    vec3 pos=positionLocal+dist*ray;
    vec3 map=textureLod(bottom,pos.xz/12288.+.5,0.).rgb;
    float ground=dot(map.rg,vec2(4080.,15.9375));
    float above=max(0.,pos.y-ground);
    float height=above*baseFalloff;
    float block=smoothstep(-24.,60.,above-map.b*728.);
    vec3 p=pos-drift*vec3(1.,.043,1.);
    vec3 low=p*vec3(.00057,.00143,.00061)+vec3(.255,.433,.208);
    vec3 mid=vec3(p.z*.79+p.x*.58,p.y,.79*p.x-.58*p.z);
    float rolls=haze(low);
    float billows=haze(mid*vec3(.00211,.00415,.00141)+.33*rolls+vec3(.38,phase*.001,.145));
    float aerosol=smoothstep(.08,.92,rolls*.82+billows*.37);
    float draw=exp(-height*(.46+.88*(1.-damp)));
    float strata=.31+.69*smoothstep(0.,.24,height);
    float density=draw*strata*(.116+.76*aerosol+.47*billows*billows);
    // Sheltered hollows retain condensate. Wind scours a thin, fast
    // suspended layer off exposed crests in the dry and frozen climates.
    if(above<64.){
      vec3 weathered=vec3(p.z*.72+p.x*.69,p.y,p.x*.72-p.z*.69);
      float eddy=haze(weathered*vec3(.0055,.014,.0043)+vec3(.22,.07+phase*.003,.35));
      float veil=smoothstep(.36,.77,eddy*.64+billows*.36);
      float bank=exp(-above*.074)*(1.-smoothstep(30.,63.,above));
      density+=bank*veil*(.14+.47*damp+.23*min(2.,dense));
    }
    density+=exp(-.5*height)*.064*rolls;
    if(density<.001)continue;
    float cover=haze(low+sun*vec3(.062,.114,.062));
    float light=block*(.88-.43*cover)*lit;
    vec3 color=mix(shade,direct*illum,light);
    color+=vec3(.493,.328,.163)*glare*light*(1.-weather.w*.45);
    float transmit=exp(-segment*.001*dense*density*altitudeMix);
    result+=opacity*color*(1.-transmit);
    opacity*=transmit;
    if(opacity<.024)break;
 }
 gl_FragColor=vec4(source.rgb*opacity+result,source.a);
}`


export function valleyAir(scene:Scene, camera:Camera, region:Region, theme:Theme, sun:Vector3){
 const volume=scene.getMaterialByName('Horizon')?.getActiveTextures().find(t=>t.is3D)
 if(scene.getEngine().version<2||!volume)return
 const pipeline=pipelineOf(scene)
 if(!pipeline)shadeGround(scene)
 const floor=poolMap(scene,region,sun)
 const [height,density,r,g,b]=phases[theme]
 const port=region.site && scene.getTextureByName('Terminal • work lights and structural proximity')
 const basin=region.site && scene.getTransformNodeByName('Basin • '+theme)
 // The flight-line and outlying terminals use different cell pitches in
 // port/irradiance. Reuse their baked warm/cool energy in the air as well.
 const step=theme==='alpine'?22:theme==='ice'?36:35
 const base=(region.site?.base??0)-(theme==='alpine'?0:5*step)
 const field:Medium={
   origin: new Vector3(), anchor:new Vector3(), sun:sun.clone(),
   port:!!port,amount:0,time:0,
   bind(effect){
     effect.setTexture('bottom',floor)
     effect.setTexture('bank',volume)
     effect.setTexture('portFlux',port||volume)
     effect.setVector3('sun',field.sun)
     effect.setFloat('altitudeMix',field.amount)
     effect.setVector3('positionLocal',field.origin)
     effect.setFloat4('grid',step,base,port?1:0,region.sea)
     const wind=state.wind_m_s,seconds=state.seconds
     if(state.transport_m)effect.setFloat3('drift',...state.transport_m)
     else effect.setFloat3('drift',wind[0]*seconds,wind[1]*seconds,wind[2]*seconds)
     effect.setFloat3('tint',r,g,b)
     effect.setFloat4('weather',height,density*(.72+.31*state.cloud+.52*state.precipitation+clamp(6600/state.visibility_m)*.45),
       theme==='marsh'?.73+.27*state.precipitation:state.precipitation,state.cloud)
   }
 }
 let state:PlanetWeather
 const uniforms=['inverseProjection','screenProjection','cameraWorld','weather','sun','drift','positionLocal','clipRange','phase','altitudeMix','tint']
 const wrapper=pipeline&&new EffectWrapper({engine:scene.getEngine(),name:'Valley atmosphere',
   fragmentShader:Effect.ShadersStore.gravityValleyFragmentShader
     .replace('float sat(',response+'float sat(')
     .replace('source.rgb*opacity+result','source.rgb*opacity+adopt(result/max(.001,1.-opacity))*(1.-opacity)')
     .replace('float obstacle=contact(','float obstacle=0.*contact('),
   uniformNames:uniforms,samplerNames:['sceneDepth','bottom','bank','textureSampler']})
 if(pipeline&&wrapper){
   const inverse=Matrix.Identity()
   pipeline.veil={wrapper,active:()=>field.amount>0,apply(effect){
     field.bind(effect)
     camera.getProjectionMatrix().invertToRef(inverse)
     effect.setMatrix('inverseProjection',inverse)
     effect.setMatrix('screenProjection',camera.getProjectionMatrix())
     effect.setMatrix('cameraWorld',camera.getWorldMatrix())
     effect.setFloat2('clipRange',camera.minZ,camera.maxZ)
     effect.setFloat('phase',state.seconds)
     effect.setFloat('altitudeMix',field.amount*smooth(.12,1.2,pipeline.frame.haze[2]))
   }}
 }
 return {
   update(active:boolean,weather:PlanetWeather,eye:Vector3,light:Vector3,east:number,altitude:number,south:number){
     state=weather
     // During service the table lifts the ship after the flight clock
     // stops. The port walls and the survey keep moving under the camera.
     const level=basin?.isEnabled()?-basin.position.y:altitude
     field.origin.set(eye.x+east,eye.y+level,eye.z+south)
     field.anchor.set(east,level,south)
     field.sun.copyFrom(light)
     field.time=weather.seconds
     field.amount=active?1-smooth(2500,7100,field.origin.y):0
     if(scene.activeCamera===camera)fields.set(scene,field)
     else if(fields.get(scene)===field)fields.delete(scene)
   },
   dispose(){
     if(fields.get(scene)===field)fields.delete(scene)
     if(pipeline&&pipeline.veil?.wrapper===wrapper)pipeline.veil=undefined
     wrapper?.dispose()
     floor.dispose()
   }
 }
}
