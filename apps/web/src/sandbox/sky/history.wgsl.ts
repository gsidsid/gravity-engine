import { cloudBlock } from './handoff.ts'

export const skyLayer = { local: 1, banks: 0, planet: 2 } as const

const historyInputs = /* wgsl */ `
varying vUV: vec2f;
varying columnLight: vec4f;
varying columnInfo: vec4f;
uniform went: vec3f;
uniform continuity: f32;
var oldLight: texture_2d<f32>;
var oldBeside: texture_2d<f32>;
`

// A fast zoom carries a near edge across hundreds of pixels in one step.
// Only its broad contribution to the exposure is still valid. Estimate that
// column on the four quad vertices so no previous outline survives the sweep.
export const historyVertex = /* wgsl */ `
attribute position: vec2f;
${historyInputs}
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  vertexOutputs.position = vec4f(vertexInputs.position, 0., 1.);
  vertexOutputs.vUV = vertexInputs.position * .5 + .5;
  if (uniforms.continuity > 0. && length(uniforms.went) > .25) {
    let size = vec2i(textureDimensions(oldLight));
    var light = vec4f(0.);
    var info = vec4f(0.);
    for (var y = 0; y < 8; y++) {
      for (var x = 0; x < 8; x++) {
        let p = (2 * vec2i(x, y) + 1) * size / 16;
        light += textureLoad(oldLight, p, 0);
        info += textureLoad(oldBeside, p, 0);
      }
    }
    vertexOutputs.columnLight = light / 64.;
    vertexOutputs.columnInfo = info / 64.;
  }
}
`

/** Local and orbital clouds share their nine-phase sampling, neighbourhood
 * and reprojection with the planet's four-phase atmospheric reconstruction.
 * Light is premultiplied, with transmission in alpha. The second target holds
 * weighted range, ice cover, the local front (or orbital sunlight), and the
 * unexposed opacity to carry into a single subsequent exposure. */
