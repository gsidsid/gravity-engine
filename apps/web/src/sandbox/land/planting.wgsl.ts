import { curveWGSL } from './curve.ts'
import { scarLimit } from '../light/wash.ts'
import { encodeNormal } from '../light/normal.wgsl.ts'
import { crownSpan } from './crownLight.ts'
import { terrainHeight } from './surface.wgsl.ts'

export const skylight = /* wgsl */ `
var exposure: texture_2d<f32>;
var exposureSampler: sampler;

fn skylight(grid: vec2f) -> vec2f {
  let climate = uniforms.climateAir;
  let light = textureSampleLevel(exposure,exposureSampler,grid,0.).rg;
  let beam = light.r * (1. - .55*climate.x*climate.x - .42*climate.y);
  var sky = light.g;
#ifdef WOODLAND
  sky *= 1. - .083 * smoothstep(.417,.89,.45*climate.x + .418*climate.y);
#endif
  return vec2f(beam,sky);
}
`

// A root samples the same pair of triangles as the camera's contact
// lattice, then the tile atlas. Only curvature depends on the world origin.
export const rootHeight = /* wgsl */ `
fn cellOffset(p: vec2f) -> vec2f {
  let v = abs(p);
  let offset = min(v,vec2f(12.)) * 4. + clamp(v - 12.,vec2f(0.),vec2f(16.)) * 2.
    + clamp(v - 28.,vec2f(0.),vec2f(20.)) + clamp(v - 48.,vec2f(0.),vec2f(32.)) * .5
    + max(v - 80.,vec2f(0.)) * .25;
  return 128. + sign(p) * offset;
}

fn rooted(p: vec2f, world: vec2f, fallback: f32) -> f32 {
  let bounds = uniforms.bounds;
  let drop = fall(world);
  if (all(p > bounds.xy) && all(p < bounds.zw)) {
    let size = vec2i(textureDimensions(heightfield));
    var uv = (p - bounds.xy) / (bounds.zw - bounds.xy) * vec2f(size - 1);
    if (uniforms.nested > .5) { uv = cellOffset(p - (bounds.xy + bounds.zw) * .5); }
    let a = min(size - 2,vec2i(floor(uv)));
    return sampleTriangle(heightfield,a,uv - vec2f(a)) - drop;
  }
  return drawnHeight(p,fallback) - drop;
}
`

export const plantGround = /* wgsl */ `
${terrainHeight}
${curveWGSL}
uniform bounds: vec4f;
uniform nested: f32;
uniform sun: vec3f;
uniform extent: vec3f;
var heightfield: texture_2d<f32>;
${skylight}
var cover: texture_2d<f32>;
var coverSampler: sampler;
${rootHeight}

#ifdef WOODLAND
uniform crownFrame: vec4f;
var crownLight: texture_2d<f32>;
var crownLightSampler: sampler;
fn glade(q: vec2f) -> f32 {
  let i = floor(q);
  let t = fract(q);
  let f = t*t*(3. - 2.*t);
  let x = i.x + vec4f(0.,1.,0.,1.);
  let y = i.y + vec4f(0.,0.,1.,1.);
  let h = fract(sin((x - 289.*floor(x/289.))*127.1 + (y - 283.*floor(y/283.))*311.7) * 4375.85);
  return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);
}
#endif

// Strength at the root, diffuse shade, and moving spots of direct sunlight.
fn crownShade(p: vec3f, weight: f32) -> vec3f {
  let extent = uniforms.extent;
  var shade = textureSampleLevel(cover,coverSampler,(p.xz - extent.xy) / extent.z + .5,0.).rg;
#ifdef WOODLAND
  let frame = uniforms.crownFrame;
  let strength = length(frame.zw);
  let axis = frame.zw / max(.0001,strength);
  let side = vec2f(axis.y,-axis.x);
  let at = vec2f(dot(p.xz,side),dot(p.xz,axis)) - frame.xy;
  let uv = at / ${crownSpan.toFixed(1)};
  let blend = strength * (1. - smoothstep(.318,.491,max(abs(uv.x),abs(uv.y))));
  if (blend > 0.) {
    let local = textureSampleLevel(crownLight,crownLightSampler,uv + .5,0.).rg;
    shade = mix(shade,max(local,shade * vec2f(.31,.39)),blend);
  }
#endif
  if (weight == 0.) { return vec3f(shade,0.); }
  var occluded = saturate(shade.r + weight * shade.g);
#ifdef WOODLAND
  let detail = strength * (1. - smoothstep(35.,85.,length(at))) * smoothstep(.04,.3,occluded);
  if (detail >= .01) {
    let low = max(.2,uniforms.sun.y);
    let ray = p.xz - uniforms.sun.xz / low * p.y;
    let q = vec2f(dot(ray,side),dot(ray,axis)*mix(1.,low,.7));
    let gaps = .62 * glade(q*1.1) + .38 * glade(q*3.7 + 17.3);
    let limit = mix(.2,.67,occluded);
    occluded = mix(occluded,1. - smoothstep(limit - .05,limit + .07,gaps),detail*.92);
  }
#endif
  return vec3f(shade,occluded);
}
`

