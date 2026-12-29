// One parallel ray per output texel. The static site, deck and streets
// occupy the same physical datum here. A fitted object supplies one or
// two solid roots directly, already in its own coordinate system.
export const surveyShader = /* wgsl */ `
struct Survey {
  stripe: vec4f,      // texture origin and extent
  path: vec4f,        // projection, roots and metres per texel
  box: vec4f,         // projection box or metres and texels at piece origin
  across: vec4f,      // w = reciprocal map width
  up: vec4f,          // w = reciprocal map height
  toward: vec4f,
}
@group(0) @binding(0) var web: texture_2d<f32>;
@group(0) @binding(1) var<uniform> s: Survey;
@group(0) @binding(2) var<storage, read_write> result: array<u32>;
const far = 1e6;
fn cell(i: i32) -> vec4f {
  return textureLoad(web, vec2i(i & 2047, i >> 11u), 0);
}
fn slab(low: vec3f, high: vec3f, o: vec3f, inv: vec3f, end: f32) -> f32 {
  let a = (low - o) * inv;
  let b = (high - o) * inv;
  let lo = min(a, b);
  let hi = max(a, b);
  let enter = max(max(lo.x, lo.y), max(lo.z, 0.));
  let exitT = min(min(hi.x, hi.y), min(hi.z, end));
  return select(far, enter, enter <= exitT * 1.0000004);
}
fn reciprocal(d: vec3f) -> vec3f {
  return select(vec3f(1), vec3f(-1), d < vec3f(0)) / max(abs(d), vec3f(1e-9));
}

// The stack and signed references match the production two-level tree
// (bvh.ts). Crossing a placement pushes a marker to restore the site ray.
// No material fetch, moving placements or secondary lighting queries.
fn firstHit(root: i32, o: vec3f, d: vec3f, reach: f32, object: bool) -> f32 {
  var stack: array<i32, 40>;
  var top = 0;
  var at = root;
  var ro = o;
  var rd = d;
  var inv = reciprocal(d);
  var solid = object;
  var hit = reach;
  for (var guard = 0; guard < 420; guard++) {
    if (at >= 0) {
      let a = cell(at);
      let b = cell(at + 1);
      let c = cell(at + 2);
      let e = cell(at + 3);
      let ta = slab(a.xyz, b.xyz, ro, inv, hit);
      let tb = slab(c.xyz, e.xyz, ro, inv, hit);
      let ra = i32(a.w) + 65536 * i32(c.w);
      let rb = i32(b.w) + 65536 * i32(e.w);
      if (ta < far || tb < far) {
        if (ta < far && tb < far && top < 39) {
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
      if (!solid && count > 0) {
        let r0 = cell(first);
        let r1 = cell(first + 1);
        let r2 = cell(first + 2);
        if (top < 39) {
          stack[top] = 1000000000;
          top++;
        }
        solid = true;
        ro = vec3f(dot(r0.xyz, o) + r0.w, dot(r1.xyz, o) + r1.w, dot(r2.xyz, o) + r2.w);
        rd = vec3f(dot(r0.xyz, d), dot(r1.xyz, d), dot(r2.xyz, d));
        inv = reciprocal(rd);
        at = i32(cell(first + 3).x);
        continue;
      }
      for (var i = 0; i < count; i++) {
        let id = first + 3 * i;
        let e1 = cell(id + 1).xyz;
        let e2 = cell(id + 2).xyz;
        let p = cross(rd, e2);
        let det = dot(e1, p);
        if (abs(det) < 1e-12) { continue; }
        let k = 1. / det;
        let delta = ro - cell(id).xyz;
        let u = dot(delta, p) * k;
        if (u < 0. || u > 1.) { continue; }
        let q = cross(delta, e1);
        let v = dot(rd, q) * k;
        if (v < 0. || u + v > 1.) { continue; }
        let t = dot(e2, q) * k;
        if (t > 0. && t < hit) { hit = t; }
      }
    }
    if (top == 0) { break; }
    top--;
    at = stack[top];
    if (at == 1000000000) {
      if (top == 0) { break; }
      solid = false;
      ro = o;
      rd = d;
      inv = reciprocal(d);
      top--;
      at = stack[top];
    }
  }
  return hit;
}

fn heightAt(p: vec2f) -> f32 {
  let root = i32(s.path.y);
  if (s.path.x < 2.) {
    let a = s.box.xy + p * vec2f(s.across.w, s.up.w) * s.box.zw;
    if (s.path.x == 0.) {
      let t = firstHit(root, vec3f(a.x, 900., a.y), vec3f(.0003, -1., .0002), 1000., false);
      return select(-50., 900. - t, t < 1000.);
    }
    let start = -a.y * s.up.y / s.toward.y + 2600.;
    let o = s.across.xyz * a.x + s.up.xyz * a.y + s.toward.xyz * start;
    let t = firstHit(root, o, -s.toward.xyz, 2700., false);
    return select(-4000., 2600. - t, t < 2700.);
  }
  let a = s.box.xy + (p - s.box.zw) * s.path.w;
  let d = vec3f(.0002, -1., .0003);
  if (s.path.x == 2.) {
    let t = firstHit(root, vec3f(a.x, 900., a.y), d, 1000., false);
    return select(-200., 900. - t, t < 1000.);
  }
  let o = vec3f(a.x, 200., a.y);
  var t = 400.;
  if (root > 0) { t = firstHit(root, o, d, t, true); }
  if (s.path.z > 0.) { t = firstHit(i32(s.path.z), o, d, t, true); }
  return 200. - t;
}

// Storage writes to R16F textures are optional. Pack pairs directly into
// copyable rows so both map formats work on the baseline WebGPU device.
var<workgroup> samples: array<f32, 64>;
@compute @workgroup_size(8, 8)
fn heights(@builtin(global_invocation_id) id: vec3u, @builtin(local_invocation_index) lane: u32) {
  let inside = id.y < u32(s.stripe.w);
  let i = id.y * u32(s.stripe.z) + id.x;
  var h = 0.;
  if (inside) { h = heightAt(s.stripe.xy + vec2f(id.xy) + .5); }
  samples[lane] = h;
  workgroupBarrier();
  if (!inside) { return; }
  if (s.path.x >= 2.) {
    result[i] = bitcast<u32>(h);
  } else if ((lane & 1u) == 0u) {
    result[i / 2u] = pack2x16float(vec2f(h, samples[lane + 1u]));
  }
}
`
