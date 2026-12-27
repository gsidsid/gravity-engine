import { Constants } from '@babylonjs/core/Engines/constants'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { Scene } from '@babylonjs/core/scene'
import type { Outlet } from '../districts'
import type { WorldKey } from '../simulation/worlds'
import { Shell, X, Y, type Coating, type V, type Axes } from '../vessel/geometry'
import { random } from '../land/field'
import { exhausts, type Spot } from './placement'

export function emitters(outlets: readonly Outlet[]) {
  type Source = Spot & { radius: number }
  const power: Source[] = [],
    cooling: Source[] = []
  for (const o of exhausts(outlets)) {
    const signal = o.kind === 'power'
    ;(signal ? power : cooling).push({
      position: [...o.position],
      turn: 0,
      radius: o.radius,
      phase: Math.min(0.999999, o.seed / 4294967296) + (signal ? 1 : 0),
    })
  }
  return { power, cooling }
}

// The proxy is sheared in the wind direction in the vertex shader. Rays
// are integrated between the real entry and exit of a bounded volume.
export function column() {
  const g = new Shell(),
    paint: Coating = [0, 0.81, 0]
  for (const k of [-1, 1]) {
    g.face(
      [
        [k, 0, -1],
        [k, 1, -1],
        [k, 1, 1],
        [k, 0, 1],
      ],
      paint,
      [k, 0, 0],
    )
    g.face(
      [
        [-1, 0, k],
        [-1, 1, k],
        [1, 1, k],
        [1, 0, k],
      ],
      paint,
      [0, 0, k],
    )
    const h = 0.5 + 0.5 * k
    g.face(
      [
        [-1, h, -1],
        [-1, h, 1],
        [1, h, 1],
        [1, h, -1],
      ],
      paint,
      [0, k, 0],
    )
  }
  return g
}

// One recessed amber cap on either side of the stationary discharge ring.
// The impeller bearing moves with a different part. Its base is 550 mm
// above the grille datum and the discharge anchor sits 1205 mm above that.
export function obstructionLights() {
  const g = new Shell(true),
    up: Axes = [Y, X, [0, 0, -1]]
  const dark: Coating = [0x252e36, 0.48, 0],
    cap: Coating = [0xc1c7c2, 0.26, 1]
  const lamp: Coating = [0xff8232, 0.19, 3],
    lens: Coating = [0xb84d29, 0.174, 2]
  for (const s of [-1, 1]) {
    const a: V = [5.727 * s, -0.016, 0]
    g.band(dark, a, 0, 0.029, 0.097, 0, 0.004, 15, up)
    g.turn(
      cap,
      a,
      [
        [0.023, 0.093],
        [0.047, 0.084],
        [0.061, 0.065],
        [0.16, 0.057],
        [0.179, 0.071],
      ],
      16,
      up,
    )
    g.band(dark, a, 0.143, 0.156, 0.061, 0, 0.002, 16, up)
    g.band(dark, a, 0.169, 0.211, 0.073, 0, 0.004, 16, up)
    g.turn(
      lens,
      a,
      [
        [0.211, 0.064],
        [0.243, 0.059],
        [0.368, 0.054],
        [0.401, 0.033],
        [0.406, 0],
      ],
      16,
      up,
    )
    for (let j = 0; j < 5; j++) {
      const y = 0.228 + j * 0.026
      g.band(lamp, a, y, y + 0.017, 0.063 - j * 0.001, 0.055 - j * 0.001, 0.002, 16, up)
    }
    g.band(cap, a, 0.36, 0.38, 0.062, 0, 0.004, 16, up)
    for (const side of [-1, 1])
      g.pipe(dark, [a[0] + side * 0.066, 0.177, 0], [a[0] + side * 0.061, 0.355, 0], 0.006, 5)
  }
  return g
}

