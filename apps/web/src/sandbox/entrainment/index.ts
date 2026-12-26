import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture.js'
import { Texture } from '@babylonjs/core/Materials/Textures/texture.js'
import type { Effect } from '@babylonjs/core/Materials/effect'
import type { Scene } from '@babylonjs/core/scene'
import type { Elevations } from '../simulation/relief.ts'
import type { Tick } from '../simulation/schema.ts'
import type { Theme } from '../simulation/worlds.ts'
import { dustField, resolution } from './field.ts'

export const dustUniforms = ['dustSite', 'dustRect', 'dustTone', 'dustFlow', 'dustSlope']
export const dustSamplers = ['dustMap']

// Trace just the shallow, occupied part of the local column. The opaque
// scene hit bounds the integral even when the eye is inside the plume.
export const dustShader = `
uniform highp sampler2D dustMap;
uniform vec4 dustSite,dustRect,dustTone,dustFlow,dustSlope;

vec4 liftDust(vec3 ray,float lengthM,float jitter){
  vec4 vacuum=vec4(0.,0.,0.,1.);
  if(dustSite.w<=0.)return vacuum;
  // Shear the ray into a local tangent frame. Its parameter is still in
  // view metres, so the opaque depth test and extinction integral agree.
  vec3 eye=positionLocal,dir=ray;
  eye.y-=dot(eye.xz-dustSlope.xy,dustSlope.zw);
  dir.y-=dot(ray.xz,dustSlope.zw);
  vec3 lo=vec3(dustRect.x,dustSite.y-.06,dustRect.y)-eye;
  vec3 hi=vec3(dustRect.z,dustSite.y+3.16,dustRect.w)-eye;
  vec3 inv=mix(vec3(-1.),vec3(1.),step(vec3(0.),dir))/max(abs(dir),vec3(.00001));
  vec3 a=min(lo*inv,hi*inv),b=max(lo*inv,hi*inv);
  float start=max(0.,max(a.x,max(a.y,a.z)));
  float stop=min(lengthM,min(b.x,min(b.y,b.z)));
  if(stop<=start)return vacuum;
  float span=stop-start;
  float depth=0.,hot=0.;
  // Concentrate taps near ground level. At grazing angles the ray crosses
  // several independent jets instead, so take more, evenly spaced taps.
  float curve=smoothstep(.03,.3,abs(dir.y))*.76;
  int count=span>10.?9:6;
  float stepM=span/float(count);
  for(int i=0;i<9;++i){
    if(i>=count)break;
    float t=(float(i)+.31+.38*jitter)/float(count);
    float f=t*(1.-curve+curve*t);
    vec3 p=eye+dir*mix(start,stop,dir.y<0.?1.-f:f);
    vec2 uv=(p.xz-dustSite.xz)*dustSite.w;
    vec4 column=textureLod(dustMap,uv,0.);
    if(dot(column.rgb,vec3(1.))<.002)continue;
    float above=max(0.,p.y-dustSite.y);
    vec3 eddy=vec3(p.x-dustFlow.x,above*1.9-.73*dustFlow.z,p.z-dustFlow.y);
    float roll=textureLod(bank,eddy*.017,0.).r;
    float tuft=textureLod(bank,eddy.zxy*.057+roll*.087,0.).r;
    float curl=smoothstep(.12,.87,roll*.62+tuft*.58);
    float y=above/(.68+curl*(.74+.24*dustFlow.w));
    vec3 band=max(vec3(0.),1.-abs((vec3(y)-vec3(.03,.38,1.01))*vec3(2.6,1.24,.84)));
    float ds=stepM*(1.-curve+2.*curve*(float(i)+.5)/float(count));
    float q=ds*(.49+.94*curl);
    depth+=q*dot(column.rgb,band*band*vec3(.93,.46,.263));
    hot+=q*column.a*band.x;
  }
  float light=smoothstep(-.19,.17,sun.y)*(1.-.89*dustTone.a);
  float mu=max(0.,dot(sun,ray));
  float forward=.15+.72*mu*mu*mu*mu;
  vec3 skylight=vec3(.022,.036,.056)+vec3(.136,.169,.202)*dustTone.a;
  vec3 color=dustTone.rgb*(skylight+light*(vec3(.626,.615,.602)+forward));
  color+=vec3(.128,.241,.43)*min(1.,hot/(depth+.002));
  float trans=exp(-depth);
  return vec4(color*(1.-trans),trans);
}
`

export function createDust(scene: Scene, theme: Theme, region?: Elevations) {
  const field = dustField(theme, region)
  let map: RawTexture | undefined,
    disposed = false
  const resumed = scene.getEngine().onContextRestoredObservable.add(() => {
    if (field.active) map?.update(field.pixels)
  })
  return {
    get active() {
      return field.active
    },
    update(t: Tick, power: number, seconds: number) {
      if (disposed || !field.update(t, power, seconds)) return
      if (map) map.update(field.pixels)
      else {
        map = RawTexture.CreateRGBATexture(
          field.pixels,
          resolution,
          resolution,
          scene,
          false,
          false,
          Texture.BILINEAR_SAMPLINGMODE,
        )
        map.name = 'Surface entrainment'
        map.wrapU = map.wrapV = Texture.CLAMP_ADDRESSMODE
      }
    },
    bind(effect: Effect) {
      if (!map || !field.active) {
        effect.setFloat4('dustSite', 0, 0, 0, 0)
        return
      }
      effect.setTexture('dustMap', map)
      effect.setFloatArray4('dustSite', field.site)
      effect.setFloatArray4('dustRect', field.rect)
      effect.setFloatArray4('dustTone', field.tone)
      effect.setFloatArray4('dustFlow', field.flow)
      effect.setFloatArray4('dustSlope', field.slope)
    },
    dispose() {
      resumed.remove()
      disposed = true
      map?.dispose()
      map = undefined
      field.clear()
    },
  }
}
