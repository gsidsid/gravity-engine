// Interpolate into a camera uniform at a 16-byte boundary. rays.ts owns
// the matching host layout. Texture bindings belong to the calling pass.
export const rayFields = /* wgsl */ `
  toSite: mat4x4f,
  roots: vec4f,
  terminalLow: vec3f, streetRise: f32,
  terminalHigh: vec3f, chartBend: f32,
  plan: vec4f,
  sunAcross: vec3f, portShare: f32,
  sunUp: vec3f, sunMapped: f32,
  sunToward: vec3f, rayPad: f32,
  sunBox: vec4f,
`

// The survey and the view use the same unfilterable floating-point web.
export const rayWalk = /* wgsl */ `
const rayFar = 1e6;
fn rayCell(i: i32) -> vec4f {
  return textureLoad(web, vec2i(i & 2047, i >> 11u), 0);
}
fn raySlab(low: vec3f, high: vec3f, o: vec3f, inv: vec3f, end: f32) -> f32 {
  let a = (low - o) * inv;
  let b = (high - o) * inv;
  let lo = min(a, b);
  let hi = max(a, b);
  let enter = max(max(lo.x, lo.y), max(lo.z, 0.));
  let exitT = min(min(hi.x, hi.y), min(hi.z, end));
  return select(rayFar, enter, enter <= exitT * 1.0000004);
}
fn inverseDirection(d: vec3f) -> vec3f {
  return select(vec3f(1), vec3f(-1), d < vec3f(0)) / max(abs(d), vec3f(1e-9));
}

struct Hit { t: f32, tri: i32, solid: i32, bary: vec2f }
fn emptyHit(reach: f32) -> Hit { return Hit(reach, -1, -1, vec2f(0)); }

// Signed links and leaves match bvh.ts. A marker on the shared stack
// restores site space at the end of each solid. Fitted maps start inside
// a single solid, bypassing placement transforms entirely.
fn walk(root: i32, o: vec3f, d: vec3f, closest: Hit, layer: f32, cut: bool, object: bool) -> Hit {
  var stack: array<i32, 40>;
  var top = 0;
  var at = root;
  var ro = o;
  var rd = d;
  var inv = inverseDirection(d);
  var solid = select(-1, 0, object);
  var hit = closest;
  for (var guard = 0; guard < 420; guard++) {
    if (at >= 0) {
      let a = rayCell(at);
      let b = rayCell(at + 1);
      let c = rayCell(at + 2);
      let e = rayCell(at + 3);
      let ta = raySlab(a.xyz, b.xyz, ro, inv, hit.t);
      let tb = raySlab(c.xyz, e.xyz, ro, inv, hit.t);
      let ra = i32(a.w) + 65536 * i32(c.w);
      let rb = i32(b.w) + 65536 * i32(e.w);
      if (ta < rayFar || tb < rayFar) {
        if (ta < rayFar && tb < rayFar && top < 39) {
          stack[top] = select(rb, ra, tb < ta);
          top++;
        }
        at = select(ra, rb, tb < ta);
        continue;
      }
    } else {
      let leaf = -at - 1;
      let first = leaf >> 3u;
      let count = leaf & 7;
      if (solid < 0 && count > 0) {
        let r0 = rayCell(first);
        let r1 = rayCell(first + 1);
        let r2 = rayCell(first + 2);
        if (top < 39) {
          stack[top] = 1000000000;
          top++;
        }
        solid = first;
        ro = vec3f(dot(r0.xyz, o) + r0.w, dot(r1.xyz, o) + r1.w, dot(r2.xyz, o) + r2.w);
        rd = vec3f(dot(r0.xyz, d), dot(r1.xyz, d), dot(r2.xyz, d));
        inv = inverseDirection(rd);
        let info = rayCell(first + 3);
        // -1 is an empty leaf. It still pops the marker on the stack.
        at = select(i32(info.x), -1, layer * info.z < 0.);
        continue;
      }
      for (var i = 0; i < count; i++) {
        let id = first + 3 * i;
        let e1 = rayCell(id + 1).xyz;
        let e2 = rayCell(id + 2).xyz;
        let p = cross(rd, e2);
        let det = dot(e1, p);
        if (abs(det) < 1e-12) { continue; }
        let k = 1. / det;
        let delta = ro - rayCell(id).xyz;
        let u = dot(delta, p) * k;
        if (u < 0. || u > 1.) { continue; }
        let q = cross(delta, e1);
        let v = dot(rd, q) * k;
        if (v < 0. || u + v > 1.) { continue; }
        let t = dot(e2, q) * k;
        if (t > 0. && t < hit.t) {
          hit = Hit(t, id, solid, vec2f(u, v));
          if (cut) { return hit; }
        }
      }
    }
    if (top == 0) { break; }
    top--;
    at = stack[top];
    if (at == 1000000000) {
      if (top == 0) { break; }
      solid = -1;
      ro = o;
      rd = d;
      inv = inverseDirection(d);
      top--;
      at = stack[top];
    }
  }
  return hit;
}
`

