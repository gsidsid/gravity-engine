// Untiled, independent raster controls for the native compute stages.
// Keep full per-pixel evaluation so a shared-memory indexing mistake
// cannot affect both sides. These modules are never imported by flight.
import { cameraLens } from '../src/sandbox/light/camera.wgsl.ts'
import { decodeNormal } from '../src/sandbox/light/normal.wgsl.ts'
import { sceneResponse } from '../src/sandbox/light/response.wgsl.ts'

export const smoothShader = /* wgsl */ `
${cameraLens}
${decodeNormal}
${sceneResponse}
uniform full: vec2f;
uniform pathCorner: vec2f;
uniform level: f32;
uniform stride: f32;
var bounceMap: texture_2d<f32>;
var mirrorMap: texture_2d<f32>;
var guideMap: texture_2d<f32>;
var countMap: texture_2d<f32>;
var surfaceBase: texture_2d<f32>;
fn roughness(p: vec2i) -> f32 {
  return textureLoad(surfaceBase, min(p*2 + vec2i(uniforms.pathCorner), vec2i(uniforms.full)-1), 0).a;
}
@fragment fn main(input: FragmentInputs) -> FragmentOutputs {
  let p = vec2i(input.position.xy);
  let size = vec2i(textureDimensions(guideMap));
  let g = textureLoad(guideMap,p,0);
  var b = textureLoad(bounceMap,p,0);
  let m = textureLoad(mirrorMap,p,0);
  if (uniforms.level < .5) { b.a = g.w; }
  fragmentOutputs.fragData0 = b;
  fragmentOutputs.fragData1 = m;
  if (g.z == 0.) { return fragmentOutputs; }
  let count = textureLoad(countMap,p,0).a;
  let n = octDecode(g.xy);
  let depth = abs(g.z);
  let rough = roughness(p);
  let pixel = depth * uniforms.lens.y * 4. / uniforms.full.y;
  let l = luminance(b.rgb);
  let loose = mix(4., 1.1, min(1., count/24.));
  var sb = b.rgb * .14;
  var sm = m * .14;
  var wb = .14;
  var ws = .14;
  var wm = .14;
  var sun = b.a * .14;
  let centre = viewRay((vec2f(p)+.5)/vec2f(size)) * depth;
  let glossy = smoothstep(.03,.45,rough)*min(1.,.25+m.a*.08);
  let viewNormal = (vec4f(n,0.) * uniforms.observer).xyz;
  for (var y = -1; y <= 1; y++) {
    for (var x = -1; x <= 1; x++) {
      if (x == 0 && y == 0) { continue; }
      let q = p + vec2i(x,y) * i32(uniforms.stride);
      if (any(q < vec2i(0)) || any(q >= size)) { continue; }
      let h = textureLoad(guideMap,q,0);
      if (h.z == 0. || (h.z < 0.) != (g.z < 0.)) { continue; }
      let near = saturate(dot(n,octDecode(h.xy)));
      let point = viewRay((vec2f(q)+.5)/vec2f(size))*abs(h.z);
      let gap = abs(dot(point-centre, viewNormal));
      let edge = pow(near,24.) * exp(-gap/(pixel*1.5+.0025*depth));
      let k = select(.075,.12,x==0||y==0);
      let c = textureLoad(bounceMap,q,0);
      let s = select(c.a,h.w,uniforms.level < .5);
      let w = k * edge * exp(-abs(luminance(c.rgb)-l)/(loose*(.06+l)));
      sb += c.rgb*w;
      wb += w;
      if (uniforms.level < 2.5) {
        let u = k * edge * exp(-abs(s-b.a)*select(3.,1.,uniforms.level < .5));
        sun += s*u;
        ws += u;
      }
      let r = textureLoad(mirrorMap,q,0);
      var v = k*pow(near,mix(400.,24.,glossy))*edge*glossy
        *exp(-abs(luminance(r.rgb)-luminance(m.rgb))/(2.5*(.1+luminance(m.rgb))));
      if (rough < .3 && v > 0.) { v *= 1.-smoothstep(.1,.3,roughness(q)-rough); }
      sm += r*v;
      wm += v;
    }
  }
  fragmentOutputs.fragData0 = vec4f(sb/wb,sun/ws);
  fragmentOutputs.fragData1 = sm/wm;
}
`

