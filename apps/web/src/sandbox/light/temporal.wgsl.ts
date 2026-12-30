import { bodyLimit, restless } from './motion.ts'

// Shared by the shipping kernel and the spatial comparison fixtures.
// Four matrices and 22 floats, rounded up to the next matrix boundary.
export const bodyOffset = 88
export const temporalBindings = /* wgsl */ `
struct Camera {
  observer: mat4x4f, siteBefore: mat4x4f, shipBefore: mat4x4f, cloudView: mat4x4f,
  lens: vec4f, planet: vec4f,
  clip: vec2f, full: vec2f, display: vec2f, jitter: vec2f,
  age: f32, moving: f32, shipDepth: f32, gale: f32,
  bodies: f32, cloudy: f32,
  bodyBefore: array<mat4x4f, ${bodyLimit}>,
}
@group(0) @binding(0) var<uniform> camera: Camera;
@group(0) @binding(2) var linearClamp: sampler;
@group(0) @binding(3) var lit: texture_2d<f32>;
@group(0) @binding(4) var depthMap: texture_2d<f32>;
@group(0) @binding(5) var surfaceMeta: texture_2d<f32>;
@group(0) @binding(6) var past: texture_2d<f32>;
@group(0) @binding(7) var cloudLight: texture_2d<f32>;
@group(0) @binding(8) var cloudAway: texture_2d<f32>;
@group(0) @binding(9) var outputImage: texture_storage_2d<rgba16float, write>;
@group(0) @binding(10) var emission: texture_2d<f32>;
`

