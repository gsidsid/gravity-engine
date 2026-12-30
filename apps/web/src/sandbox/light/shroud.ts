import { Constants } from '@babylonjs/core/Engines/constants'
import { RawTexture3D } from '@babylonjs/core/Materials/Textures/rawTexture3D'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import { distanceField, soften } from './field'
import { camera, response } from './glsl'

// Air around a moving hull. The hull's own shape is kept as a small distance
// field, so shock layer, wake and vapour fit any ship without extra geometry.

export type Flow = {
  /** Direction of travel through the air, body axes, unit length. */
  ahead: [number, number, number]
  mach: number
  /** 0 to 1, brightness of the shock layer. */
  shock: number
  /** Heating before visible attenuation. This sets the length of the wake. */
  heat: number
  /** 0 to 1, water condensing in the expansion around the hull. */
  vapour: number
  time: number
}
export const stillAir = (): Flow => ({ ahead: [1, 0, 0], mach: 0, shock: 0, heat: 0, vapour: 0, time: 0 })

/** The incident heat load is positive even while taxiing. Only hot enough
 * air radiates visibly. Use the worker's recovery law for the current flow
 * (environment/skin.rs, cp of air = 1005 J/kg/K). Skin reports can be 0.1 s
 * old, so use them only when the current atmosphere is unavailable. */
export function luminousShock(heat: number, speed: number, ambientK?: number, recordedK?: number) {
  const live = ambientK !== undefined && ambientK > 0 && Number.isFinite(ambientK) && speed >= 0 && Number.isFinite(speed)
  const k = live ? ambientK + 0.9 * speed * speed / 2010 : recordedK
  if (k === undefined || !(k > 0 && k < 1350)) return heat
  // Use the red (610 nm) response of embers below. Ease into the original
  // full glow with zero slope at 1350 K. The integrator squares amplitude.
  const red = Math.exp(23587 * (1 / 1350 - 1 / k))
  return heat * Math.sqrt(red + red ** 4 * (1 - red))
}

export function shapeOf(scene: Scene, meshes: readonly Mesh[]) {
  const soups = meshes.flatMap((m) => {
    const position = m.getVerticesData('position'),
      index = m.getIndices()
    return position && index ? [{ position, index }] : []
  })
  const field = distanceField(soups)
  soften(field)
  const bytes = new Uint8Array(field.data.length)
  for (let i = 0; i < bytes.length; i++) bytes[i] = Math.min(255, field.data[i] * 32)
  const texture = new RawTexture3D(
    bytes,
    ...field.size,
    Constants.TEXTUREFORMAT_R,
    scene,
    false,
    false,
    Constants.TEXTURE_BILINEAR_SAMPLINGMODE,
  )
  texture.name = 'Hull • distance field'
  texture.wrapU = texture.wrapV = texture.wrapR = Constants.TEXTURE_CLAMP_ADDRESSMODE
  return { texture, low: field.low, extent: field.size.map((n) => n * field.cell) }
}

