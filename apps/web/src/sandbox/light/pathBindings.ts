import type { Matrix } from '@babylonjs/core/Maths/math.vector.js'
import { rayFloats, writeRayFields, type RayFields } from './rays.ts'
import { rayFields } from './rays.wgsl.ts'

/** One view snapshot for visibility, ray hits, accumulation and denoising.
 * All screen positions refer to the same subpixel corner of the same lens. */
export type PathCamera = {
  observer: Matrix
  siteBefore: Matrix
  shipBefore: Matrix
  lens: readonly number[]
  pathGrid: readonly number[]
  clip: readonly number[]
  full: readonly number[]
  frame: number
  sparing: number
  moving: number
  reset: number
  sunward: readonly number[]
  sunSpread: number
  sunLight: readonly number[]
  kindled: number
  skyMips: number
  shown: number
  grounded: number
  rays: RayFields
}

export const pathFloats = 76 + rayFloats
export function writePathCamera(data: Float32Array, view: PathCamera) {
  data.set(view.observer.m)
  data.set(view.siteBefore.m, 16)
  data.set(view.shipBefore.m, 32)
  data.set(view.lens, 48)
  data.set(view.pathGrid, 52)
  data.set(view.clip, 56)
  data.set(view.full, 58)
  data[60] = view.frame
  data[61] = view.sparing
  data[62] = view.moving
  data[63] = view.reset
  data.set(view.sunward, 64)
  data[67] = view.sunSpread
  data.set(view.sunLight, 68)
  data[71] = view.kindled
  data[72] = view.skyMips
  data[73] = view.shown
  data[74] = view.grounded
  data[75] = 0
  writeRayFields(data, 76, view.rays)
}

export const pathCamera = /* wgsl */ `
struct Camera {
  observer: mat4x4f, siteBefore: mat4x4f, shipBefore: mat4x4f,
  lens: vec4f, pathGrid: vec4f, clip: vec2f, full: vec2f,
  frame: f32, sparing: f32, moving: f32, reset: f32,
  sunward: vec3f, sunSpread: f32,
  sunLight: vec3f, kindled: f32,
  skyMips: f32, shown: f32, grounded: f32, unused: f32,
  ${rayFields}
}
@group(0) @binding(0) var<uniform> camera: Camera;
`

export const pathInputs = /* wgsl */ `
@group(0) @binding(1) var depthMap: texture_depth_2d;
@group(0) @binding(2) var emission: texture_2d<f32>;
@group(0) @binding(3) var surfaceNormal: texture_2d<f32>;
@group(0) @binding(4) var surfaceBase: texture_2d<f32>;
@group(0) @binding(5) var surfaceMeta: texture_2d<f32>;
@group(0) @binding(6) var web: texture_2d<f32>;
@group(0) @binding(7) var sunMap: texture_2d<f32>;
@group(0) @binding(8) var roof: texture_2d<f32>;
@group(0) @binding(9) var bouncePast: texture_2d<f32>;
@group(0) @binding(10) var guidePast: texture_2d<f32>;
@group(0) @binding(11) var sky: texture_cube<f32>;
@group(0) @binding(12) var linearSky: sampler;
`

export const pathOutputs = /* wgsl */ `
@group(0) @binding(13) var bounceOut: texture_storage_2d<rgba16float,write>;
@group(0) @binding(14) var mirrorOut: texture_storage_2d<rgba16float,write>;
@group(0) @binding(15) var guideOut: texture_storage_2d<rgba16float,write>;

fn storePath(p: vec2u, bounce: vec4f, mirror: vec4f, guide: vec4f) {
  textureStore(bounceOut, p, bounce);
  textureStore(mirrorOut, p, mirror);
  textureStore(guideOut, p, guide);
}
`

export const pathMath = /* wgsl */ `
fn worldAt(uv: vec2f, depth: f32) -> vec3f {
  let ray = vec3f((uv * 2. - 1. + camera.lens.zw) * camera.lens.xy, -1.);
  return (camera.observer * vec4f(ray * depth, 1.)).xyz;
}
fn before(p: vec3f, ship: bool) -> vec4f {
  if (ship) { return camera.shipBefore * vec4f(p, 1.); }
  return camera.siteBefore * vec4f(p, 1.);
}
fn octDecode(e: vec2f) -> vec3f {
  let n = vec3f(e, 1. - abs(e.x) - abs(e.y));
  let t = vec2f(max(0., -n.z));
  return normalize(vec3f(n.xy + select(t, -t, n.xy >= vec2f(0.)), n.z));
}
fn broken(v: vec4f) -> bool {
  let exponent = vec4u(0x7f800000);
  return any((bitcast<vec4u>(v) & exponent) == exponent);
}
`
