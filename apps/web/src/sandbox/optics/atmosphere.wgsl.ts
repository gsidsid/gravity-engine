import { liftVolume } from '../extraction/volume.wgsl.ts'
import { sceneResponse } from '../light/response.wgsl.ts'
import { refraction } from './refraction.wgsl.ts'

// Both resolutions use this frame's camera and depth. A haze sample
// carries only extinction and incident light, never filtered scene colour.
const medium = /* wgsl */ `
varying vUV: vec2f;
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
uniform beat: f32;
uniform seaLevel: f32;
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

struct HazeRay { direction: vec3f, depth: f32, range: f32 }
fn viewRay(uv: vec2f) -> HazeRay {
  let projection = uniforms.projection;
  let lensRay = vec3f((uv-projection.zw)/projection.xy,-1.);
  let ray = normalize((uniforms.cameraWorld*vec4f(lensRay,0.)).xyz);
  let depth = linearDepth(uv);
  return HazeRay(ray,depth,depth*length(lensRay));
}
fn hazeJitter(pixel: vec2f) -> f32 {
  return fract(52.9829189*fract(dot(pixel+5.588238*uniforms.beat,vec2f(.06711056,.00583715))));
}

const nearHaze = 225.;
const middleHaze = 1100.;
const lastHaze = 5450.;

// The two shared marching intervals have opposite signs. The near
// interval stays full resolution, and all rays beyond the last sample
// have the same optical range. No interpolation across these boundaries.
fn guideDistance(range: f32) -> f32 {
  if (range < nearHaze) { return 0.; }
  if (range >= lastHaze) { return -1.; }
  return select(-range,range,range >= middleHaze);
}

fn integrate(ray: vec3f, range: f32, jitter: f32) -> vec2f {
  if (range < 7.) { return vec2f(1.,0.); }
  let span = min(lastHaze,range);
  let steps = select(select(10,7,span<middleHaze),4,span<nearHaze);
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
  return vec2f(trans,direct);
}
`

export const hazeColumns = /* wgsl */ `
${medium}
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let full = vec2f(textureDimensions(sceneDepth));
  let pixel = min(2.*input.position.xy,full-.5);
  let ray = viewRay(pixel/full);
  let key = guideDistance(ray.range);
  var path = vec2f(1.,0.);
  if (key != 0.) { path = integrate(ray.direction,ray.range,hazeJitter(pixel)); }
  // Store loss for half-float precision in thin haze.
  fragmentOutputs.color = vec4f(1.-path.x,path.y,key,1.);
}
`

/** The lit plate, plume refraction, ventilation and scattering phase
 * always use the full camera grid, including on a half-size haze pass. */
export function airShader(hasDeck: boolean) {
  return /* wgsl */ `
${medium}
${sceneResponse}
var plate: texture_2d<f32>;
var plateSampler: sampler;
var columns: texture_2d<f32>;
var columnsSampler: sampler;
uniform guided: f32;
uniform shown: f32;
${refraction}
${hasDeck ? liftVolume : ''}

fn opticalPath(ray: HazeRay, pixel: vec2f) -> vec2f {
  let key = guideDistance(ray.range);
  var weight = 0.;
  var path = vec2f(0.);
  if (uniforms.guided > .5 && key != 0.) {
    let size = vec2f(textureDimensions(columns));
    let uv = clamp(pixel*.5,vec2f(.5),size-.5)/size;
    // Check all four contributors, including a thin foreground silhouette
    // that would disappear in an averaged depth. Feather back to tracing
    // before the largest range mismatch reaches five percent.
    let delta = abs(textureGather(2,columns,columnsSampler,uv)-key);
    let error = max(max(delta.x,delta.y),max(delta.z,delta.w))/abs(key);
    weight = 1.-smoothstep(.0275,.05,error);
    let light = textureSampleLevel(columns,columnsSampler,uv,0.);
    path = vec2f(1.-light.x,light.y);
    if (weight >= 1.) { return path; }
  }
  return mix(integrate(ray.direction,ray.range,hazeJitter(pixel)),path,weight);
}

fn valley(background: vec3f, ray: vec3f, path: vec2f) -> vec3f {
  let trans = path.x;
  let direct = path.y;
  let weather = uniforms.weather;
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
  let ray = viewRay(uv);
  let sampleAt = refractUV(uv,ray.direction,ray.range);
  var color = textureSampleLevel(plate,plateSampler,sampleAt,0.);
  ${hasDeck ? 'if (uniforms.inside > .5) { color = ventilate(color,uv,ray.depth,input.position.xy); }' : ''}
  if (uniforms.altitudeMix >= .001) {
    let haze = opticalPath(ray,input.position.xy);
    color = vec4f(encode(valley(decode(color.rgb),ray.direction,haze)),color.a);
  }
  fragmentOutputs.color = color;
}
`
}