export const temporalShader = /* wgsl */ `${temporalBindings}
// A 16 x 8 block covers at most 17 x 9 source centres (even rounding on
// an odd canvas). Include the one-texel halo before clamping the edges.
var<workgroup> colour: array<vec4f, 209>;
var<workgroup> depths: array<f32, 209>;

fn broken(v: vec4f) -> bool {
  let exponent = vec4u(0x7f800000u);
  return any((bitcast<vec4u>(v) & exponent) == exponent);
}

fn peak(c: vec3f) -> f32 { return max(c.r, max(c.g, c.b)); }
fn packLight(rgb: vec3f) -> vec3f {
  let c = rgb / (1. + peak(rgb));
  return vec3f(dot(c, vec3f(.25, .5, .25)), dot(c, vec3f(.5, 0., -.5)), dot(c, vec3f(-.25, .5, -.25)));
}
fn unpackLight(c: vec3f) -> vec3f {
  let t = c.x - c.z;
  let rgb = vec3f(t + c.y, c.x + c.z, t - c.y);
  return rgb / max(.001, 1. - peak(rgb));
}
fn metres(z: f32) -> f32 {
  let clip = camera.clip;
  return clip.x / (max(0., 1. - z) + z * (clip.x / clip.y));
}

// Integer centres keep the same tie break at exact 3:2 boundaries.
fn footprint(id: vec2i) -> vec2i {
  if (all(camera.full == camera.display)) { return id; }
  return ((2 * id + vec2i(1)) * vec2i(camera.full)) / (2 * vec2i(camera.display));
}

struct Samples {
  sum: vec3f, weight: f32,
  focus: vec3f, support: f32,
  mean: vec3f, samples: f32,
  square: vec3f, closest: f32,
  front: vec2i, nearest: f32, farthest: f32, blown: f32,
}

fn tap(s: ptr<function, Samples>, p: vec2i, base: vec2i, moment: f32, k: f32) {
  let i = (p.y - base.y) * 19 + p.x - base.x;
  let z = depths[i];
  if (z < 0.) { return; }
  let c = colour[i];
  (*s).blown = max((*s).blown, 1. - c.a);
  (*s).sum += c.rgb * k;
  (*s).weight += k;
  (*s).closest = max((*s).closest, k);
  (*s).focus += c.rgb * (k * k);
  (*s).support += k * k;
  (*s).samples += moment;
  (*s).mean += moment * c.rgb;
  (*s).square += moment * c.rgb * c.rgb;
  if (z < (*s).nearest) { (*s).front = p; (*s).nearest = z; }
  (*s).farthest = max((*s).farthest, z);
}

// Separable weights, constant component indices and row-major depth ties.
fn row(s: ptr<function, Samples>, base: vec2i, x: vec3i, y: i32, m: vec3f, k: vec3f) {
  tap(s, vec2i(x.x, y), base, m.x, k.x);
  tap(s, vec2i(x.y, y), base, m.y, k.y);
  tap(s, vec2i(x.z, y), base, m.z, k.z);
}

fn neighbourhood(id: vec2i, base: vec2i) -> Samples {
  let centre = footprint(id);
  let remainder = (2 * id + vec2i(1)) * vec2i(camera.full) - 2 * centre * vec2i(camera.display);
  let f = vec2f(remainder) / (2. * camera.display);
  // Continuous quadratic B-spline moments bound the history. The two
  // Gaussian widths reconstruct the current light from the same taps.
  let left = .5 * (1. - f) * (1. - f);
  let right = .5 * f * f;
  let mid = 1. - left - right;
  let wx = vec3f(left.x, mid.x, right.x);
  let ox = vec3f(-.5, .5, 1.5) - camera.jitter.x - f.x;
  let oy = vec3f(-.5, .5, 1.5) - camera.jitter.y - f.y;
  let bx = exp(-2.4 * ox * ox);
  let by = exp(-2.4 * oy * oy);
  let top = vec2i(camera.full) - vec2i(1);
  let xs = clamp(vec3i(centre.x) + vec3i(-1, 0, 1), vec3i(0), vec3i(top.x));
  var s: Samples;
  s.nearest = 1.;
  s.front = centre;
  row(&s, base, xs, max(0, centre.y - 1), wx * left.y, bx * by.x);
  row(&s, base, xs, centre.y, wx * mid.y, bx * by.y);
  row(&s, base, xs, min(top.y, centre.y + 1), wx * right.y, bx * by.z);
  return s;
}

// Distance in metres to the planet or dominant cloud, and cloud coverage.
// The first and mean cloud depths are stored in kilometres times opacity.
fn skyDepth(ray: vec3f) -> vec2f {
  var away = 1e9f;
  let planet = camera.planet;
  if (planet.w > 0.) {
    let b = dot(ray, planet.xyz);
    let r = length(planet.xyz) - planet.w;
    let c = planet.w * (2. * r + planet.w);
    let disc = b * b - c;
    if (b > 0. && disc > 0.) { away = c / (b + sqrt(disc)); }
  }
  if (camera.cloudy > .5) {
    let there = camera.cloudView * vec4f(ray, 0.);
    let spot = there.xy / max(1e-6, there.w) * .5 + .5;
    if (there.w > 0. && all(abs(spot - .5) < vec2f(.5))) {
      let bank = textureSampleLevel(cloudAway, linearClamp, spot, 0.).rgb;
      let body = 1. - textureSampleLevel(cloudLight, linearClamp, spot, 0.).a - bank.g;
      if (body > .12) {
        let front = bank.b / body;
        let face = max(.001, front + .7 * min(max(0., bank.r / body - front), .3 + .05 * front));
        return vec2f(min(away, 1000. * face), body);
      }
    }
  }
  return vec2f(away, 0.);
}

fn drift(p: vec3f, q: vec3f) -> f32 {
  let a = camera.siteBefore * vec4f(p, 1.);
  let b = camera.siteBefore * vec4f(q, 1.);
  if (a.w <= 1e-5 || b.w <= 1e-5) { return 8.; }
  return length((a.xy / a.w - b.xy / b.w) * .5 * camera.display);
}

fn historyAt(uv: vec2f) -> vec4f {
  return textureSampleLevel(past, linearClamp, uv, 0.);
}

// Five bilinear Catmull-Rom taps. On a depth discontinuity, pull the
// affected taps towards the nearest valid sample. A planar slope (such as
// water at a grazing angle) predicts the centre and keeps the whole filter.
fn pastAt(uv: vec2f, prior: vec4f) -> vec3f {
  let p = uv * camera.display;
  let c = floor(p - .5) + .5;
  let f = p - c;
  let w0 = f * (-.5 + f * (1. - .5 * f));
  let w1 = 1. + f * f * (-2.5 + 1.5 * f);
  let w2 = f * (.5 + f * (2. - 1.5 * f));
  let w3 = f * f * (-.5 + .5 * f);
  let w12 = w1 + w2;
  let o = w2 / w12;
  let a = (c - 1.) / camera.display;
  let b = (c + o) / camera.display;
  let d = (c + 2.) / camera.display;
  var mid = historyAt(b);
  var left = historyAt(vec2f(a.x, b.y));
  var right = historyAt(vec2f(d.x, b.y));
  var low = historyAt(vec2f(b.x, a.y));
  var high = historyAt(vec2f(b.x, d.y));
  let slope = vec2f(right.a - left.a, high.a - low.a) / 3.;
  let bend = abs(vec2f(left.a, low.a) + (1. + o) * slope - mid.a);
  let residual = abs(mid.a - prior.a - dot(o - step(vec2f(.5), f), slope));
  let error = max(residual, max(bend.x, bend.y));
  let scale = .025 + .018 * abs(prior.a);
  if (error > scale) {
    let edge = smoothstep(scale, 2. * scale, error);
    let units = 2048. / max(1., abs(prior.a));
    let gap = abs(vec4f(left.a, right.a, low.a, high.a) - prior.a);
    let replace = edge * clamp(gap * units - 1., vec4f(0.), vec4f(1.));
    mid = mix(mid, prior, edge * clamp(abs(mid.a - prior.a) * units - 1., 0., 1.));
    left = mix(left, prior, replace.x);
    right = mix(right, prior, replace.y);
    low = mix(low, prior, replace.z);
    high = mix(high, prior, replace.w);
  }
  var sum = vec4f(mid.rgb, 1.) * w12.x * w12.y;
  sum += vec4f(low.rgb, 1.) * w12.x * w0.y;
  sum += vec4f(left.rgb, 1.) * w0.x * w12.y;
  sum += vec4f(right.rgb, 1.) * w3.x * w12.y;
  sum += vec4f(high.rgb, 1.) * w12.x * w3.y;
  return max(sum.rgb / sum.w, vec3f(0.));
}

fn signedDepth(sky: bool, ship: bool, depth: f32) -> f32 {
  return select(select(1., -1., ship) * min(depth, 65000.), 0., sky);
}

fn resolve(id: vec2i, base: vec2i) -> vec4f {
  let s = neighbourhood(id, base);
  if (s.weight <= 0.) { return vec4f(0.); }
  var now = s.sum / s.weight;
  let mark = s.nearest > .999996 && s.nearest < 1.;
  var depth = metres(s.nearest);
  if (mark) {
    let terrain = textureLoad(emission, s.front, 0).a;
    if (terrain < 0.) { depth = -16. * terrain; }
  }
  // Motion uses the pre-weather surface. Tagged soil is stationary,
  // while a leaf keeps its wind response. Body tags never carry rain.
  let rawSurface = textureLoad(surfaceMeta, s.front, 0);
  let rawCode = i32(rawSurface.a * 255. + .5);
  let receiver = i32(rawSurface.r * 255. + .5);
  let code = select(rawCode, 1, rawCode == 3 && receiver > 128 && receiver < 255);
  var sky = s.nearest >= 1.;
  let ship = !sky && (code / 8 == 1 || depth < camera.shipDepth);
  let centreUV = (vec2f(s.front) + .5) / camera.full;
  let view = vec3f((centreUV * 2. - 1. + camera.lens.zw) * camera.lens.xy, -1.);
  var position = (camera.observer * vec4f(view * depth, 1.)).xyz;
  var distant = sky;
  var apart = 0.f;
  if (sky || (!ship && camera.cloudy > .5 && depth > 600.)) {
    let ray = normalize((camera.observer * vec4f(view, 0.)).xyz);
    let bank = skyDepth(ray);
    if (bank.x > 0. && bank.x < 1e8) {
      let there = camera.observer[3].xyz + ray * bank.x;
      if (sky) {
        position = there;
        distant = false;
      } else if (bank.y > 0. && bank.x < distance(position, camera.observer[3].xyz)) {
        apart = drift(position, there);
        if (bank.y > .5) { position = there; sky = true; }
      }
    }
  }
  let tag = signedDepth(sky, ship, depth);
  let fresh = vec4f(max(unpackLight(now), vec3f(0.)), tag);
  if (camera.age < .5) { return fresh; }

  // Rotate empty sky, translate cloud banks and terrain, and reconstruct
  // the ship or each individually tracked vehicle in its previous frame.
  let body = code / 8 - 2;
  var clip: vec4f;
  if (distant) {
    clip = camera.siteBefore * vec4f((camera.observer * vec4f(view, 0.)).xyz, 0.);
  } else if (body >= 0 && body < i32(camera.bodies) && !ship && !sky) {
    clip = camera.bodyBefore[body] * vec4f(position, 1.);
  } else if (ship) {
    clip = camera.shipBefore * vec4f(position, 1.);
  } else {
    clip = camera.siteBefore * vec4f(position, 1.);
  }
  if (!(clip.w > 0.) || broken(clip)) { return fresh; }
  let shift = clip.xy / clip.w * .5 + .5 - (centreUV - camera.jitter / camera.full);
  let uv = (vec2f(id) + .5) / camera.display + shift;
  if (any(uv < vec2f(0.)) || any(uv >= vec2f(1.))) { return fresh; }
  let prior = textureLoad(past, vec2i(uv * camera.display), 0);
  if (broken(vec4f(prior.a)) || sign(prior.a) != sign(tag)) { return fresh; }
  var error = select(abs(abs(prior.a) - min(clip.w, 65000.)) / (.025 + .018 * clip.w), 0., sky);
  let speed = length(shift * camera.display);
  var foliage = 0.f;
  // At low motion a blade can exchange depth with another blade in the
  // same pixel. A fast axial approach can have zero projected motion.
  if (code == 3 && !ship && !sky && speed < .7 && abs(clip.w - depth) < .005 + .001 * depth) {
    let range = max(.5, depth);
    let rear = metres(s.farthest);
    let still = (1. - smoothstep(.008, .055, speed)) * (1. - smoothstep(.00008, .0004, abs(clip.w - depth) / range));
    let gap = abs(clip.w - prior.a) / max(.5, clip.w);
    let overlap = (1. - smoothstep(.02, .12, (prior.a - rear) / range)) *
                  (1. - smoothstep(.5, .85, gap)) * step(clip.w, prior.a);
    let trust = max(1. - smoothstep(.16, .4, gap), still * overlap);
    foliage = (1. - smoothstep(.1, .7, speed)) * trust;
    let span = (rear - depth) / range;
    let layers = mix(smoothstep(.005, .035, span), smoothstep(.0006, .007, span), still);
    error *= 1. - foliage * layers;
  }
  if (error >= 2.) { return fresh; }
  var old = prior.rgb;
  if (!(speed < .001 || (foliage > 0. && speed < .01))) { old = pastAt(uv, prior); }
  if (broken(vec4f(old, 0.))) { return fresh; }

  // Only accepted history needs moments and variance clipping.
  var mean = now;
  var sigma = vec3f(0.);
  if (s.samples >= .0001) {
    mean = s.mean / s.samples;
    sigma = 1.15 * sqrt(max(vec3f(0.), s.square / s.samples - mean * mean));
  }
  var history = packLight(min(old, vec3f(64.)));
  var hold = min(camera.age, 24.) * (1. - smoothstep(.65, 2., error));
  var swaying = select(0., smoothstep(1., 14., camera.gale), (code & 7) == 3);
  if (code / 8 == ${restless}) { swaying = 1.; }
  let blown = smoothstep(.02, .3, s.blown);
  swaying = max(swaying, blown);
  let delta = history - mean;
  if (camera.moving > .5 || sky || apart > 0. || swaying > 0.) {
    let tuft = foliage * (1. - blown) * (1. - smoothstep(0., 1., apart));
    let reach = mix(mix(1.6, 1., clamp(speed * .2 + .5 * swaying, 0., 1.)), 2.4, tuft);
    let m = peak(abs(delta / max(sigma * reach, vec3f(.0018))));
    if (m > 1.) { history = mean + delta / m; }
    let limit = mix(mix(9., 3., clamp(speed * .075 + .75 * swaying, 0., 1.)), 1.5, smoothstep(1., 8., apart));
    hold = min(hold, mix(limit, 6., tuft)) * (1. - .8 * smoothstep(1.5, 5., m));
  } else {
    let m = peak(abs(delta) / (3. * sigma + .002 + .03 * mean.x));
    if (m > 1.) { history = mean + delta / m; hold = min(hold, 3. / m); }
  }
  // Keep the first flash of a beacon. Spend trusted history on sharper
  // reconstruction only on steady surfaces, excluding sky and water.
  hold *= 1. - .92 * smoothstep(.08, .27, abs(now.x - history.x) - sigma.x);
  var stable = smoothstep(1.5, 5., hold) * (1. - smoothstep(1., 8., speed)) * (1. - swaying);
  if (sky || (code & 7) == 5) { stable = 0.; }
  if (s.support > 1e-6) { now = mix(now, s.focus / s.support, .87 * stable); }
  let close = s.closest * mix(1., s.closest, stable);
  let result = unpackLight(mix(history, now, close / (close + hold)));
  return vec4f(clamp(result, vec3f(0.), vec3f(64.)), tag);
}

@compute @workgroup_size(16, 8)
fn temporal(@builtin(workgroup_id) group: vec3u,
            @builtin(local_invocation_index) lane: u32,
            @builtin(global_invocation_id) gid: vec3u) {
  let tile = vec2i(16, 8);
  let start = vec2i(group.xy) * tile;
  let stop = min(start + tile, vec2i(camera.display));
  let base = max(footprint(start) - vec2i(1), vec2i(0));
  let end = min(footprint(stop - vec2i(1)) + vec2i(2), vec2i(camera.full));
  let span = end - base;
  for (var i = i32(lane); i < span.x * span.y; i += 128) {
    let xy = vec2i(i % span.x, i / span.x);
    let j = xy.y * 19 + xy.x;
    let c = textureLoad(lit, base + xy, 0);
    let z = textureLoad(depthMap, base + xy, 0).r;
    // A broken colour cannot claim the nearest surface. Test exponent
    // bits before arithmetic, including on adapters using fast math.
    if (broken(c) || broken(vec4f(z))) {
      depths[j] = -1.;
    } else {
      colour[j] = vec4f(packLight(clamp(c.rgb, vec3f(0.), vec3f(64.))), c.a);
      depths[j] = z;
    }
  }
  workgroupBarrier();
  if (any(gid.xy >= vec2u(camera.display))) { return; }
  let id = vec2i(gid.xy);
  let result = resolve(id, base);
  textureStore(outputImage, id, result);
}
`
