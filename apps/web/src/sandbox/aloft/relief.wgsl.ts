import { layers, span } from './tiles.ts'

// Shared by the conservative block march and the exact per-ray pass.
// Coarse and detailed charts use the same footprint and blend weight.
export const heightView = /* wgsl */ `
uniform globeAxes: array<vec3f,3>;
uniform faceAxes: array<vec3f,3>;
uniform charts: array<vec4f,${layers}>;
var tileRelief: texture_2d_array<f32>;
var tileReliefSampler: sampler;
var tileShare: texture_2d_array<f32>;
var tileShareSampler: sampler;
var baseRelief: texture_2d<f32>;
var baseReliefSampler: sampler;
#ifdef REFINING_CHART
var priorRelief: texture_2d<f32>;
var priorReliefSampler: sampler;
uniform chartMix: f32;
#endif
const tallest = 4.2;
fn faceAt(n: vec3f) -> vec2f {
  let u = dot(n,uniforms.faceAxes[0]);
  if (u<=.3) { return vec2f(99.); }
  return vec2f(dot(n,uniforms.faceAxes[1]),dot(n,uniforms.faceAxes[2]))/u;
}
fn onGlobe(n: vec3f) -> vec3f {
  return vec3f(dot(n,uniforms.globeAxes[0]),dot(n,uniforms.globeAxes[1]),dot(n,uniforms.globeAxes[2]));
}
fn globeUV(g: vec3f) -> vec2f {
  return vec2f(atan2(g.y,g.x)*.159154943+.5,asin(clamp(g.z,-1.,1.))*.318309886+.5);
}
fn shareOf(q: vec2f, level: vec4f, wide: f32) -> f32 {
  if (level.x<=0.) { return 0.; }
  let off = abs(q-level.yz);
  let tile = level.x*128.;
  if (max(off.x,off.y)>=${span / 2}.*tile) { return 0.; }
  let fine = 1.-saturate(log2(max(1e-8,wide/level.x))-.8);
  if (fine<=0.) { return 0.; }
  return fine*textureSampleLevel(tileShare,tileShareSampler,(q/tile+.5)/${span}.,i32(level.w),0.).r;
}
fn baseLod(wide: f32, size: f32) -> f32 { return log2(max(1.,wide*size*.159154943)); }
fn landAt(n: vec3f, wide: f32) -> f32 {
  let q = faceAt(n);
  var open = 1.;
  var h = 0.;
  for (var i=0; i<${layers}; i++) {
    let level = uniforms.charts[i];
    let weight = open*shareOf(q,level,wide);
    if (weight<=0.) { continue; }
    let uv = q/(level.x*${span * 128}.);
    h+=weight*textureSampleLevel(tileRelief,tileReliefSampler,uv,i32(level.w),0.).r;
    open-=weight;
    if (open<.01) { return h; }
  }
  let at = globeUV(onGlobe(n));
  let lod = baseLod(wide,f32(textureDimensions(baseRelief).x));
  var base = textureSampleLevel(baseRelief,baseReliefSampler,at,lod).r;
  #ifdef REFINING_CHART
  if (uniforms.chartMix<1.) {
    let old = baseLod(wide,f32(textureDimensions(priorRelief).x));
    base=mix(textureSampleLevel(priorRelief,priorReliefSampler,at,old).r,base,uniforms.chartMix);
  }
  #endif
  return h+open*base;
}
`