const common = `
precision highp float;
uniform mat4 viewProjection,projection;
uniform vec3 sun,wind,mist;
uniform float seconds,density,air;
varying vec3 observer,volume;
varying vec4 vent;
varying vec2 drift;
`
const vertexSource =
  common +
  `
attribute vec3 position;
attribute vec4 duty;
uniform vec3 cameraPosition;
#include<instancesDeclaration>
void main(){
  #include<instancesVertex>
  bool power=duty.x>=1.;
  float phase=fract(duty.x);
  float radius=duty.y;
  float height=(power?39.:12.6)*(.871+.291*phase);
  float reach=radius+height*.351;
  observer=cameraPosition-finalWorld[3].xyz;
  drift=wind.xz/(3.8+.69*length(wind.xz))*1.27;
  vec3 p=position*vec3(reach,height,reach);
  p.xz+=drift*p.y;
  volume=p;
  vent=vec4(radius,height,reach,phase);
  gl_Position=viewProjection*vec4(p-observer,0.)+projection[3];
}`

const fragmentSource =
  common +
  `
uniform sampler2D field;
float fog(vec3 p){
  vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  vec2 q=i.xz+vec2(39.,17.)*i.y;
  vec2 slices=texture2D(field,(q+f.xz+.5)/128.).rg;
  return mix(slices.x,slices.y,f.y);
}
vec3 upright(vec3 point){return vec3(point.xz-drift*point.y,point.y).xzy;}
void main(){
  vec3 ray=normalize(volume-observer);
  vec3 O=upright(observer),D=upright(ray);
  vec3 lower=vec3(-vent.z,0.,-vent.z),upper=vec3(vent.z,vent.y,vent.z);
  vec3 inv=sign(D)/max(vec3(.000001),abs(D));
  vec3 a=(lower-O)*inv,b=(upper-O)*inv;
  vec3 lo=min(a,b),hi=max(a,b);
  float start=max(max(lo.x,lo.y),lo.z);
  float finish=min(min(hi.x,hi.y),hi.z);
  bool within=start<=0.;
  if(within==gl_FrontFacing)discard;
  start=max(.031,start);
  if(finish<=start)discard;
  float travel=length(observer);
  bool power=vent.x>2.;
  float rate=power?.69+.083*cos(seconds*.483+vent.w*41.):
    smoothstep(-.858,.103,cos(seconds*(.17+.12*vent.w)+vent.w*93.193));
  float fade=1.-smoothstep(power?916.:370.,power?1420.:644.,travel);
  if(rate*fade<.001)discard;
  float day=smoothstep(-.17,.313,sun.y);
  float forward=max(0.,dot(ray,sun));
  float age=seconds*(power?3.3:1.497);
  float steps=travel<117.?19.:travel<298.?13.:9.;
  float dt=(finish-start)/steps;
  float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  float transmission=1.,weighted=0.,lit=0.;
  for(int i=0;i<19;i++){
    if(float(i)>=steps)break;
    float t=start+(float(i)+jitter)*dt;
    vec3 p=O+t*D;
    float f=p.y/vent.y;
    float width=vent.x+vent.y*f*(.119+.134*f);
    float first=.921*vent.x;
    // At the lip the discharge is vertical. It entrains crosswind over
    // the next two diameters, with a buoyant, widening turbulent edge.
    p.xz+=drift*p.y*exp(-p.y/(first+.1));
    vec3 q=p/(vent.x*.67+.33);
    q.y-=age;
    q.x+=139.*vent.w;q.z+=vent.w*71.;
    vec2 roll=vec2(fog(q*.413),fog(q.zxy*.473+5.73))-.5;
    p.xz+=roll*width*.93;
    float radius=length(p.xz)/width;
    if(radius>1.277)continue;
    float smoke=.53*fog(q*.897)+.31*fog(q*1.981+roll.x)+.16*fog(q*4.728);
    float profile=1.-smoothstep(.16,.967,radius+.748*(.51-smoke));
    float condensate=smoothstep(.008,.169,f)*(1.-smoothstep(.317,1.,f));
    // Diameter-normalized optical depth for a saturated stack and
    // intermittent tertiary service exhaust. The lip stays transparent.
    float strength=power?.046+.435*smoke:.017+.23*smoke;
    float tau=strength*profile*condensate*dt*air*rate/max(1.,vent.x*.49);
    float extinction=transmission*(1.-exp(-tau));
    weighted+=extinction*t;
    lit+=extinction*clamp(.363+.491*smoke+.217*f+.166*dot(p.xz/width,sun.xz),.22,1.);
    transmission-=extinction;
  }
  float alpha=1.-transmission;
  if(alpha<.0041)discard;
  float mean=weighted/alpha;
#ifdef WEBGL2
  vec4 anchor=viewProjection*vec4(mean*ray,0.)+projection[3];
#ifdef IS_NDC_HALF_ZRANGE
  gl_FragDepth=anchor.z/anchor.w;
#else
  gl_FragDepth=.5+.5*anchor.z/anchor.w;
#endif
#endif
  float back=pow(forward,11.)*.479;
  vec3 color=mix(vec3(.193,.232,.269),vec3(.789,.828,.875)+vec3(.489,.414,.248)*back,day);
  color*=.389+.876*lit/alpha;
  color+=vec3(.092,.041,.009)*(1.-day)*float(power);
  float haze=exp(-mean*min(.0021,density+.000043));
  gl_FragColor=vec4(mix(mist,color,haze),alpha*fade*.811);
}`

