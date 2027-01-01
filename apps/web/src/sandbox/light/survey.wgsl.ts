import { rayWalk } from './rays.wgsl.ts'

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
${rayWalk}
fn firstHit(root: i32, o: vec3f, d: vec3f, reach: f32, object: bool) -> f32 {
  return walk(root, o, d, emptyHit(reach), 0., false, object).t;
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
