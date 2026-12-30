import { rainReceiverWGSL } from '../sandbox/renderer/rainGround.ts'
import { bodyLimit, restless } from '../sandbox/light/motion.ts'
import { flightDepth } from '../sandbox/light/flightDepth.wgsl.ts'

export const bodyStart = 88

// RaySynapse Camera light, Camera motion and D32. Fragment positions in
// this pass are top-left. Gravity field textures and its projection are
// lower-left. The projection has *already* received the native jitter.
export const flightSurface = /* wgsl */ `
struct Camera {
  observer: mat4x4f, siteBefore: mat4x4f, shipBefore: mat4x4f, cloudView: mat4x4f,
  lens: vec4f, planet: vec4f,
  clip: vec2f, full: vec2f, display: vec2f, jitter: vec2f,
  reset: f32, gain: f32, shipDepth: f32, gale: f32,
  bodies: f32, cloudy: f32, debug: f32, scale: f32,
  bodyBefore: array<mat4x4f, ${bodyLimit}>,
}
@group(0) @binding(0) var<uniform> camera: Camera;
@group(0) @binding(1) var linearClamp: sampler;
@group(0) @binding(2) var lit: texture_2d<f32>;
@group(0) @binding(3) var depthMap: texture_2d<f32>;
@group(0) @binding(4) var surfaceMeta: texture_2d<f32>;
@group(0) @binding(5) var emission: texture_2d<f32>;
@group(0) @binding(6) var cloudLight: texture_2d<f32>;
@group(0) @binding(7) var cloudAway: texture_2d<f32>;
${rainReceiverWGSL}
${flightDepth}

@vertex fn vertex(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  let corner = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  return vec4f(corner * 2. - 1., 0., 1.);
}

struct CameraSample {
  @location(0) hdr: vec4f,
  @location(1) motion: vec4f,
  @builtin(frag_depth) depth: f32,
}

// Represent the whole scene in half precision without letting a star,
// a cloud or a planetary limb collide with the depth of a near surface.
// Large distances are compressed only in the history comparison channels.
// The D32 depth attachment keeps the camera's actual clip convention.
fn rangeKey(z: f32) -> f32 {
  if (z < 32000.) { return max(.0001, z); }
  return min(62000., 32000. + 2500. * log2(z / 32000.));
}

// A subpixel reflection of the solar disc can be hundreds of times
// brighter than the panel it strikes. Bound isolated peaks before they
// enter linear HDR history. A continuous highlight across a seam or a
// diagonal bevel has support on opposite sides. Preserve authored lamps,
// stars and flashes, including one-pixel ones.
fn peak(c: vec3f) -> f32 { return max(c.r, max(c.g, c.b)); }
fn brightness(p: vec2i) -> f32 {
  let q = clamp(p, vec2i(0), vec2i(camera.full) - 1);
  return peak(textureLoad(lit, q, 0).rgb);
}
fn support(p: vec2i, axis: vec2i) -> f32 {
  return min(brightness(p + axis), brightness(p - axis));
}
fn bevel(p: vec2i, c: vec3f, kind: i32) -> vec3f {
  let value = peak(c);
  if (value < .28 || kind == 0 || kind == 3 || camera.debug > .5) { return c; }
  let origin = textureLoad(emission, p, 0);
  if (origin.a > .5 || peak(origin.rgb) > .14) { return c; }
  let cross = max(support(p, vec2i(1, 0)), support(p, vec2i(0, 1)));
  let diagonal = max(support(p, vec2i(1, 1)), support(p, vec2i(1, -1)));
  let limit = .075 + 1.85 * max(cross, diagonal);
  return c * min(1., limit / value);
}

@fragment fn surface(@builtin(position) xy: vec4f) -> CameraSample {
  let uv = vec2f(xy.x / camera.display.x, 1. - xy.y / camera.display.y);
  let p = clamp(vec2i(uv * camera.full), vec2i(0), vec2i(camera.full) - 1);
  var sample = textureLoad(lit, p, 0);
  // A half-size visibility map requires an even source. Resample colour
  // only for the unmatched row or column of an odd-sized view.
  if (any(camera.display != camera.full)) {
    sample = textureSampleLevel(lit, linearClamp, uv, 0.);
  }
  let z = textureLoad(depthMap, p, 0).r;
  if (broken(sample) || broken(vec4f(z))) {
    return CameraSample(vec4f(0.,0.,0.,1.), vec4f(0.), 1.);
  }
  var depth = metres(z);
  if (z > .999996 && z < 1.) {
    let terrain = textureLoad(emission, p, 0).a;
    if (terrain < 0.) { depth = -16. * terrain; }
  }
  var mat = textureLoad(surfaceMeta, p, 0);
  _ = rainReceiver(&mat);
  let code = i32(mat.a * 255. + .5);
  let owner = code / 8;
  let ship = z < 1. && (owner == 1 || depth < camera.shipDepth);
  let centre = (vec2f(p) + .5) / camera.full;
  let view = vec3f((centre * 2. - 1. + camera.lens.zw) * camera.lens.xy, -1.);
  let world = (camera.observer * vec4f(view, 0.)).xyz;
  var pos = camera.observer[3].xyz + world * depth;
  var distant = z >= 1.;
  var cloud = false;
  var apart = 0.f;
  if (distant || (!ship && camera.cloudy > .5 && depth > 600.)) {
    let ray = normalize(world);
    let bank = skyDepth(ray);
    if (bank.x > 0. && bank.x < 1e8) {
      let there = camera.observer[3].xyz + ray * bank.x;
      if (distant || bank.x < length(world) * depth) {
        if (!distant) { apart = drift(pos, there); }
        if (distant || bank.y > .5) {
          pos = there;
          depth = bank.x / length(world);
          distant = false;
          cloud = true;
        }
      }
    }
  }
  var clip: vec4f;
  if (distant) {
    clip = camera.siteBefore * vec4f(world, 0.);
  } else if (ship) {
    clip = camera.shipBefore * vec4f(pos, 1.);
  } else if (owner >= 2 && owner < 2 + i32(camera.bodies) && !cloud) {
    clip = camera.bodyBefore[owner - 2] * vec4f(pos, 1.);
  } else {
    clip = camera.siteBefore * vec4f(pos, 1.);
  }
  // RaySynapse's stock and super-resolution paths both expect previous
  // minus current UV, independent of projection jitter. Zero prior depth
  // rejects a disocclusion even when the new pixel has the same colour.
  var velocity = vec4f(0., 0., 0., select(rangeKey(depth), 65000., distant));
  if (camera.reset == 0. && clip.w > 1e-5 && !broken(clip) && owner != ${restless} &&
      sample.a > .8 && apart < 1.25 && !(code == 3 && camera.gale > 24.)) {
    let old = clip.xy / clip.w * .5 + .5;
    let shift = old - (centre - camera.jitter / camera.full);
    if (all(abs(shift) < vec2f(1.))) {
      velocity = vec4f(shift.x, -shift.y, select(rangeKey(clip.w), 65000., distant), velocity.w);
    }
  }
  let linear = pow(clamp(bevel(p, sample.rgb, code & 7), vec3f(0.), vec3f(64.)), vec3f(2.2));
  let hdr = select(linear * camera.gain, sample.rgb, camera.debug > .5) * camera.scale;
  return CameraSample(vec4f(min(hdr, vec3f(65000.)), 1.), velocity, z);
}
`
