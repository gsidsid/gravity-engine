import { EffectWrapper } from '@babylonjs/core/Materials/effectRenderer'
import type { Effect } from '@babylonjs/core/Materials/effect'
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture'
import type { Camera } from '@babylonjs/core/Cameras/camera'
import type { Pipeline } from '../light/pipeline'
import { response } from '../light/glsl'
import { dustShader, dustUniforms, dustSamplers } from '../entrainment/index.ts'
import { liftVolume } from '../extraction/volume'
import { smooth } from '../view/navigation'
import type { Medium } from '../view/weather'
import { deckFor, liftUniforms } from './deck'
import { exhaustUniforms, propulsionFor } from './propulsion'
import { refraction } from './refraction'

// The existing depth-resolved veil already sees opaque light and the plume
// transparencies. Compose all media here, before temporal reconstruction.
// Outside an elevator region omit the whole chamber shader at compile time.
const outside = `
precision highp float;
varying vec2 vUV;
uniform highp sampler2D textureSampler,sceneDepth;
uniform vec2 clipRange;
uniform vec3 sun;
`
const air = `
uniform highp sampler3D bank;
uniform highp sampler2D bottom;
uniform vec2 surveyed; // the middle of the map of heights
uniform vec3 positionLocal,weatherDrift,tint;
uniform mat4 cameraWorld;
uniform vec4 weather,projection,grid;
uniform float altitudeMix,shown,inside,beat;
float linearDepth(vec2 uv){
  float z=textureLod(sceneDepth,uv,0.).r;
#ifdef USE_REVERSE_DEPTHBUFFER
  return clipRange.x/(z+(1.-z)*(clipRange.x/clipRange.y));
#else
  return clipRange.x/(1.-z+z*(clipRange.x/clipRange.y));
#endif
}
${dustShader}
${refraction}

// Integrate extinction and visible skylight separately. The tint and solar
// phase are constant on a view ray. Only the density and terrain horizon
// require sampling. Put more samples near the eye for the low ground layer.
vec3 valley(vec3 background,vec3 ray,float range,float jitter){
  if(range<7.||altitudeMix<.001)return background;
  float lengthM=min(5450.,range);
  int steps=lengthM<225.?4:lengthM<1100.?7:10;
  float inv=1./float(steps);
  float trans=1.,direct=0.;
  for(int i=0;i<10;i++){
    if(i>=steps)break;
    float middle=(float(i)+.5)*inv;
    float t=middle+(jitter-.5)*.58*inv;
    float ds=lengthM*inv*(.4+1.2*middle);
    vec3 p=positionLocal+ray*lengthM*t*(.4+.6*t);
    vec3 land=textureLod(bottom,(p.xz-surveyed)/12288.+.5,0.).rgb;
    float ground=max(grid.w,dot(land.rg,vec2(4080.,15.9375)));
    float above=max(0.,p.y-ground);
    float h=above/weather.x;
    if(h>7.)continue;
    p-=weatherDrift*vec3(1.,.043,1.);
    vec3 breeze=p*vec3(.00057,.00143,.00061)+vec3(.255,.433,.208);
    float cloud=textureLod(bank,breeze,0.).r;
    vec3 eddy=vec3(.79*p.z+.58*p.x,p.y,.79*p.x-.58*p.z);
    float rolls=textureLod(bank,eddy*vec3(.00211,.00415,.00141)+cloud*.33,0.).r;
    float phase=smoothstep(.08,.92,cloud*.82+rolls*.37);
    float layer=exp(-h*(1.34-.88*weather.z))*(.31+.69*smoothstep(.0,.24,h));
    float density=layer*(.116+.76*phase+.47*rolls*rolls);
    density+=exp(-above*.074)*smoothstep(.34,.79,rolls)*(.24+.47*weather.z);
    float tau=ds*.001*weather.y*density*altitudeMix;
    float next=trans*exp(-tau);
    float horizon=smoothstep(-24.,60.,above-728.*land.b);
    direct+=(trans-next)*horizon*(.91-.43*cloud);
    trans=next;
    if(trans<.02)break;
  }
  if(trans>.99999)return background;
  float day=smoothstep(-.16,.14,sun.y);
  float mu=clamp(dot(sun,ray),-1.,1.);
  float g=.69-.14*weather.z;
  float q=1.+g*g-2.*g*mu;
  float lobe=min(7.,(1.-g*g)/(q*sqrt(q)));
  vec3 shade=tint*tint*mix(vec3(.24,.354,.485),vec3(.235,.251,.281),weather.w);
  shade=mix(vec3(.005,.009,.016),shade,day);
  vec3 sunlit=mix(tint*tint,vec3(1.,.794,.514),.27);
  sunlit*=1.-.54*weather.w;
  sunlit+=vec3(.126,.086,.045)*lobe*(1.-weather.w*.74);
  vec3 scatter=shade*(1.-trans)+(sunlit-shade)*direct*smoothstep(.015,.31,sun.y);
  return background*trans+scatter*shown;
}

void main(){
  vec3 lensRay=vec3((vUV-projection.zw)/projection.xy,-1.);
  vec3 ray=normalize(mat3(cameraWorld)*lensRay);
  float range=linearDepth(vUV)*length(lensRay);
  vec2 bend=exhaustBend(ray,range);
  vec4 plate=textureLod(textureSampler,vUV+bend,0.);
#ifdef HAS_DECK
  if(inside>.5)plate=ventilate(plate);
#endif
  if(altitudeMix<.001 && dustSite.w<=0.){gl_FragColor=plate;return;}
  // A new pattern each frame, which the temporal pass averages away. A still
  // one shows as a weave in the sky and in far haze.
  float jitter=fract(52.9829189*fract(dot(gl_FragCoord.xy+5.588238*beat,vec2(.06711056,.00583715))));
  vec3 lit=valley(unpack(plate.rgb),ray,range,jitter);
  vec4 dustColumn=liftDust(ray,range,jitter);
  gl_FragColor=vec4(pack(lit*dustColumn.a+dustColumn.rgb*shown),plate.a);
}
`