const resample = /* wgsl */ `
varying vUV: vec2f;
uniform pitch: vec2f;
var source: texture_2d<f32>;
var sourceSampler: sampler;
fn at(uv: vec2f, d: vec2f) -> vec3f {
  return textureSampleLevel(source,sourceSampler,uv + d*uniforms.pitch,0.).rgb;
}
`

export const shrinkShader = /* wgsl */ `
${resample}
${sceneResponse}
uniform first: f32;
var lamps: texture_2d<f32>;
var lampsSampler: sampler;
fn glare(pos: vec2f, d: vec2f) -> vec3f {
  let p = (pos*4.+d)*uniforms.pitch;
  var c = decode(textureSampleLevel(source,sourceSampler,p,0.).rgb);
  c /= 1. + .12*luminance(c);
  if (uniforms.first > 1.5) {
    let l = textureSampleLevel(lamps,lampsSampler,p,0.).rgb;
    let exponent = vec3u(0x7f800000);
    if (all((bitcast<vec3u>(l) & exponent) != exponent)) {
      let k = .12*luminance(l);
      c += l*k/(1.+k);
    }
  }
  return c;
}
fn band(p: vec2f,y: f32) -> vec3f {
  return glare(p,vec2f(-3.,y))+glare(p,vec2f(3.,y))+3.*(glare(p,vec2f(-1.,y))+glare(p,vec2f(1.,y)));
}
@fragment fn main(input: FragmentInputs) -> FragmentOutputs {
  let p = input.position.xy;
  if (uniforms.first > .5) {
    fragmentOutputs.color = vec4f((band(p,-3.)+band(p,3.)+3.*(band(p,-1.)+band(p,1.)))/64.,1.);
    return fragmentOutputs;
  }
  let uv = input.vUV;
  let inner = at(uv,vec2f(-1.,-1.))+at(uv,vec2f(1.,-1.))+at(uv,vec2f(-1.,1.))+at(uv,vec2f(1.,1.));
  let arms = at(uv,vec2f(-2.,0.))+at(uv,vec2f(2.,0.))+at(uv,vec2f(0.,-2.))+at(uv,vec2f(0.,2.));
  let outer = at(uv,vec2f(-2.,-2.))+at(uv,vec2f(2.,-2.))+at(uv,vec2f(-2.,2.))+at(uv,vec2f(2.,2.));
  fragmentOutputs.color = vec4f(at(uv,vec2f(0.))*.125+inner*.125+arms*.0625+outer*.03125,1.);
}
`

export const growShader = /* wgsl */ `
${resample}
uniform spread: f32;
var below: texture_2d<f32>;
var belowSampler: sampler;
fn tent(p: vec2f, d: vec2f) -> vec3f {
  return textureSampleLevel(below,belowSampler,p + d*uniforms.pitch,0.).rgb;
}
@fragment fn main(input: FragmentInputs) -> FragmentOutputs {
  let p = input.vUV;
  let s = tent(p,vec2f(-.5,-.5))+tent(p,vec2f(.5,-.5))+tent(p,vec2f(-.5,.5))+tent(p,vec2f(.5,.5));
  fragmentOutputs.color = vec4f(mix(at(p,vec2f(0.)),s*.25,uniforms.spread),1.);
}
`

export const meterShader = /* wgsl */ `
uniform glareScale: vec2f;
uniform open: f32;
var glare: texture_2d<f32>;
var glareSampler: sampler;
@fragment fn main(input: FragmentInputs) -> FragmentOutputs {
  var sum = 0.;
  if (uniforms.open > .001) {
    for (var y = 0; y < 4; y++) {
      for (var x = 0; x < 4; x++) {
        let c = textureSampleLevel(glare,glareSampler,(vec2f(f32(x),f32(y))+.5)*.25*uniforms.glareScale,0.).rgb;
        sum += log(max(.004,dot(c,vec3f(.2126,.7152,.0722))+.004));
      }
    }
  }
  let gain = mix(1.,clamp(pow(.14/exp(sum*.0625),.65),1.,2.9),uniforms.open);
  let invalid = (bitcast<u32>(gain) & 0x7f800000u) == 0x7f800000u;
  fragmentOutputs.color = vec4f(select(gain,1.,invalid),0.,0.,1.);
}
`