export const viewRays = /* wgsl */ `${rayWalk}
fn commissioned(pixel: vec2f) -> bool {
  return camera.portShare >= 1. ||
    fract(52.982 * fract(dot(floor(pixel), vec2f(.06711056, .00583715)))) < camera.portShare;
}
fn rayOrigin(p: vec3f, lifted: vec3f, code: i32, traceStatic: bool) -> vec3f {
  var o = (camera.toSite * vec4f(lifted, 1.)).xyz;
  if (traceStatic && code < 8) { o.y += dot(p.xz, p.xz) * camera.chartBend; }
  return o;
}

// The fixed dock can sink while the town stays on the physical survey.
// Only visit both origins when a ray can reach the dropped dock. Shadow
// rays test the moving bodies first and return at the first obstruction.
fn sceneRay(o: vec3f, d: vec3f, reach: f32, traceStatic: bool, cut: bool) -> Hit {
  var hit = emptyHit(reach);
  let roots = camera.roots;
  if (roots.w < .5) { return hit; }
  let split = traceStatic && camera.streetRise != 0. &&
    raySlab(camera.terminalLow, camera.terminalHigh, o, inverseDirection(d), reach) < rayFar;
  let start = select(2, select(1, 0, split), traceStatic);
  let stop = select(1, 2, roots.z > .5);
  for (var phase = start; phase <= stop; phase++) {
    let current = select(phase, stop + start - phase, cut);
    let layer = select(select(-1., 1., current == 1), 0., camera.streetRise == 0. || current == 2);
    var origin = o;
    if (layer > 0.) { origin.y -= camera.streetRise; }
    hit = walk(i32(select(roots.x, roots.y, current == 2)), origin, d, hit, layer, cut, false);
    if (cut && hit.solid >= 0) { break; }
  }
  return hit;
}
fn castRay(o: vec3f, d: vec3f, reach: f32, traceStatic: bool) -> Hit {
  return sceneRay(o, d, reach, traceStatic, false);
}
fn blocked(o: vec3f, d: vec3f, reach: f32, traceStatic: bool) -> bool {
  return sceneRay(o, d, reach, traceStatic, true).solid >= 0;
}
fn blockedByMovers(o: vec3f, d: vec3f, reach: f32) -> bool {
  let roots = camera.roots;
  return roots.w > .5 && roots.z > .5 &&
    walk(i32(roots.y), o, d, emptyHit(reach), 0., true, false).solid >= 0;
}

struct Matter { albedo: vec3f, normal: vec3f, glow: vec3f, rough: f32, metal: f32 }
fn matterAt(hit: Hit, d: vec3f) -> Matter {
  let a = rayCell(hit.tri);
  let b = rayCell(hit.tri + 1);
  let c = rayCell(hit.tri + 2);
  let face = cross(b.xyz, c.xyz);
  // Rows of the inverse affine transform form the normal's inverse transpose.
  var n = normalize(face.x * rayCell(hit.solid).xyz + face.y * rayCell(hit.solid + 1).xyz +
    face.z * rayCell(hit.solid + 2).xyz);
  if (dot(n, d) > 0.) { n = -n; }
  let rgb = u32(a.w);
  let col = vec3f(vec3u(rgb >> 16u, (rgb >> 8u) & 255u, rgb & 255u)) / 255.;
  let albedo = col * col;
  return Matter(albedo, n, albedo * c.w, fract(b.w) * 1.0001, floor(b.w) * .5);
}

fn roofSpread(f: f32) -> vec3f {
  let a = f - .5;
  return vec3f(.5 * (.5 - a) * (.5 - a), .75 - a * a, .5 * (.5 + a) * (.5 + a));
}
fn openRoof(site: vec3f, traceStatic: bool) -> f32 {
  if (!traceStatic) { return 1.; }
  let size = vec2f(textureDimensions(roof));
  let q = (site.xz - camera.plan.xy) / camera.plan.zw * size;
  let i = floor(q);
  if (any(i < vec2f(1)) || any(i >= size - 2.)) { return 1.; }
  let a = roofSpread(q.x - i.x);
  let b = roofSpread(q.y - i.y);
  var sum = 0.;
  for (var y = 0; y < 3; y++) {
    for (var x = 0; x < 3; x++) {
      let h = textureLoad(roof, vec2i(i) + vec2i(x - 1, y - 1), 0).r;
      sum += a[x] * b[y] * (1. - smoothstep(.25, .9, h - site.y));
    }
  }
  return sum;
}

// -1 requests an exact ray. Secondary hits can use a single sample, while
// the primary path requires agreement across all nine neighbours.
fn sunFromMap(p: vec3f, normal: vec3f, guess: bool) -> f32 {
  if (camera.sunMapped < .5) { return -1.; }
  var n = normal;
  if (abs(n.y) > .92) { n = vec3f(0., sign(n.y), 0.); }
  let facing = dot(n, camera.sunToward);
  if (facing < .06) { return select(-1., 0., guess); }
  let size = vec2f(textureDimensions(sunMap));
  let texel = camera.sunBox.zw / size;
  let at = (vec2f(dot(p, camera.sunAcross), dot(p, camera.sunUp)) - camera.sunBox.xy) / texel;
  if (any(at < vec2f(2)) || any(at > size - 2.)) { return select(-1., 1., guess); }
  let s = dot(p, camera.sunToward) + dot(p, camera.sunUp) * camera.sunUp.y / camera.sunToward.y;
  let gradient = -vec2f(dot(n, camera.sunAcross), dot(n, camera.sunUp)) / facing
    + vec2f(0., camera.sunUp.y / camera.sunToward.y);
  let slope = clamp(gradient, vec2f(-12), vec2f(12)) * texel;
  let slack = .14 + .5 * (abs(slope.x) + abs(slope.y));
  let c = vec2i(at);
  if (guess) {
    let h = textureLoad(sunMap, c, 0).r;
    return select(0., 1., h <= s + slack + .5);
  }
  var lit = true;
  var dark = true;
  for (var y = -1; y <= 1; y++) {
    for (var x = -1; x <= 1; x++) {
      let t = c + vec2i(x, y);
      let here = s + dot(slope, vec2f(t) + .5 - at);
      let h = textureLoad(sunMap, t, 0).r;
      lit = lit && h <= here + slack;
      dark = dark && h > here + slack + .3;
      if (!lit && !dark) { return -1.; }
    }
  }
  return select(0., 1., lit);
}
`
