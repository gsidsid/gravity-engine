import { glass } from './regions.ts'
import { surfaceNoise } from '../light/noise.wgsl.ts'
import { sceneResponse } from '../light/response.wgsl.ts'

// Low-frequency emission from the two existing display textures. Use
// physical distance from each face for spill and its projected outline for
// the reflection. No separate capture or interaction with the world probe.
export const instruments = /* wgsl */ `
${surfaceNoise}
${sceneResponse}
uniform world: mat4x4f;
uniform stretch: vec3f;
uniform eye: vec3f;
uniform sun: vec3f;
uniform sunLight: vec3f;
uniform reveal: f32;
var instrumentsLight: texture_2d<f32>;
var instrumentsLightSampler: sampler;
var maneuverLight: texture_2d<f32>;
var maneuverLightSampler: sampler;

fn outward(v: vec3f) -> vec3f {
  let r = uniforms.world;
  return normalize(normalize(r[0].xyz)*v.x+normalize(r[1].xyz)*v.y+normalize(r[2].xyz)*v.z);
}
fn ridge(d: f32, w: f32) -> f32 {
  let x = d/w;
  return 1./(1.+x*x);
}
struct Face { origin: vec3f, front: vec3f, side: f32 }
fn faceAt(side: f32) -> Face {
  if (side==0.) { return Face(vec3f(0.,-.3832,-.82982),normalize(vec3f(0.,1.,.147)),0.); }
  return Face(.85*vec3f(.445*side,-.355,-.845),normalize(vec3f(-.48*side,.73,.68)),side);
}
fn coordinates(p: vec3f, face: Face) -> vec2f {
  if (face.side==0.) {
    let h = dot(p-face.origin,normalize(vec3f(0.,.147,-1.)));
    return vec2f(.5+p.x/.442,(.354-h)/.626);
  }
  let xy = .5+p.xy*vec2f(.468987,-.834066)/max(-p.z,.12);
  return vec2f(.5+(xy.x-.5-face.side*.25)/${glass.width},(xy.y-${glass.top})/${glass.height});
}
fn emitted(uv: vec2f, side: f32) -> vec3f {
  let q = mix(saturate(uv),vec2f(.5),.37);
  var c: vec3f;
  if (side==0.) {
    c = textureSampleLevel(maneuverLight,maneuverLightSampler,q,6.).rgb;
  } else {
    let at = vec2f(.5*q.x+select(.5,0.,side<0.),q.y);
    c = textureSampleLevel(instrumentsLight,instrumentsLightSampler,at,4.8).rgb;
  }
  return mix(c,vec3f(luminance(c)),.24);
}
`