export const shroudShader =
  `
precision highp float;
precision highp int;
in vec2 vUV;
layout(location=0) out vec4 outColor;` +
  camera +
  response +
  String.raw`
precision highp sampler3D;
uniform highp sampler2D depthMap;
uniform sampler3D hull;
uniform vec3 low,extent,ahead,sunLight,skyLight;
uniform mat4 toShip;
uniform vec4 air;        // mach, shock, vapour, seconds
uniform float heat;
uniform float frame;
float apart(vec3 p){
  vec3 q=(p-low)/extent,c=clamp(q,vec3(.004),vec3(.996));
  return textureLod(hull,c,0.).r*7.97+length((q-c)*extent);
}
float hash3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float cloud(vec3 p){
  vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  vec2 e=vec2(0.,1.);
  return mix(mix(mix(hash3(i),hash3(i+e.yxx),f.x),mix(hash3(i+e.xyx),hash3(i+e.yyx),f.x),f.y),
    mix(mix(hash3(i+e.xxy),hash3(i+e.yxy),f.x),mix(hash3(i+e.xyy),hash3(i+e.yyy),f.x),f.y),f.z);
}
void main(){
  // Keep the same ray interval and jittered samples for condensation.
  float trail=mix(5.,34.,heat);
  float depth=metres(textureLod(depthMap,vUV,0.).r);
  vec3 o=(toShip*vec4(observer[3].xyz,1.)).xyz,d=mat3(toShip)*(mat3(observer)*viewRay(vUV));
  vec3 a=low+min(vec3(0.),-ahead*trail),b=low+extent+max(vec3(0.),-ahead*trail);
  vec3 inv=1./(d+vec3(lessThan(abs(d),vec3(1e-6)))*1e-6),s=(a-o)*inv,l=(b-o)*inv;
  vec3 n=min(s,l),m=max(s,l);
  float t0=max(0.,max(n.x,max(n.y,n.z))),t1=min(depth,min(m.x,min(m.y,m.z)));
  if(t1<=t0)discard;
  float jitter=fract(52.9829189*fract(dot(gl_FragCoord.xy+5.588238*mod(frame,64.),vec2(.06711056,.00583715))));
  float unit=length(d),t=t0,span;
  vec3 side=normalize(cross(ahead,vec3(.13,.98,.11))),over=cross(side,ahead);
  vec3 sum=vec3(0.);float clear=1.;
  float stand=mix(.9,.34,smoothstep(1.,12.,air.x));
  // Short steps close to the hull, where the glow is thin, long ones outside.
  for(int i=0;i<44&&t<t1&&clear>.02;i++,t+=span/unit){
    float near=apart(o+d*t);
    span=max(.13,near*.42);
    float at=min(t+jitter*span/unit,t1);
    vec3 p=o+d*at;
    float r=apart(p),stride=min(span,(t1-t)*unit);
    float lead=(apart(p+ahead*.7)-r)/.7;
    vec3 q=vec3(dot(p,ahead),dot(p,side),dot(p,over));
    vec3 light=vec3(0.);float haze=0.;
    if(air.y>.002){
      // Compressed air glows hardest where the hull stops it.
      float front=smoothstep(-.25,.95,lead);
      float body=exp(-r/(stand*.55))*front;
      float bow=exp(-pow((r-stand)/(.16+.05*r),2.))*smoothstep(.1,.9,lead);
      // Everything the hull heated a moment ago is still behind it.
      float wake=0.,width=0.;
      for(int k=0;k<4;k++){
        float back=trail*(k==0?.05:k==1?.16:k==2?.38:.72);
        float far=apart(p+ahead*back),spread=.34+.045*back;
        float w=exp(-far*far/(spread*spread))*exp(-back/(trail*.33));
        wake+=w;
      }
      wake*=smoothstep(.35,-.35,lead);
      float run=q.x+air.w*72.;
      float threads=cloud(vec3(run*.16,q.yz*2.7))*.6+cloud(vec3(run*.37,q.yz*6.3))*.4;
      threads=smoothstep(.34,.78,threads);
      float flicker=.86+.28*cloud(vec3(run*.09,q.yz*.5));
      vec3 white=vec3(1.,.72,.44),orange=vec3(1.,.31,.075),rose=vec3(.93,.2,.26);
      light+=mix(orange,white,air.y*body)*body*2.3;
      light+=mix(rose,orange,.45)*bow*.5;
      light+=mix(rose*.75,orange,exp(-r*.8))*wake*(.1+threads)*.27;
      light*=air.y*air.y*flicker;
    }
    if(air.z>.002){
      // Air that expands past the widest section cools below its dew point.
      float ring=exp(-pow((lead+.22)/.16,2.))*exp(-r*.95)*smoothstep(.02,.25,r);
      float puff=smoothstep(.25,.75,cloud(vec3(q.x*.55+air.w*31.,q.yz*.9))*.65+cloud(vec3(q.x*1.7+air.w*47.,q.yz*2.6))*.35);
      haze=ring*puff*air.z*.8;
    }
    float fade=exp(-haze*stride);
    sum+=clear*(light*stride+(sunLight*.12+skyLight)*(1.-fade));
    clear*=fade;
  }
  if(clear>.9995&&luminance(sum)<.0004)discard;
  // The frame holds encoded light, so the background is added here.
  outColor=vec4(sum,clear);
}`
export const minglesShader =
  `
precision highp float;
in vec2 vUV;
layout(location=0) out vec4 outColor;` +
  response +
  `
uniform sampler2D lit,air;
void main(){
  vec4 a=texelFetch(air,ivec2(gl_FragCoord.xy),0);
  vec4 c=texelFetch(lit,ivec2(gl_FragCoord.xy),0);
  outColor=vec4(pack(unpack(c.rgb)*a.a+a.rgb),c.a);
}`

/** Light from hot skin, and what heat leaves behind. T follows the curve the
 * simulation uses: share(c) of the flux at an angle c to the flow. */
export const hotSkin = String.raw`
uniform mat4 toShip;
uniform vec4 skinK;      // nose, cabin, pod, drive
uniform vec4 stream;     // direction of travel in body axes, char 0 to 1
float portion(float c){return c>0.?.05+.95*pow(c,1.5):.05+.04*c;}
float skinHeat(vec3 p,vec3 n,float grain){
  float k=mix(mix(mix(skinK.w,skinK.z,smoothstep(-9.,-6.5,p.x)),skinK.y,smoothstep(3.5,6.5,p.x)),skinK.x,smoothstep(8.5,11.5,p.x));
  float t=k*pow(portion(dot(n,stream.xyz))/.52,.25);
  return mix(k,t,smoothstep(650.,900.,k))*(1.+.05*(grain-.5));
}
// Planck radiance at 610, 550 and 465 nm, eased for an eye that adapts.
vec3 embers(float t){
  vec3 e=vec3(1.,1.68,3.9)*exp(-vec3(23587.,26160.,30942.)/max(t,300.)+23587./1350.);
  float l=dot(e,vec3(.2126,.7152,.0722));
  return e*min(1.,pow(max(l,1e-9),-.36))*.75;
}
`
