import { Constants } from '@babylonjs/core/Engines/constants'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { Scene } from '@babylonjs/core/scene'
import { overlay } from '../renderer/overlay.ts'
import { streetInstance } from './instance.wgsl.ts'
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

const plume = /* wgsl */ `
varying observer: vec3f;
varying volume: vec3f;
varying vent: vec4f;
varying drift: vec2f;
`

export const releaseShader = {
  vertexSource: /* wgsl */ `
${streetInstance}
${plume}
uniform wind: vec3f;
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  let power = input.duty.x>=1.;
  let phase = fract(input.duty.x);
  let radius = input.duty.y;
  let height = select(12.6,39.,power)*(.871+.291*phase);
  let reach = radius+height*.351;
  let observer = uniforms.cameraPosition-streetWorld(input)[3].xyz;
  let wind = uniforms.wind.xz;
  let drift = wind/(3.8+.69*length(wind))*1.27;
  let p = input.position*vec3f(reach,height,reach);
  let volume = vec3f(p.xz+drift*p.y,p.y).xzy;
  vertexOutputs.volume = volume;
  vertexOutputs.observer = observer;
  vertexOutputs.drift = drift;
  vertexOutputs.vent = vec4f(radius,height,reach,phase);
  vertexOutputs.position = streetClip(observer-volume);
}
`,
  fragmentSource: /* wgsl */ `
${plume}
uniform viewProjection: mat4x4f;
uniform projection: mat4x4f;
uniform sun: vec3f;
uniform mist: vec3f;
uniform seconds: f32;
uniform density: f32;
uniform air: f32;
var field: texture_2d<f32>;
var fieldSampler: sampler;

fn fog(p: vec3f) -> f32 {
  let i = floor(p);
  let t = fract(p);
  let f = t*t*(3.-2.*t);
  let q = i.xz+vec2f(39.,17.)*i.y;
  let slices = textureSampleLevel(field,fieldSampler,(q+f.xz+.5)/128.,0.).rg;
  return mix(slices.x,slices.y,f.y);
}
fn upright(point: vec3f, drift: vec2f) -> vec3f {
  return vec3f(point.xz-drift*point.y,point.y).xzy;
}

@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let vent = input.vent;
  let sun = uniforms.sun;
  let boundary = input.volume-input.observer;
  let ray = normalize(boundary);
  let origin = upright(input.observer,input.drift);
  let direction = upright(ray,input.drift);
  let lower = vec3f(-vent.z,0.,-vent.z);
  let upper = vec3f(vent.z,vent.y,vent.z);
  let inv = select(vec3f(-1.),vec3f(1.),direction>=vec3f(0.))/max(vec3f(.000001),abs(direction));
  let a = (lower-origin)*inv;
  let b = (upper-origin)*inv;
  let lo = min(a,b);
  let hi = max(a,b);
  let entry = max(max(lo.x,lo.y),lo.z);
  let start = max(.031,entry);
  let finish = min(min(hi.x,hi.y),hi.z);
  // Integrate only at the exit wall. The entrance clips away when the eye
  // crosses the volume, and target winding depends on the current pass.
  if (finish<=start || length(boundary)<.5*(start+finish)) { discard; }

  let travel = length(input.observer);
  let power = vent.x>2.;
  let seconds = uniforms.seconds;
  let rate = select(smoothstep(-.858,.103,cos(seconds*(.17+.12*vent.w)+vent.w*93.193)),
    .69+.083*cos(seconds*.483+vent.w*41.),power);
  let fade = 1.-smoothstep(select(370.,916.,power),select(644.,1420.,power),travel);
  if (rate*fade<.001) { discard; }
  let day = smoothstep(-.17,.313,sun.y);
  let forward = max(0.,dot(ray,sun));
  let age = seconds*select(1.497,3.3,power);
  let steps = select(select(9,13,travel<298.),19,travel<117.);
  let dt = (finish-start)/f32(steps);
  let jitter = fract(52.982*fract(dot(fragmentInputs.position.xy,vec2f(.06711056,.00583715))));
  var transmission = 1.;
  var weighted = 0.;
  var lit = 0.;
  for (var i=0; i<steps; i++) {
    let t = start+(f32(i)+jitter)*dt;
    let p = origin+t*direction;
    let f = p.y/vent.y;
    let width = vent.x+vent.y*f*(.119+.134*f);
    let first = .921*vent.x;
    // At the lip the discharge is vertical. It entrains crosswind over
    // the next two diameters, with a buoyant, widening turbulent edge.
    var offset = p.xz+input.drift*p.y*exp(-p.y/(first+.1));
    let q = vec3f(offset,p.y).xzy/(vent.x*.67+.33)+vec3f(139.*vent.w,-age,vent.w*71.);
    let roll = vec2f(fog(q*.413),fog(q.zxy*.473+5.73))-.5;
    offset += roll*width*.93;
    let radius = length(offset)/width;
    if (radius>1.277) { continue; }
    let smoke = .53*fog(q*.897)+.31*fog(q*1.981+roll.x)+.16*fog(q*4.728);
    let profile = 1.-smoothstep(.16,.967,radius+.748*(.51-smoke));
    let condensate = smoothstep(.008,.169,f)*(1.-smoothstep(.317,1.,f));
    // Diameter-normalized optical depth for a saturated stack and
    // intermittent tertiary service exhaust. The lip stays transparent.
    let strength = select(.017+.23*smoke,.046+.435*smoke,power);
    let tau = strength*profile*condensate*dt*uniforms.air*rate/max(1.,vent.x*.49);
    let extinction = transmission*(1.-exp(-tau));
    weighted += extinction*t;
    lit += extinction*clamp(.363+.491*smoke+.217*f+.166*dot(offset/width,sun.xz),.22,1.);
    transmission -= extinction;
  }
  let alpha = 1.-transmission;
  if (alpha<.0041) { discard; }
  let mean = weighted/alpha;
  let anchor = uniforms.viewProjection*vec4f(mean*ray,0.)+uniforms.projection[3];
  fragmentOutputs.fragDepth = anchor.z/anchor.w;
  let back = pow(forward,11.)*.479;
  var color = mix(vec3f(.193,.232,.269),vec3f(.789,.828,.875)+vec3f(.489,.414,.248)*back,day);
  color *= .389+.876*lit/alpha;
  color += vec3f(.092,.041,.009)*(1.-day)*f32(power);
  let haze = exp(-mean*min(.0021,uniforms.density+.000043));
  fragmentOutputs.color = vec4f(mix(uniforms.mist,color,haze),alpha*fade*.811);
}
`,
}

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
  // Adjacent atlas rows represent unrelated heights. Anisotropic taps
  // across a slice boundary have no physical meaning in this volume.
  tex.anisotropicFilteringLevel = 1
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
      mat = overlay(
        'Heated condensate',
        scene,
        releaseShader,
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
        },
        Constants.ALPHA_COMBINE,
      )
      mat.setTexture('field', field)
      mat.setFloat('air', world.theme === 'ice' ? 1.77 : world.theme === 'badlands' ? 0.371 : 1.19)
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