const history = (surface: boolean) => /* wgsl */ `
${historyInputs}
uniform fromScreen: mat4x4f;
uniform before: mat4x4f;
uniform turned: mat3x3f;
uniform turn: vec2i;
uniform known: f32;
uniform layer: i32;
const localBank = ${skyLayer.local};
const surface = ${surface};
var newLightSampler: sampler;
var newLight: texture_2d<f32>;
var newBesideSampler: sampler;
var newBeside: texture_2d<f32>;
var oldLightSampler: sampler;
var oldBesideSampler: sampler;

struct Ray { light: vec4f, info: vec4f }

fn direction(uv: vec2f) -> vec3f {
  let p = uniforms.fromScreen * vec4f(uv * 2. - 1., 0., 1.);
  return uniforms.turned * normalize(p.xyz / p.w);
}

fn prior(uv: vec2f) -> vec4f {
  return textureSampleLevel(oldLight, oldLightSampler, uv, 0.);
}

// Catmull-Rom without the corners. Bilinear alone softens every frame.
fn sharp(uv: vec2f) -> vec4f {
  let size = vec2f(textureDimensions(oldLight));
  let p = uv * size;
  let c = floor(p - .5) + .5;
  let f = p - c;
  let w0 = f * (-.5 + f * (1. - .5 * f));
  let w1 = 1. + f*f * (-2.5 + 1.5 * f);
  let w2 = f * (.5 + f * (2. - 1.5 * f));
  let w3 = f*f * (-.5 + .5 * f);
  let w = w1 + w2;
  let a = (c - 1.) / size;
  let b = (c + w2/w) / size;
  let d = (c + 2.) / size;
  let s = prior(b) * w.x*w.y + prior(vec2f(b.x,a.y)) * w.x*w0.y + prior(vec2f(a.x,b.y)) * w0.x*w.y
    + prior(vec2f(d.x,b.y)) * w3.x*w.y + prior(vec2f(b.x,d.y)) * w.x*w3.y;
  return s / (w.x*w.y + w.x*(w0.y+w3.y) + w.y*(w0.x+w3.x));
}

// Local distance matches temporal reconstruction. Orbital distances are in planet radii.
fn distanceToCloud(info: vec4f, body: f32) -> f32 {
  let mean = info.r / body;
  if (uniforms.layer != localBank) { return max(1e-6, mean); }
  let front = info.b / body;
  return max(.001, front + .7 * min(max(0., mean - front), .3 + .05 * front));
}

// On the globe light.a is inverse distance. A receding limb and the
// ground clipping range always belong to this instant, even during zoom.
fn globe(ray: Ray, uv: vec2f, low: vec4f, high: vec4f, share: f32) -> Ray {
  let way = direction(uv) + uniforms.went * ray.light.a;
  let was = uniforms.before * vec4f(way, 0.);
  let ndc = was.xy / max(1e-6, was.w);
  if (was.w <= 0. || any(abs(ndc) >= vec2f(1.))) { return ray; }
  let seat = ndc * .5 + .5;
  let size = vec2f(textureDimensions(oldLight));
  let depth = textureLoad(oldLight, vec2i(seat * size), 0).a * length(way);
  if (depth < .93 * low.a - .01 || depth > 1.07 * high.a + .01) { return ray; }
  let room = high.rgb - low.rgb + .004;
  let old = clamp(sharp(seat).rgb, low.rgb - room, high.rgb + room);
  let rush = length(uniforms.went) * ray.light.a * size.y;
  let miss = abs(old - ray.light.rgb) / (high.rgb - low.rgb + .0008);
  let fault = smoothstep(.14, .65, max(max(miss.r, miss.g), miss.b));
  let weight = share * (1. - smoothstep(.1, .8, rush) * (.04 + .80 * fault));
  let light = mix(ray.light.rgb, old, weight);
  let there = textureSampleLevel(oldBeside, oldBesideSampler, seat, 0.);
  var info = mix(ray.info, there, weight);
  if (ray.info.a > 1. || there.a > 1.) { info.a = ray.info.a; }
  return Ray(vec4f(light, ray.light.a), info);
}

fn reconstruct(p: vec2i, uv: vec2f) -> Ray {
  let block = select(${cloudBlock}, 2, surface);
  let size = vec2i(textureDimensions(newLight));
  let s = clamp(p / block, vec2i(0), size - 1);
  let fresh = all(p - block * s == uniforms.turn);
  let at = (vec2f(p - uniforms.turn) / f32(block) + .5) / vec2f(size);
  var light: vec4f;
  var info: vec4f;
  if (fresh) {
    light = textureLoad(newLight, s, 0);
    info = textureLoad(newBeside, s, 0);
  } else {
    light = textureSampleLevel(newLight, newLightSampler, at, 0.);
    info = textureSampleLevel(newBeside, newBesideSampler, at, 0.);
  }
  if (uniforms.known < .5) { return Ray(light, info); }
  if (surface) {
    // Ground occlusion or open space. Tolerate bilinear roundoff at the limb.
    let dark = all(light < vec4f(1e-8, 1e-8, 1e-8, 1e-4)) && all(info == vec4f(1., 1., 1., 0.));
    if (info.a < -.5 || dark) { return Ray(light, info); }
  }

  // Keep the clear sky at infinity except where a neighbouring bank
  // supplies a closer reprojection depth for its subpixel rim.
  let local = uniforms.layer == localBank;
  let body = 1. - light.a - select(0., info.g, local);
  let middle = vec2i(floor(at * vec2f(size)));
  // Four gathers cover the same nine transmissions. On clear interiors
  // this avoids every range read and the RGB envelope. Use the clamped
  // path at the outer rim, independent of sampler address mode.
  if (!surface && light.a > .9995 && all(middle > vec2i(0)) && all(middle < size - 1)) {
    let cell = vec2f(middle);
    let texel = 1. / vec2f(size);
    let a = textureGather(3, newLight, newLightSampler, cell * texel);
    let b = textureGather(3, newLight, newLightSampler, (cell + vec2f(1., 0.)) * texel);
    let c = textureGather(3, newLight, newLightSampler, (cell + vec2f(0., 1.)) * texel);
    let d = textureGather(3, newLight, newLightSampler, (cell + 1.) * texel);
    if (all(min(min(a, b), min(c, d)) > vec4f(.9995)) && prior(uv).a > .9995) {
      return Ray(light, info);
    }
  }
  var closer = 0.;
  var low = light;
  var high = light;
  let interior = smoothstep(.08, .8, body);
  for (var y = -1; y <= 1; y++) {
    for (var x = -1; x <= 1; x++) {
      let q = clamp(middle + vec2i(x,y), vec2i(0), size - 1);
      let v = textureLoad(newLight, q, 0);
      low = min(low, v);
      high = max(high, v);
      // Opaque interiors use only their own reprojection range.
      if (!surface && interior < 1. && v.a < .98) {
        let n = textureLoad(newBeside, q, 0);
        let much = 1. - v.a - select(0., n.g, local);
        if (much > .02) { closer = max(closer, 1. / distanceToCloud(n, much)); }
      }
    }
  }
  var share = select(uniforms.known, .5, fresh);
  if (surface) { return globe(Ray(light, info), uv, low, high, share); }
  if (low.a > .9995 && prior(uv).a > .9995) { return Ray(light, info); }
  let d = direction(uv);
  // A sparse rim needs its neighbour's range. Inside a bank, reproject
  // the actual column using the same front and mean as the flight camera.
  // Otherwise a single near wisp can move a whole 3×3 footprint with it.
  let point = distanceToCloud(info, max(.002, body));
  let anchor = mix(closer, 1. / point, interior);
  let was = uniforms.before * vec4f(d + uniforms.went * anchor, 0.);
  let ndc = was.xy / max(1e-6, was.w);
  if (was.w <= 0. || any(abs(ndc) >= vec2f(1.))) { return Ray(light, info); }
  let seat = ndc * .5 + .5;
  let still = uniforms.before * vec4f(d, 0.);
  let drift = (seat * 2. - 1. - still.xy / max(1e-6, still.w)) * .5 * vec2f(textureDimensions(oldLight));
  let pixels = length(drift);
  let rush = smoothstep(4., 18., pixels) * smoothstep(.002, .04, body);
  let travel = length(uniforms.went);
  // A slow translation and a clear ice channel never use the blurred
  // samples. Keep the same filter for rapid parallax and moving ice.
  var soft = vec4f(0.);
  if (rush > 0. || (local && info.g > 0. && travel > .002)) {
    var weight = 0.;
    for (var y = -1; y <= 1; y++) {
      for (var x = -1; x <= 1; x++) {
        let q = clamp(middle + vec2i(x,y), vec2i(0), size - 1);
        let off = vec2f(q) + .5 - at * vec2f(size);
        let k = exp(-.9 * dot(off, off));
        soft += k * textureLoad(newLight, q, 0);
        weight += k;
      }
    }
    soft /= weight;
  }
  light = mix(light, soft, rush);

  // Newly visible points begin soft. Retaining the full history there
  // would leave blocks as each of the nine sparse rays arrives.
  let room = .12 * (high - low) + .002;
  let old = sharp(seat);
  var kept = clamp(old, low - room, high + room);
  let agree = 1. - smoothstep(.02, .2, abs(old.a - kept.a));
  let apart = abs(old - kept) / vec4f(.1 + high.rgb, 1.);
  let delta = max(max(apart.r, apart.g), max(apart.b, apart.a));
  kept = mix(kept, light, min(1., smoothstep(.02, .2, delta) + .7 * rush));
  if (local && uniforms.known > .5) {
    // A vertical descent can move the eye tens of metres while a distant
    // bank barely moves across the image. Keep its reprojected samples.
    // Refresh quickly on disocclusion, close passes and large parallax.
    let edge = smoothstep(.08, .25, abs(old.a - light.a));
    let near = smoothstep(.03, .10, travel * anchor);
    let uncertain = max(max(edge, near), smoothstep(3., 14., pixels));
    share = mix(share, .25, smoothstep(.015, .035, travel) * uncertain);
  }
  let icy = smoothstep(.5, .95, select(0., info.g, local) / max(.001, 1. - light.a)) * smoothstep(.002, .02, travel);
  kept = mix(kept, soft, icy);
  light = mix(light, soft, icy);

  // Depth starts at the previous eye. Refresh over one local step in km
  // or one sixth of the orbital occlusion tolerance. The orbital divisor
  // uses the same bilinear filter as depth, including at clear edges.
  let there = textureSampleLevel(oldBeside, oldBesideSampler, seat, 0.);
  let gone = select(there.a, 1. - old.a - there.g, local);
  let moved = select(min(1., travel * 10000.), smoothstep(0., .012, travel), local);
  let carry = share * agree * (1. - moved);
  var ranges = vec2f(0.);
  if (body > .002) {
    ranges = info.rb / body;
    if (gone > .002) { ranges = mix(ranges, there.rb / gone, carry); }
  } else {
    if (gone > .002) { ranges = there.rb / gone; }
    if (!local && closer > 0.) { ranges.x = mix(ranges.x, 1. / closer, moved); }
  }
  light = mix(light, kept, share);
  info = mix(info, there, select(carry, share * agree, local));
  ranges *= max(0., 1. - light.a - select(0., info.g, local));
  info.r = ranges.x;
  if (local) { info.b = ranges.y; }
  return Ray(light, info);
}

// Only the dense side of a crossing can be the bank passing the eye.
// Store unexposed opacity so a gap cannot echo a second frame later.
fn expose(ray: Ray, uv: vec2f) -> Ray {
  if (surface) { return ray; }
  var r = ray;
  let local = uniforms.layer == localBank;
  let body = max(0., 1. - ray.light.a - select(0., ray.info.g, local));
  r.info.a = body;
  let path = length(uniforms.went);
  // A jump still cuts immediately. Only consecutive, similar translations
  // can extend exposure through a bank near the moving eye.
  let beyond = smoothstep(.25, .33, path);
  let travel = beyond * uniforms.continuity;
  let shutter = 1. - beyond + travel;
  if (!local || uniforms.known < 1. || path <= .006 || shutter <= 0. || ray.info.g > .001) {
    return r;
  }
  let d = direction(uv);
  let previous = uniforms.before * vec4f(d, 0.);
  if (previous.w <= 0.) { return r; }
  let swing = length(.5 * previous.xy / previous.w + .5 - uv);
  if (swing >= .025) { return r; }
  let spread = select(0., beyond, uniforms.continuity > 0.);
  let there = mix(textureSampleLevel(oldBeside, oldBesideSampler, uv, 0.), fragmentInputs.columnInfo, spread);
  if (there.g > .001 || abs(body - there.a) <= .03) { return r; }
  let old = mix(prior(uv), fragmentInputs.columnLight, spread);
  let was = max(.001, 1. - old.a - there.g);
  let change = min(abs(body - there.a), abs(body - was));
  let front = select(there.b / was, ray.info.b / max(.001, body), body > there.a);
  // A smooth dolly can cross the entire near field within one exposure.
  // Extend the 60 m aperture along each ray by at most one step. Sideways
  // motion gains no depth, and separate banks beyond 500 m stay sharp.
  let reach = mix(.06, clamp(abs(dot(d, uniforms.went)), .06, .5), travel);
  let exposure = .5 * smoothstep(.03, .16, change) * (1. - smoothstep(.25 * reach, reach, front))
    * smoothstep(.006, .017, path) * shutter
    * (1. - smoothstep(.008, .025, swing));
  let scale = there.a / was;
  r.light = mix(ray.light, vec4f(scale * old.rgb, 1. - there.a), exposure);
  r.info = vec4f(mix(ray.info.rgb, scale * there.rgb, exposure), body);
  // Keep the first contact for the reverse crossing only while its
  // contribution still occludes something. A mean loses the near edge.
  let covered = max(0., 1. - r.light.a - r.info.g);
  let weight = select(exposure, 1. - exposure, body > there.a);
  let visible = smoothstep(.005, .03, weight * max(body, there.a));
  r.info.b = mix(r.info.b, min(r.info.b, front * covered), visible);
  return r;
}

@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let ray = reconstruct(vec2i(fragmentInputs.position.xy), fragmentInputs.vUV);
  let result = expose(ray, fragmentInputs.vUV);
  fragmentOutputs.fragData0 = result.light;
  fragmentOutputs.fragData1 = result.info;
}
`

// Keep one program for both cloud layers. A separate constant lets the
// GPU omit cloud reprojection entirely from the four-phase terrain pass.
export const cloudHistory = history(false)
export const planetHistory = history(true)
