import { liftVolume } from '../extraction/volume.wgsl.ts'
import { sceneResponse } from '../light/response.wgsl.ts'
import { refraction } from './refraction.wgsl.ts'

/** One ray, one depth reconstruction and one lit plate per pixel. The lift
 * volume and its bindings are present only in worlds with an elevator. */
export function airShader(hasDeck: boolean) {
  return /* wgsl */ `
varying vUV: vec2f;
var plate: texture_2d<f32>;
var plateSampler: sampler;
var sceneDepth: texture_depth_2d;
var bank: texture_3d<f32>;
var bankSampler: sampler;
var bottom: texture_2d<f32>;
var bottomSampler: sampler;
uniform clipRange: vec2f;
uniform sun: vec3f;
uniform surveyed: vec2f;
uniform positionLocal: vec3f;
uniform weatherDrift: vec3f;
uniform tint: vec3f;
uniform cameraWorld: mat4x4f;
uniform weather: vec4f;
uniform projection: vec4f;
uniform altitudeMix: f32;
uniform shown: f32;
uniform beat: f32;
uniform seaLevel: f32;
${sceneResponse}
fn linearDepth(uv: vec2f) -> f32 {
  let size = textureDimensions(sceneDepth);
  let p = min(vec2i(uv*vec2f(size)),vec2i(size)-1);
  let z = textureLoad(sceneDepth,p,0);
  let clip = uniforms.clipRange;
#ifdef USE_REVERSE_DEPTHBUFFER
  return clip.x/(z+(1.-z)*(clip.x/clip.y));
#else
  return clip.x/(1.-z+z*(clip.x/clip.y));
#endif
}
fn densityAt(p: vec3f) -> f32 { return textureSampleLevel(bank,bankSampler,p,0.).r; }
${refraction}
${hasDeck ? liftVolume : ''}

// Integrate extinction and visible skylight separately. Only density and
// the terrain horizon vary along a ray. Concentrate samples near the eye.
fn valley(background: vec3f, ray: vec3f, range: f32, jitter: f32) -> vec3f {
  if (range < 7.) { return background; }
  let span = min(5450.,range);
  let steps = select(select(10,7,span<1100.),4,span<225.);
  let inv = 1./f32(steps);
  let weather = uniforms.weather;
  let drift = uniforms.weatherDrift*vec3f(1.,.043,1.);
  var trans = 1.;
  var direct = 0.;
  for (var i=0; i<steps; i++) {
    let middle = (f32(i)+.5)*inv;
    let t = middle+(jitter-.5)*.58*inv;
    let ds = span*inv*(.4+1.2*middle);
    let p = uniforms.positionLocal+ray*span*t*(.4+.6*t);
    let land = textureSampleLevel(bottom,bottomSampler,(p.xz-uniforms.surveyed)/12288.+.5,0.);
    let ground = max(uniforms.seaLevel,dot(land.rg,vec2f(4080.,15.9375)));
    let above = max(0.,p.y-ground);
    let h = above/weather.x;
    if (h > 7.) { continue; }
    let q = p-drift;
    let cloud = densityAt(q*vec3f(.00057,.00143,.00061)+vec3f(.255,.433,.208));
    let eddy = vec3f(.79*q.z+.58*q.x,q.y,.79*q.x-.58*q.z);
    let rolls = densityAt(eddy*vec3f(.00211,.00415,.00141)+cloud*.33);
    let phase = smoothstep(.08,.92,cloud*.82+rolls*.37);
    let layer = exp(-h*(1.34-.88*weather.z))*(.31+.69*smoothstep(0.,.24,h));
    let density = layer*(.116+.76*phase+.47*rolls*rolls)
      +exp(-above*.074)*smoothstep(.34,.79,rolls)*(.24+.47*weather.z);
    let next = trans*exp(-ds*.001*weather.y*density*uniforms.altitudeMix);
    let horizon = smoothstep(-24.,60.,above-728.*land.b);
    direct += (trans-next)*horizon*(.91-.43*cloud);
    trans = next;
    if (trans < .02) { break; }
  }
  if (trans > .99999) { return background; }
  let day = smoothstep(-.16,.14,uniforms.sun.y);
  let mu = clamp(dot(uniforms.sun,ray),-1.,1.);
  let g = .69-.14*weather.z;
  let q = 1.+g*g-2.*g*mu;
  let lobe = min(7.,(1.-g*g)/(q*sqrt(q)));
  let tint = uniforms.tint*uniforms.tint;
  let sky = tint*mix(vec3f(.24,.354,.485),vec3f(.235,.251,.281),weather.w);
  let shade = mix(vec3f(.005,.009,.016),sky,day);
  let sunlit = mix(tint,vec3f(1.,.794,.514),.27)*(1.-.54*weather.w)
    +vec3f(.126,.086,.045)*lobe*(1.-weather.w*.74);
  let scatter = shade*(1.-trans)+(sunlit-shade)*direct*smoothstep(.015,.31,uniforms.sun.y);
  return background*trans+scatter*uniforms.shown;
}

@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let uv = input.vUV;
  let projection = uniforms.projection;
  let lensRay = vec3f((uv-projection.zw)/projection.xy,-1.);
  let ray = normalize((uniforms.cameraWorld*vec4f(lensRay,0.)).xyz);
  let depth = linearDepth(uv);
  let range = depth*length(lensRay);
  let sampleAt = refractUV(uv,ray,range);
  var color = textureSampleLevel(plate,plateSampler,sampleAt,0.);
  ${hasDeck ? 'if (uniforms.inside > .5) { color = ventilate(color,uv,depth,input.position.xy); }' : ''}
  if (uniforms.altitudeMix >= .001) {
    // Vary the pattern across frames to prevent a weave in the distant haze.
    let jitter = fract(52.9829189*fract(dot(input.position.xy+5.588238*uniforms.beat,vec2f(.06711056,.00583715))));
    color = vec4f(encode(valley(decode(color.rgb),ray,range,jitter)),color.a);
  }
  fragmentOutputs.color = color;
}
`
}