function noise(scene: Scene) {
  // Store adjacent vertical slices in the two filtered channels. A
  // trilinear sample then costs one texture lookup and a single mix.
  const rng = random(0x4da1a1)
  const bytes = new Uint8Array(128 * 128 * 4)
  for (let i = 0; i < bytes.length; i += 4) bytes[i] = Math.round(rng() * 255)
  for (let y = 0; y < 128; y++)
    for (let x = 0; x < 128; x++)
      bytes[(x + 128 * y) * 4 + 1] = bytes[(((x + 39) % 128) + 128 * ((y + 17) % 128)) * 4]
  const tex = RawTexture.CreateRGBATexture(
    bytes,
    128,
    128,
    scene,
    false,
    false,
    Texture.BILINEAR_SAMPLINGMODE,
  )
  tex.wrapU = tex.wrapV = Texture.WRAP_ADDRESSMODE
  tex.name = 'Exhaust • entrainment'
  return tex
}
export function release(scene: Scene, world: Pick<WorldKey,'theme'>) {
  let field: RawTexture | undefined, mat: ShaderMaterial | undefined
  const current = new Vector3()
  return {
    material() {
      if (mat) return mat
      field = noise(scene)
      mat = new ShaderMaterial(
        'Heated condensate',
        scene,
        { vertexSource, fragmentSource },
        {
          attributes: ['position', 'duty'],
          uniforms: [
            'world',
            'viewProjection',
            'projection',
            'cameraPosition',
            'seconds',
            'density',
            'mist',
            'wind',
            'sun',
            'air',
          ],
          samplers: ['field'],
          needAlphaBlending: true,
        },
      )
      mat.setTexture('field', field)
      mat.setFloat('air', world.theme === 'ice' ? 1.77 : world.theme === 'badlands' ? 0.371 : 1.19)
      mat.backFaceCulling = false
      mat.alphaMode = Constants.ALPHA_COMBINE
      mat.disableDepthWrite = true
      return mat
    },
    update(t: number, sun: Vector3, wind: readonly number[]) {
      if (!mat) return
      current.copyFromFloats(wind[0] || 0, 0, wind[2] || 0)
      mat
        .setVector3('sun', sun)
        .setVector3('wind', current)
        .setColor3('mist', scene.fogColor)
        .setFloat('seconds', t)
        .setFloat('density', scene.fogDensity)
    },
    dispose() {
      mat?.dispose()
      field?.dispose()
    },
  }
}