export const snowCover = /* wgsl */ `
uniform laden: vec4f;
uniform ladenTone: vec4f;
uniform ladenScars: array<vec4f,${scarLimit}>;

fn snowHash(point: vec3f) -> f32 {
  var p = fract(point * .1031);
  p += dot(p,p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}
fn snowNoise(p: vec3f) -> f32 {
  var i = floor(p);
  let t = p - i;
  let f = t*t*(3. - 2.*t);
  let a = vec4f(snowHash(i),snowHash(i + vec3f(1,0,0)),snowHash(i + vec3f(0,1,0)),snowHash(i + vec3f(1,1,0)));
  i.z += 1.;
  let b = vec4f(snowHash(i),snowHash(i + vec3f(1,0,0)),snowHash(i + vec3f(0,1,0)),snowHash(i + vec3f(1,1,0)));
  let h = mix(a,b,f.z);
  return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);
}
`

export const planting = plantGround + snowCover + /* wgsl */ `
fn illumination(p: vec3f, grid: vec2f) -> vec2f {
  let light = skylight(grid);
  let shade = crownShade(p,.51);
  return vec2f(light.x * (1. - .79*shade.z),light.y * (1. - .26*shade.g));
}
fn buried(p: vec3f, tall: f32) -> f32 {
  if (uniforms.laden.w <= 0.) { return 0.; }
  var depth = uniforms.laden.w * (.55 + .9*snowNoise(p*.43));
  for (var i = 0; i < ${scarLimit}; i++) {
    let c = uniforms.ladenScars[i];
    if (c.w > 0.) { depth *= 1. - c.w * (1. - smoothstep(.7,1.1,length(p.xz - c.xy)/c.z)); }
  }
  return depth * (1. + .6*smoothstep(.1,.5,tall));
}
fn caught(p: vec3f, above: f32, level: f32) -> f32 {
  let pack = uniforms.laden;
  if (pack.w + pack.x <= .002) { return 0.; }
  let luck = snowNoise(p*9.) - .5;
  let drift = smoothstep(0.,.02,pack.w) * (1. - smoothstep(0.,.09,above + .07*luck));
  let load = saturate(pack.x * (1. + luck));
  return max(drift,load * smoothstep(1. - .95*load,1.15 - .75*load,level + .5*luck));
}
`

export const leafSurface = /* wgsl */ `
${encodeNormal}
uniform moisture: vec4f;

// The red byte of thin foliage carries its receiver until the weather pass.
fn leafSurface(n: vec3f, tone: vec3f, rough: f32, light: vec2f, thin: bool, exposed: f32) {
  let leaf = select(0.,uniforms.moisture.x * exposed,thin);
  let wet = uniforms.climateAir.y * (1. - leaf);
  let tag = floor(127. * leaf * uniforms.moisture.y + .5) / 255.;
  fragmentOutputs.fragData0 = vec4f(0.);
  fragmentOutputs.fragData1 = encodeNormal(normalize((uniforms.world * vec4f(n,0.)).xyz));
  fragmentOutputs.fragData2 = vec4f(sqrt(saturate(tone * (1. - .3*wet))),mix(rough,.62*rough,wet));
  fragmentOutputs.fragData3 = vec4f(tag,saturate(light.x),.25 + .75*saturate(light.y),select(1.,3.,thin)/255.);
}
`