// Four bilinear taps for a bicubic reconstruction. Sigg and Hadwiger,
// GPU Gems 2. Colour and height sample at identical coordinates.
export const landView = /* wgsl */ `
${heightView}
var tileColour: texture_2d_array<f32>;
var tileColourSampler: sampler;
var baseColour: texture_2d<f32>;
var baseColourSampler: sampler;
#ifdef REFINING_CHART
var priorColour: texture_2d<f32>;
var priorColourSampler: sampler;
#endif

struct Footprint { at: vec4f, part: vec2f }
fn smoothly(uv: vec2f, size: vec2f) -> Footprint {
  let pixel = uv*size-.5;
  let f = fract(pixel);
  let i = floor(pixel)+.5;
  let o = 1.-f;
  let w0 = o*o*o/6.;
  let w1 = 2./3.-.5*f*f*(2.-f);
  let w3 = f*f*f/6.;
  let w2 = 1.-w0-w1-w3;
  let at = vec4f(i-1.+w1/(w0+w1),i+1.+w3/(w2+w3));
  return Footprint(at/size.xyxy,w2+w3);
}
fn smoothTile(tile: texture_2d_array<f32>, filterMap: sampler, tap: Footprint, layer: i32) -> vec4f {
  let at = tap.at;
  let part = tap.part;
  let a = textureSampleLevel(tile,filterMap,at.xy,layer,0.);
  let b = textureSampleLevel(tile,filterMap,at.zy,layer,0.);
  let c = textureSampleLevel(tile,filterMap,at.xw,layer,0.);
  let d = textureSampleLevel(tile,filterMap,at.zw,layer,0.);
  return mix(mix(a,b,part.x),mix(c,d,part.x),part.y);
}
fn smoothBase(fieldMap: texture_2d<f32>, filterMap: sampler, uv: vec2f, lod: f32) -> vec4f {
  let level = floor(lod);
  let tap = smoothly(uv,vec2f(textureDimensions(fieldMap))*exp2(-level));
  let at = tap.at;
  let a = textureSampleLevel(fieldMap,filterMap,at.xy,level);
  let b = textureSampleLevel(fieldMap,filterMap,at.zy,level);
  let c = textureSampleLevel(fieldMap,filterMap,at.xw,level);
  let d = textureSampleLevel(fieldMap,filterMap,at.zw,level);
  let near = mix(mix(a,b,tap.part.x),mix(c,d,tap.part.x),tap.part.y);
  if (lod==level) { return near; }
  return mix(near,textureSampleLevel(fieldMap,filterMap,uv,level+1.),lod-level);
}

// Linear colour and ice, elevation and land fraction, downhill slope,
// angular grain and two distinct coastal footprints during refinement.
struct Surface { colour: vec4f, lie: vec2f, lean: vec3f, grain: f32, coasts: vec4f }
fn landOf(n: vec3f, wide: f32) -> Surface {
  let q = faceAt(n);
  let east = normalize(uniforms.faceAxes[1]-n*dot(n,uniforms.faceAxes[1]));
  let south = normalize(uniforms.faceAxes[2]-n*dot(n,uniforms.faceAxes[2]));
  var open = 1.;
  var surface: Surface;
  for (var i=0; i<${layers}; i++) {
    let level = uniforms.charts[i];
    let weight = open*shareOf(q,level,wide);
    if (weight<=0.) { continue; }
    let tap = smoothly(q/(level.x*${span * 128}.),vec2f(${span * 128}.));
    let layer = i32(level.w);
    let r = smoothTile(tileRelief,tileReliefSampler,tap,layer);
    var c: vec4f;
    if (r.w>.001) { c=smoothTile(tileColour,tileColourSampler,tap,layer); }
    else { c=textureSampleLevel(tileColour,tileColourSampler,tap.at.xy,layer,0.); }
    let rgb = c.rgb/max(.02,r.w);
    surface.colour+=weight*vec4f(rgb*rgb,c.a);
    surface.lie+=weight*r.xw;
    surface.lean+=weight*(r.y*east+r.z*south);
    surface.grain+=weight*level.x;
    open-=weight;
    if (open<.01) { break; }
  }
  if (open>0.) {
    let at = globeUV(onGlobe(n));
    let size = f32(textureDimensions(baseRelief).x);
    let lod = baseLod(wide,size);
    var c = smoothBase(baseColour,baseColourSampler,at,lod);
    var r = smoothBase(baseRelief,baseReliefSampler,at,lod);
    var spacing = 6.2831853/size;
    #ifdef REFINING_CHART
    if (uniforms.chartMix<1.) {
      let before = f32(textureDimensions(priorRelief).x);
      let old = baseLod(wide,before);
      let a = smoothBase(priorColour,priorColourSampler,at,old);
      let b = smoothBase(priorRelief,priorReliefSampler,at,old);
      let local = vec2f(surface.grain,surface.lie.y);
      surface.coasts=local.xyxy+open*vec4f(6.2831853/before,b.w,spacing,r.w);
      c=mix(a,c,uniforms.chartMix);
      r=mix(b,r,uniforms.chartMix);
      spacing=mix(6.2831853/before,spacing,uniforms.chartMix);
    }
    #endif
    let eastward = normalize(cross(uniforms.globeAxes[2],n)+1e-5*uniforms.globeAxes[0]);
    let rgb = c.rgb/max(.02,r.w);
    surface.colour+=open*vec4f(rgb*rgb,c.a);
    surface.lie+=open*r.xw;
    surface.lean+=open*(r.y*eastward+r.z*cross(n,eastward));
    surface.grain+=open*spacing;
  }
  return surface;
}
`
