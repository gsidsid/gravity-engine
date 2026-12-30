import { cellHash } from './noise.wgsl.ts'
import { sceneResponse } from './response.wgsl.ts'

/** The temporal resolve has already placed one sample at each output pixel.
 * Read its exact neighbours, then add filtered glare and expose this frame. */
export const filmShader = /* wgsl */ `
varying vUV: vec2f;
uniform glareScale: vec2f;
uniform bloom: f32;
uniform frame: f32;
uniform exposure: f32;
uniform raw: f32;
var source: texture_2d<f32>;
var glow: texture_2d<f32>;
var glowSampler: sampler;
var meter: texture_2d<f32>;
${cellHash}
${sceneResponse}

fn luminance(c: vec3f) -> f32 { return dot(c,vec3f(.2126,.7152,.0722)); }
fn display(uv: vec2f, pixel: vec2f) -> vec3f {
  let size = vec2i(textureDimensions(source));
  let p = clamp(vec2i(uv*vec2f(size)),vec2i(0),size-1);
  let e = textureLoad(source,p,0).rgb;
  if (uniforms.raw>.5) { return e; }
  let n = textureLoad(source,vec2i(p.x,min(size.y-1,p.y+1)),0).rgb;
  let s = textureLoad(source,vec2i(p.x,max(0,p.y-1)),0).rgb;
  let a = textureLoad(source,vec2i(min(size.x-1,p.x+1),p.y),0).rgb;
  let b = textureLoad(source,vec2i(max(0,p.x-1),p.y),0).rgb;
  // Sharpen inside the local range. Never introduce a bright fringe.
  let lo = min(e,min(min(n,s),min(a,b)));
  let hi = max(e,max(max(n,s),max(a,b)));
  var light = decode(clamp(e+(e*4.-n-s-a-b)*.13,lo,hi));
  if (uniforms.bloom>0.) {
    let soft = textureSampleLevel(glow,glowSampler,uv*uniforms.glareScale,0.).rgb;
    light = mix(light,soft,uniforms.bloom);
  }
  let c = uv-.5;
  light *= uniforms.exposure*textureLoad(meter,vec2i(0),0).r*(1.-.34*dot(c,c));
  light *= 1.+.4*exp(-luminance(light)*24.);
  let shown = encode(toneCurve(light));
  let y = luminance(shown);
  let grain = hash(pixel+(uniforms.frame%61.)*17.13)-.5;
  return shown+grain*(.006+.012*(1.-y)*sqrt(max(0.,y)));
}
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  fragmentOutputs.color = vec4f(display(input.vUV,input.position.xy),1.);
}
`
