import { rainReceiverWGSL } from '../sandbox/renderer/rainGround.ts'
import { bodyLimit, restless } from '../sandbox/light/motion.ts'
import { flightDepth } from '../sandbox/light/flightDepth.wgsl.ts'

// The next matrix after clipScale and foliage starts on a 16-byte boundary.
export const skyStart = 92
export const planetStart = skyStart + 16
export const bodyStart = planetStart + 16

// RaySynapse Camera light, Camera motion and D32. Fragment positions in
// this pass are top-left. Gravity field textures and its projection are
// lower-left. The projection has *already* received the native jitter.
export const flightReceiver = /* wgsl */ `
struct Camera {
  observer: mat4x4f, siteBefore: mat4x4f, shipBefore: mat4x4f, cloudView: mat4x4f,
  lens: vec4f, planet: vec4f,
  clip: vec2f, full: vec2f, display: vec2f, jitter: vec2f,
  reset: f32, gain: f32, shipDepth: f32, gale: f32,
  bodies: f32, cloudy: f32, debug: f32, scale: f32,
  clipScale: f32, foliage: f32, stationary: f32,
  skyBefore: mat4x4f, planetBefore: mat4x4f,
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

// Also used by the depth recorder. surfaceDepth is the receiver before
// cloud composition (zero beyond the geometry), depth the visible one.
struct Receiver {
  code: i32, ship: bool, cloud: bool, distant: bool,
  centre: vec2f, world: vec3f, pos: vec3f,
  surfaceDepth: f32, depth: f32, apart: f32,
}

fn receiver(p: vec2i, z: f32) -> Receiver {
  var mat = textureLoad(surfaceMeta, p, 0);
  _ = rainReceiver(&mat);
  let code = i32(mat.a * 255. + .5);
  let owner = code / 8;
  // Reciprocal W can outlive depth precision in a long view from the
  // cockpit. The sky writes colour only, so a tagged last row of ocean
  // or terrain is still a real surface when D32 rounds up to 1.
  var distant = z >= 1. && code == 0;
  // Geometry ends at the actual clip plane, including the last half-
  // float bin of the reciprocal-W marker. A spherical sky or cloud can
  // lie beyond the geometry and still contributes its correct motion.
  var depth = min(metres(z), camera.clip.y);
  if (!distant && z > .999996) {
    let terrain = textureLoad(emission, p, 0).a;
    if (terrain < 0.) { depth = min(-16. * terrain, camera.clip.y); }
  }
  let surfaceDepth = select(depth, 0., distant);
  let ship = !distant && (owner == 1 || depth < camera.shipDepth);
  let centre = (vec2f(p) + .5) / camera.full;
  let view = vec3f((centre * 2. - 1. + camera.lens.zw) * camera.lens.xy, -1.);
  let world = (camera.observer * vec4f(view, 0.)).xyz;
  var pos = camera.observer[3].xyz + world * depth;
  var cloud = false;
  var apart = 0.f;
  if (distant || (!ship && camera.cloudy > .5 && depth > 600.)) {
    let ray = normalize(world);
    let bank = skyDepth(ray);
    if (bank.x > 0. && bank.x < 1e8) {
      let there = camera.observer[3].xyz + ray * bank.x;
      // In a gap the bank returns the reference sphere. On slopes
      // below sea level this can lie in front of actual terrain, but
      // it contributes no cloud and must not invalidate its motion.
      if (distant || (bank.y > 0. && bank.x < length(world) * depth)) {
        if (!distant) { apart = drift(pos, there); }
        if (distant || bank.y > .5) {
          pos = there;
          depth = bank.x / length(world);
          distant = false;
          cloud = bank.y > 0.;
        }
      }
    }
  }
  return Receiver(code, ship, cloud, distant, centre, world, pos, surfaceDepth, depth, apart);
}
`