export function installAtmosphere(
  light: Pipeline,
  camera: Camera,
  volume: BaseTexture,
  field: Medium,
  hasDeck: boolean,
) {
  const scene = camera.getScene()
  const wrapper = new EffectWrapper({
    engine: camera.getEngine(),
    name: 'Flight atmosphere',
    fragmentShader: (hasDeck ? '#define HAS_DECK\n' + liftVolume : outside) + response + air,
    uniformNames: [
      ...(hasDeck ? liftUniforms : ['clipRange', 'sun']),
      ...dustUniforms,
      ...exhaustUniforms,
      'cameraWorld',
      'projection',
      'positionLocal',
      'weatherDrift',
      'weather',
      'tint',
      'grid',
      'surveyed',
      'shown',
      'altitudeMix',
      'inside',
      'beat',
    ],
    samplerNames: [
      'textureSampler',
      'sceneDepth',
      'bottom',
      'bank',
      ...dustSamplers,
      ...(hasDeck ? ['turbulence'] : []),
    ],
  })
  const room = () => (hasDeck ? deckFor(scene) : undefined)
  const amount = () => field.amount * smooth(0.12, 1.2, light.frame.haze[2])
  light.veil = {
    wrapper,
    active: () => amount() > 0.001 || field.dust || !!room() || !!propulsionFor(scene)?.count,
    apply(effect: Effect) {
      field.bind(effect)
      const p = camera.getProjectionMatrix().m
      effect.setFloat4('projection', 0.5 * p[0], 0.5 * p[5], 0.5 - 0.5 * p[8], 0.5 - 0.5 * p[9])
      effect.setMatrix('cameraWorld', camera.getWorldMatrix())
      effect.setFloat2('clipRange', camera.minZ, camera.maxZ)
      effect.setFloat('altitudeMix', amount())
      effect.setFloat('shown', light.frame.shown)
      effect.setFloat('beat', scene.getFrameId() % 64)
      if (hasDeck) {
        const deck = room()
        effect.setFloat('inside', Number(!!deck))
        if (deck) deck.apply(effect)
        else effect.setTexture('turbulence', volume)
      }
    },
  }
  return () => {
    if (light.veil?.wrapper === wrapper) light.veil = undefined
    wrapper.dispose()
  }
}
