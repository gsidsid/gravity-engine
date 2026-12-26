import { EffectWrapper } from '@babylonjs/core/Materials/effectRenderer'
import type { Effect } from '@babylonjs/core/Materials/effect'
import type { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture'
import type { Camera } from '@babylonjs/core/Cameras/camera'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Pipeline } from './pipeline'
import { response } from './glsl'
import type { PlanetWeather } from '../view/planet'
import { clamp } from '../simulation/frames'
import { smooth } from '../view/navigation'

// Mist and dust that lie in a valley, integrated over the shaded frame.
const source = `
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

/** Valley air for the light stage. `phase` is height, density and tint. */
export function litValley(
  light: Pipeline,
  camera: Camera,
  floor: RawTexture,
  volume: BaseTexture,
  phase: readonly number[],
  marsh: boolean,
  sun: Vector3,
) {
  const [height, density, r, g, b] = phase
  const inverse = Matrix.Identity()
  const wrapper = new EffectWrapper({
    engine: camera.getEngine(),
    name: 'Valley atmosphere',
    fragmentShader: source
      .replace('float sat(', response + 'float sat(')
      .replace('source.rgb*opacity+result', 'source.rgb*opacity+pack(unpack(adopt(result/max(.001,1.-opacity)))*shown)*(1.-opacity)')
      .replace('uniform float phase,altitudeMix;', 'uniform float phase,altitudeMix,shown;')
      // Under a closed cloud deck the light on the mist is grey, not blue.
      .replace('tint*vec3(.39,.5,.68)', 'tint*vec3(.47,.5,.53)')
      .replace('float obstacle=contact(', 'float obstacle=0.*contact('),
    uniformNames: ['inverseProjection', 'screenProjection', 'cameraWorld', 'weather', 'sun', 'drift',
      'positionLocal', 'clipRange', 'phase', 'altitudeMix', 'tint', 'shown'],
    samplerNames: ['sceneDepth', 'bottom', 'bank', 'textureSampler'],
  })
  let state: PlanetWeather
  let amount = 0
  const origin = new Vector3()
  const incoming = sun.clone()
  const apply = (effect: Effect) => {
    effect.setTexture('bottom', floor)
    effect.setTexture('bank', volume)
    camera.getProjectionMatrix().invertToRef(inverse)
    effect.setMatrix('inverseProjection', inverse)
    effect.setMatrix('screenProjection', camera.getProjectionMatrix())
    effect.setMatrix('cameraWorld', camera.getWorldMatrix())
    effect.setVector3('sun', incoming)
    effect.setFloat2('clipRange', camera.minZ, camera.maxZ)
    // Heavy snow or dust hides the valley before its own mist can show.
    effect.setFloat('altitudeMix', amount * smooth(0.12, 1.2, light.frame.haze[2]))
    effect.setFloat('shown', light.frame.shown)
    effect.setVector3('positionLocal', origin)
    const [x, y, z] = state.transport_m ?? state.wind_m_s.map((v) => v * state.seconds)
    effect.setFloat3('drift', x, y, z)
    effect.setFloat('phase', state.seconds)
    effect.setFloat3('tint', r, g, b)
    effect.setFloat4(
      'weather',
      height,
      density * (0.72 + 0.31 * state.cloud + 0.52 * state.precipitation + clamp(6600 / state.visibility_m) * 0.45),
      marsh ? 0.73 + 0.27 * state.precipitation : state.precipitation,
      state.cloud,
    )
  }
  light.veil = { wrapper, apply, active: () => amount > 0 }
  return {
    update(active: boolean, weather: PlanetWeather, eye: Vector3, toward: Vector3, east: number, altitude: number, south: number) {
      state = weather
      origin.set(eye.x + east, eye.y + altitude, eye.z + south)
      incoming.copyFrom(toward)
      amount = active ? 1 - smooth(2500, 7100, origin.y) : 0
    },
    dispose() {
      if (light.veil?.wrapper === wrapper) light.veil = undefined
      wrapper.dispose()
      floor.dispose()
    },
  }
}