export const flightSurface = /* wgsl */ `${flightReceiver}
// One full-screen triangle, one sample per pixel. Each invocation owns a
// different entry, reads its own last sample and always replaces it. The
// read-only receiver used by the depth recorder does not see this buffer.
@group(0) @binding(8) var<storage, read_write> blades: array<u32>;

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

// All depth keys in [2, 65536) share the same top four exponent bits
// (0x40000000). Reuse those for the age and the sign for clear sky.
// Keep the original f32 until the draw. Rounding to half here can give
// a different result than the adapter writing the motion attachment.
fn crownMotion(index: u32, tree: bool, sky: bool, motion: vec4f) -> vec4f {
  var last = 0u;
  if (camera.foliage > 1.) { last = blades[index]; }
  let frames = (last >> 27u) & 15u;
  let wasSky = (last >> 31u) != 0u;
  let before = bitcast<f32>((last & 0x07ffffffu) | 0x40000000u);
  let z = motion.w;
  // Two layers of foliage or a glimpse of sky can be much farther
  // apart than a tree and its supporting slope. Keep the stricter
  // range check on terrain and reject all unmarked foreground.
  let through = (tree && wasSky) || (frames == 12u && sky);
  let extent = select(min(2500., .5 * min(before, z)), 6500., tree && frames == 12u);
  let overlap = before >= 128. && (through || (wasSky == sky && abs(before - z) <= extent));
  let remaining = select(0u, frames - 1u, overlap && frames > 0u);
  let age = select(remaining, 12u, tree);
  blades[index] = (bitcast<u32>(z) & 0x07ffffffu) | (age << 27u) | select(0u, 0x80000000u, sky);
  if (overlap && (tree || frames > 0u)) { return vec4f(0., 0., -before, motion.w); }
  return motion;
}

// Jitter can exchange a blade with the soil behind it while the camera
// and both surfaces stand still. Predict the actual depth of the last
// sample only for that overlap. Leave the depth test, current depth
// and hardware depth alone. Use the still colour resolve only on pause.
// Positive is thin vegetation, negative is local porous ground tagged
// by land/appearance.wgsl.ts. Zero clears coverage for all other pixels.
fn foliageMotion(index: u32, p: vec2i, hit: Receiver, prior: f32, alpha: f32, motion: vec4f) -> vec4f {
  var here = 0.f;
  let z = hit.depth;
  let still = !hit.ship && !hit.cloud && alpha > .995 && motion.z > 0. &&
      all(abs(motion.xy * camera.display) < vec2f(.003));
  if (still && camera.stationary > .5 && hit.code == 0 && hit.surfaceDepth == 0. && motion.w >= 128.) {
    return crownMotion(index, false, true, motion);
  }
  if (still && (hit.code == 3 || hit.code == 1) &&
      z >= 2. && z < 8500. && abs(prior - z) < .0001 * z) {
    if (z < 96. && (camera.stationary > .5 || camera.gale < 2.)) {
      if (hit.code == 3) { here = z; }
      else if (textureLoad(emission, p, 0).a == .25) { here = -z; }
    } else if (camera.stationary > .5 && z >= 128.) {
      let mark = textureLoad(emission, p, 0).a;
      let tree = mark == .375 || hit.code == 3;
      if (tree || (hit.code == 1 && (mark == .125 || mark < 0.))) {
        return crownMotion(index, tree, false, motion);
      }
    }
  }
  var last = 0.f;
  if (here != 0. && camera.foliage > 1.) { last = bitcast<f32>(blades[index]); }
  blades[index] = bitcast<u32>(here);
  if (last != 0. && (last > 0. || here > 0.)) {
    let before = abs(last);
    let near = min(before, z);
    // At grazing incidence the next tuft or soil can lie many
    // metres behind the same straw. Only bridge that gap when wind,
    // camera and time are frozen. Keep clear of the -2 SDK sentinel
    // even after conversion to the half-float motion attachment.
    let frozen = camera.stationary > .5 && before > 2.01;
    let extent = select(min(5., .25 * near), min(16., .5 * near), frozen);
    if (abs(before - z) < extent) {
      return vec4f(0., 0., select(before, -before, frozen), motion.w);
    }
  }
  return motion;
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
  // The lower bound and early rejection must agree. A brighter tap
  // cannot get darker by crossing the threshold between jitter phases.
  let floorValue = .075;
  if (value <= floorValue || kind == 0 || kind == 3 || camera.debug > .5) { return c; }
  // A smooth panel normally establishes support with the first two
  // fetches. Every further direction can only increase the limit.
  let across = support(p, vec2i(1, 0));
  if (value <= floorValue + 1.85 * across) { return c; }
  let origin = textureLoad(emission, p, 0);
  if (origin.a > .5 || peak(origin.rgb) > .14) { return c; }
  let cross = max(across, support(p, vec2i(0, 1)));
  let diagonal = max(support(p, vec2i(1, 1)), support(p, vec2i(1, -1)));
  let limit = floorValue + 1.85 * max(cross, diagonal);
  return c * min(1., limit / value);
}

@fragment fn surface(@builtin(position) xy: vec4f) -> CameraSample {
  let uv = vec2f(xy.x / camera.display.x, 1. - xy.y / camera.display.y);
  let p = clamp(vec2i(uv * camera.full), vec2i(0), vec2i(camera.full) - 1);
  var sample = textureLoad(lit, p, 0);
  // Native and reconstructed flight grids line up exactly. Separate
  // sampling experiments can request a larger source than the camera.
  if (any(camera.display != camera.full)) {
    sample = textureSampleLevel(lit, linearClamp, uv, 0.);
  }
  let z = textureLoad(depthMap, p, 0).r;
  let index = u32(xy.y) * u32(camera.display.x) + u32(xy.x);
  let mappedDepth = saturate(select(1. - (1. - z) * camera.clipScale, z, camera.clipScale == 1.));
  if (broken(sample) || broken(vec4f(z))) {
    // A broken colour cannot accumulate, but its surface still
    // occludes a native lamp or lens drawn behind the hull.
    if (camera.foliage > 0.) { blades[index] = 0u; }
    return CameraSample(vec4f(0.,0.,0.,1.), vec4f(0.), select(mappedDepth, 1., broken(vec4f(z))));
  }
  let hit = receiver(p, z);
  var owner = hit.code / 8;
  if (owner == ${restless}) {
    let slot = i32(round(128. * textureLoad(emission, p, 0).a));
    if (slot >= 2 && slot < 2 + i32(camera.bodies)) { owner = slot; }
    else if (camera.stationary > .5) { owner = 0; }
  }
  var clip: vec4f;
  if (hit.distant) {
    clip = camera.skyBefore * vec4f(hit.world, 0.);
  } else if (hit.surfaceDepth == 0. && camera.planet.w > 0.) {
    // Celestial distances are already in metres. The map's scaled
    // camera position never enters the planet's projection.
    clip = camera.planetBefore * vec4f(hit.world * hit.depth, 1.);
  } else if (hit.ship) {
    clip = camera.shipBefore * vec4f(hit.pos, 1.);
  } else if (owner >= 2 && owner < 2 + i32(camera.bodies) && !hit.cloud) {
    clip = camera.bodyBefore[owner - 2] * vec4f(hit.pos, 1.);
  } else {
    clip = camera.siteBefore * vec4f(hit.pos, 1.);
  }
  // RaySynapse's stock and super-resolution paths both expect previous
  // minus current UV, independent of projection jitter. Zero prior depth
  // rejects a disocclusion even when the new pixel has the same colour.
  var velocity = vec4f(0., 0., 0., select(rangeKey(hit.depth), 65000., hit.distant));
  if (camera.reset == 0. && clip.w > 1e-5 && !broken(clip) && owner != ${restless} &&
      sample.a > .8 && hit.apart < 1.25 && !(hit.code == 3 && camera.gale > 24. && camera.stationary < .5)) {
    let old = clip.xy / clip.w * .5 + .5;
    let shift = old - (hit.centre - camera.jitter / camera.full);
    if (all(abs(shift) < vec2f(1.))) {
      velocity = vec4f(shift.x, -shift.y, select(rangeKey(clip.w), 65000., hit.distant), velocity.w);
    }
  }
  if (camera.foliage > 0.) { velocity = foliageMotion(index, p, hit, clip.w, sample.a, velocity); }
  let linear = pow(clamp(bevel(p, sample.rgb, hit.code & 7), vec3f(0.), vec3f(64.)), vec3f(2.2));
  let hdr = select(linear * camera.gain, sample.rgb, camera.debug > .5) * camera.scale;
  return CameraSample(vec4f(min(hdr, vec3f(65000.)), 1.), velocity, mappedDepth);
}
`
