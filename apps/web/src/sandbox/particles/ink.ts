import { sceneResponse } from '../light/response.wgsl.ts'

// Light and smoke over the shaded frame. That frame holds light to the power
// 1/2.2, so plain adding would make a flame far too bright in front of a
// bright sky. `ink` adds what the light adds to a dim background, so it starts
// from nothing without an edge. `body` is for matter that hides what is behind.

export const ink = /* wgsl */ `
${sceneResponse}
fn ink(light: vec3f, cover: f32) -> vec4f {
  let dim = vec3f(.045*(1.-cover)+1e-5);
  return vec4f(encode(dim+light)-encode(dim),cover);
}
fn body(color: vec3f, cover: f32) -> vec4f { return vec4f(encode(color)*cover,cover); }
`

export const eddies = /* wgsl */ `
var eddiesSampler: sampler;
var eddies: texture_3d<f32>;
fn swirl(at: vec3f) -> vec4f { return textureSampleLevel(eddies,eddiesSampler,at,0.); }
`
export const jitter = /* wgsl */ `
fn jitter(screen: vec2f, frame: f32) -> f32 {
  let offset = screen+5.588238*(frame-64.*floor(frame/64.));
  return fract(52.9829189*fract(dot(offset,vec2f(.06711056,.00583715))));
}
`
