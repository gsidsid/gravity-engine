import { viewRays } from './rays.wgsl.ts'

// One stochastic path per 2×2 surface block. Both a dense grid and a
// compacted list address the same path pixel, including its R2 sequence.
export const tracePaths = /* wgsl */ `${viewRays}
const skyGain = 2.9;
const restingPath = vec4f(0., 0., 0., -1.);

fn pathMetres(z: f32) -> f32 {
  let clip = camera.clip;
  return clip.x / (max(0., 1. - z) + z * (clip.x / clip.y));
}
fn pathNormal(p: vec2i) -> vec3f {
  let b = floor(textureLoad(surfaceNormal, p, 0) * 255. + .5);
  return octDecode((b.xy * 256. + b.zw) / 65535. * 2. - 1.);
}
fn octEncode(n: vec3f) -> vec2f {
  let v = n / max(1e-8, abs(n.x) + abs(n.y) + abs(n.z));
  if (v.z >= 0.) { return v.xy; }
  return (1. - abs(v.yx)) * select(vec2f(-1.), vec2f(1.), v.xy >= vec2f(0.));
}
fn rotation(m: mat4x4f) -> mat3x3f {
  return mat3x3f(m[0].xyz, m[1].xyz, m[2].xyz);
}
fn gradientNoise(p: vec2f) -> f32 {
  return fract(52.9829189 * fract(dot(p, vec2f(.06711056, .00583715))));
}
fn stratum(p: vec2f, k: f32) -> vec2f {
  let start = vec2f(gradientNoise(p + k * vec2f(37., 17.)), gradientNoise(p.yx + k * vec2f(59., 83.) + 11.));
  return fract(start + (camera.frame % 1024.) * vec2f(.7548776662, .5698402910));
}
fn basis(n: vec3f) -> mat3x3f {
  let s = select(-1., 1., n.z >= 0.);
  let a = -1. / (s + n.z);
  let b = n.x * n.y * a;
  return mat3x3f(vec3f(1. + s * n.x * n.x * a, s * b, -s * n.x), vec3f(b, s + n.y * n.y * a, -n.y), n);
}
fn cosineLobe(n: vec3f, u: vec2f) -> vec3f {
  let r = sqrt(u.x);
  let t = 6.2831853 * u.y;
  return normalize(basis(n) * vec3f(r * cos(t), r * sin(t), sqrt(max(0., 1. - u.x))));
}
// Visible GGX normals, Heitz 2018.
fn glossLobe(v: vec3f, n: vec3f, rough: f32, u: vec2f) -> vec3f {
  let a = max(.0015, rough * rough);
  let frameN = basis(n);
  let ve = v * frameN;
  let vh = normalize(vec3f(a * ve.xy, max(ve.z, .001)));
  let l = dot(vh.xy, vh.xy);
  var t1 = vec3f(1., 0., 0.);
  if (l > 0.) { t1 = vec3f(-vh.y, vh.x, 0.) * inverseSqrt(l); }
  let t2 = cross(vh, t1);
  let r = sqrt(u.x) * .97;
  let phi = 6.2831853 * u.y;
  let p1 = r * cos(phi);
  let s = .5 * (1. + vh.z);
  let p2 = (1. - s) * sqrt(1. - p1 * p1) + s * (r * sin(phi));
  let h = p1 * t1 + p2 * t2 + sqrt(max(0., 1. - p1 * p1 - p2 * p2)) * vh;
  let normal = normalize(frameN * normalize(vec3f(a * h.xy, max(0., h.z))));
  return reflect(-v, normal);
}

// Apply the inverse film curve just once at peak brightness. The cube
// carries display values and the path carries linear illumination.
fn skyward(d: vec3f, level: f32) -> vec3f {
  let fallback = vec3f(.13, .16, .2) * camera.shown;
  if (camera.skyMips <= 0.) { return fallback; }
  let seen = textureSampleLevel(sky, linearSky, d * vec3f(1., -1., -1.), max(0., level)).rgb;
  if (broken(vec4f(seen, 0.))) { return fallback; }
  let m = max(seen.r, max(seen.g, seen.b));
  let y = pow(clamp(m, 0., .97), 2.2);
  let a = 2.51 - 2.43 * y;
  let b = .03 - .59 * y;
  let c = -.14 * y;
  let peak = (-b + sqrt(max(0., b * b - 4. * a * c))) / (2. * a) + 3.4 * max(0., m - .97);
  return clamp(peak, 0., 12.) * pow(max(vec3f(0.), seen / max(m, 1e-3)), vec3f(2.2));
}
fn skylight(n: vec3f) -> vec3f {
  return skyGain * skyward(normalize(n + vec3f(0., .35, 0.)), camera.skyMips - 1.) * (.42 + .3 * max(0., n.y));
}
fn boundedLight(value: vec3f, limit: f32) -> vec3f {
  let light = max(value, vec3f(0.));
  return light * min(1., limit / max(.001, dot(light, vec3f(.2126, .7152, .0722))));
}

// RGB is the light returning along this path, A is the distance to its end.
fn secondary(o: vec3f, d: vec3f, reach: f32, level: f32, gain: f32, near: bool, traceStatic: bool) -> vec4f {
  let toSite = rotation(camera.toSite);
  let direction = toSite * d;
  let h = castRay(o, direction, reach, traceStatic);
  if (h.solid < 0) {
    var light = skyward(d, level) * gain;
    if (near && traceStatic) {
      light *= mix(.3, 1., openRoof(o + direction * reach, traceStatic));
    }
    return vec4f(light, reach);
  }
  let m = matterAt(h, direction);
  let n = transpose(toSite) * m.normal;
  let facing = max(0., dot(n, camera.sunward));
  var lit = 0.;
  if (facing > 0.) {
    let at = o + direction * h.t + m.normal * (.01 + .0004 * h.t);
    lit = -1.;
    if (traceStatic) { lit = sunFromMap(at, m.normal, true); }
    if (lit < 0.) { lit = select(1., 0., blocked(at, toSite * camera.sunward, 900., traceStatic)); }
  }
  let body = m.albedo * (1. - .8 * m.metal);
  var outgoing = body * (camera.sunLight * facing * lit * .3183 + skylight(n));
  if (m.metal > .2 || m.rough < .3) {
    let f = .04 + .96 * pow(1. - clamp(-dot(d, n), 0., 1.), 5.);
    outgoing += skyward(reflect(d, n), mix(1., camera.skyMips - 1., m.rough)) * mix(vec3f(f), m.albedo, m.metal) * .6;
  }
  return vec4f(outgoing + m.glow * camera.kindled, h.t);
}

fn screenAt(v: vec3f) -> vec2f {
  if (v.z > -camera.clip.x * 1.5) { return vec2f(-1.); }
  return (v.xy / (-v.z) / camera.lens.xy - camera.lens.zw) * .5 + .5;
}
fn outside(uv: vec2f) -> bool { return any(uv < vec2f(0.)) || any(uv >= vec2f(1.)); }

// Short depth walks catch stones, plants and other drawn detail absent
// from the physical tree. The ship and the port have their own ray tests.
fn nearby(point: vec3f, d: vec3f, reach: f32, thick: f32, steps: i32, shift: f32) -> bool {
  let back = transpose(rotation(camera.observer));
  let a = back * (point - camera.observer[3].xyz);
  let b = back * d * reach;
  for (var i = 0; i < steps; i++) {
    let u = (f32(i) + shift) / f32(steps);
    let t = u * u;
    let v = a + b * max(t, .004);
    let uv = screenAt(v);
    if (outside(uv)) { return false; }
    let c = vec2i(uv * camera.full);
    let seen = pathMetres(textureLoad(depthMap, c, 0));
    let gap = -v.z - seen;
    if (gap > .0025 * seen + .015 && gap < thick + .3 * t * reach) {
      let found = i32(textureLoad(surfaceMeta, c, 0).a * 255. + .5);
      if (found > 0 && found < 8) { return true; }
    }
  }
  return false;
}

// Water sees banks, trunks and crowns in the current surface buffers.
// Fade this contribution at the screen edge and the end of the walk.
fn mirrored(point: vec3f, d: vec3f, reach: f32, shift: f32) -> vec4f {
  let back = transpose(rotation(camera.observer));
  let a = back * (point - camera.observer[3].xyz);
  let b = back * d;
  var last = 0.;
  for (var i = 0; i < 26; i++) {
    let u = (f32(i) + shift) / 26.;
    let t = reach * u * u * u + .05;
    let v = a + b * t;
    let uv = screenAt(v);
    if (outside(uv)) { break; }
    let c = vec2i(uv * camera.full);
    let seen = pathMetres(textureLoad(depthMap, c, 0));
    let gap = -v.z - seen;
    let hit = gap > .003 * seen + .02 && gap < .5 + 1.6 * (t - last);
    last = t;
    if (!hit) { continue; }
    let surface = textureLoad(surfaceMeta, c, 0);
    let kind = i32(surface.a * 255. + .5) & 7;
    if (kind == 0 || kind == 5 || textureLoad(emission, c, 0).a > .5) { continue; }
    let n = pathNormal(c);
    let tone = textureLoad(surfaceBase, c, 0).rgb;
    let cosine = max(0., dot(n, camera.sunward));
    let facing = select(cosine, .35 + .35 * cosine, kind == 3);
    let rim = min(uv, 1. - uv);
    let weight = (1. - smoothstep(.5, 1., t / reach)) * smoothstep(0., .08, min(rim.x, rim.y));
    let light = camera.sunLight * facing * surface.g * .3183 + skylight(n) * surface.b;
    return vec4f(tone * tone * light, weight);
  }
  return vec4f(0.);
}

fn restBounce(p: vec2u, point: vec3f, ship: bool, n: vec3f) -> bool {
  if (camera.sparing <= .5 || ((p.x + p.y + (u32(camera.frame) >> 2u)) & 1u) != 0u) { return false; }
  let c = before(point, ship);
  if (c.w <= 0.) { return false; }
  let size = vec2i(textureDimensions(guidePast));
  let past = clamp(c.xy / c.w * .5 + .5, vec2f(0.), vec2f(1.));
  let t = vec2i(floor(past * (.5 * camera.full) + camera.pathGrid.zw));
  if (any(t <= vec2i(0)) || any(t >= size - 1)) { return false; }
  let old = textureLoad(guidePast, t, 0);
  return old.z != 0. && (old.z < 0.) == ship && abs(abs(old.z) - c.w) < .015 * c.w + .03 &&
    dot(octDecode(old.xy), n) > .93 && textureLoad(bouncePast, t, 0).a > 15.;
}

fn sunlight(pixel: vec2f, point: vec3f, n: vec3f, origin: vec3f, depth: f32,
    leaves: bool, local: bool, traceStatic: bool) -> f32 {
  if (!leaves && dot(n, camera.sunward) <= 0.) { return 0.; }
  let toSite = rotation(camera.toSite);
  var sun = -1.;
  if (depth >= 85. && traceStatic) {
    sun = sunFromMap(origin, select(toSite * n, camera.sunToward, leaves), false);
    if (sun == 0.) { return 0.; }
  }
  let u = stratum(pixel, 1.);
  let r = sqrt(u.x) * camera.sunSpread;
  let t = 6.2831853 * u.y;
  let l = normalize(basis(camera.sunward) * vec3f(r * cos(t), r * sin(t), 1.));
  if (local && !leaves && nearby(point, l, clamp(.12 * depth, 1.5, 60.), clamp(.05 * depth, .4, 8.),
      14, stratum(pixel, 5.).x)) { return 0.; }
  if (sun < 0.) { return select(1., 0., blocked(origin, toSite * l, 6000., traceStatic)); }
  return select(1., 0., blockedByMovers(origin, toSite * l, 1500.));
}

fn tracePixel(p: vec2u) {
  let q = min(vec2i(p) * 2 + vec2i(camera.pathGrid.xy), vec2i(camera.full) - 1);
  let z = textureLoad(depthMap, q, 0);
  let surface = textureLoad(surfaceMeta, q, 0);
  let code = i32(surface.a * 255. + .5);
  let kind = code & 7;
  if (z >= 1. || kind == 0) {
    storePath(p, vec4f(0.), vec4f(0.), vec4f(0.));
    return;
  }
  let mark = textureLoad(emission, q, 0).a;
  if (mark > .5) {
    storePath(p, vec4f(0.), vec4f(0.), vec4f(0.));
    return;
  }

  let traceStatic = camera.roots.x >= 0. && commissioned(vec2f(q));
  let ship = code / 8 == 1;
  let local = camera.grounded > .5 && !ship;
  let depth = select(pathMetres(z), -16. * mark, mark < 0.);
  let pixel = vec2f(p) + .5;
  let point = worldAt((vec2f(q) + .5) / camera.full, depth);
  let v = normalize(camera.observer[3].xyz - point);
  let n = pathNormal(q);
  let rough = max(.03, textureLoad(surfaceBase, q, 0).a);
  let lift = .006 + .0009 * depth;
  let lifted = point + n * lift;
  let origin = rayOrigin(point, lifted + v * lift * .5, code, traceStatic);
  let sun = sunlight(pixel, lifted, n, origin, depth, kind == 3, local, traceStatic);

  let rest = restBounce(p, point, ship, n);
  var bounce = restingPath;
  if (!rest) {
    let d = cosineLobe(n, stratum(pixel, 2.));
    let path = secondary(origin, d, 40., camera.skyMips * .62, skyGain, true, traceStatic);
    var light = path.rgb;
    if (local && nearby(lifted, d, clamp(.09 * depth, 1.5, 14.), clamp(.05 * depth, .4, 7.),
        8, stratum(pixel, 6.).x)) { light *= .12; }
    if (kind == 5 || kind == 6) {
      light = mix(light, skyward(n, camera.skyMips - 1.) * skyGain, select(.35, .5, kind == 6));
    }
    bounce = vec4f(boundedLight(light, 6.), path.a);
  }
  var mirror = select(vec4f(bounce.rgb, 60.), restingPath, rest);
  if (rough < .45 || kind == 2 || kind == 5) {
    var d = glossLobe(v, n, rough, stratum(pixel, 3.));
    if (dot(d, n) <= 0.) { d = reflect(-v, n); }
    let reach = select(160., 1600., rough < .2 || kind == 5);
    let path = secondary(origin, d, reach, rough * camera.skyMips * .8, 1.25, false, traceStatic);
    var light = path.rgb;
    if (kind == 5 && camera.grounded > .5) {
      let water = mirrored(lifted, d, min(140., 20. + 4. * depth), stratum(pixel, 7.).x);
      light = mix(light * smoothstep(.2, .8, surface.b), water.rgb, water.a);
    }
    mirror = vec4f(boundedLight(light, 14.), min(path.a, 3000.));
  }

  if (broken(bounce)) { bounce = restingPath; }
  if (broken(mirror)) { mirror = restingPath; }
  storePath(p, bounce, mirror, vec4f(octEncode(n), select(1., -1., ship) * min(depth, 65000.), sun));
}
`
