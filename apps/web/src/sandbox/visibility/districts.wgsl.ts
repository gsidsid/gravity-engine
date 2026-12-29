// Each address owns a row in the survey. Classify all placements against
// this camera's opaque depth. Stable compaction preserves the order of
// coplanar walls, including pixels which quantize to equal device depth.
export const districtVisibility = /* wgsl */ `
struct View {
  clip: mat4x4f,
  world: mat4x4f,
  bend: f32,
  count: u32,
  indices: u32,
}
struct Box { center: vec3f, halfSize: vec3f }
struct Block { bits: u32, start: u32 }
@group(0) @binding(0) var<uniform> view: View;
@group(0) @binding(1) var<storage, read> houses: array<mat4x4f>;
@group(0) @binding(2) var<storage, read> forms: array<f32>;
@group(0) @binding(3) var<storage, read> bounds: array<Box>;
@group(0) @binding(4) var depth: texture_depth_2d;
@group(0) @binding(5) var<storage, read_write> blocks: array<Block>;
@group(0) @binding(6) var<storage, read_write> args: array<u32>;
@group(0) @binding(7) var<storage, read_write> placements: array<mat4x4f>;
@group(0) @binding(8) var<storage, read_write> drawings: array<f32>;

fn visible(i: u32) -> bool {
  let box = bounds[u32(forms[i] + .5)];
  let model = view.world * houses[i];
  var c = (model * vec4f(box.center,1)).xyz;
  let h = box.halfSize;
  var r = abs(model[0].xyz)*h.x + abs(model[1].xyz)*h.y + abs(model[2].xyz)*h.z + .25;
  // The surface shader bends individual vertices after applying world.
  r.y += dot(2.*abs(c.xz)+r.xz,r.xz) * abs(view.bend);
  c.y -= dot(c.xz,c.xz) * view.bend;
  let p = view.clip * vec4f(c,1.);
  let w = vec3f(view.clip[0].w,view.clip[1].w,view.clip[2].w);
  let nearW = p.w - dot(abs(w),r);
  if (nearW <= 1.) { return true; }

  // Bound (p.xyz + d.xyz)/(p.w + d.w) - p.xyz/p.w over the entire
  // box. The correlated z and w terms avoid a very loose depth interval.
  let ndc = p.xyz / p.w;
  let span = (abs(view.clip[0].xyz - ndc*w.x) * r.x +
              abs(view.clip[1].xyz - ndc*w.y) * r.y +
              abs(view.clip[2].xyz - ndc*w.z) * r.z) / nearW;
  let dims = vec2i(textureDimensions(depth));
  // Babylon inverts clip Y for render textures. NDC (-1,-1) is texel
  // (0,0) for this attachment. Include a guard around every sample.
  let center = (ndc.xy + 1.) * (.5 * vec2f(dims)) - .5;
  let radius = span.xy * (.5 * vec2f(dims)) + .125;
  let lo = max(vec2i(ceil(center-radius)),vec2i(0));
  let hi = min(vec2i(floor(center+radius)),dims-1);
  if (any(hi < lo)) { return false; }
  let size = hi-lo+1;
  let nearest = ndc.z - span.z - .000002;
  if (nearest <= 0. || size.x * size.y > 96) { return true; }
  for (var y = lo.y; y <= hi.y; y++) {
    for (var x = lo.x; x <= hi.x; x++) {
      if (textureLoad(depth, vec2i(x,y), 0) >= nearest) { return true; }
    }
  }
  return false;
}

var<workgroup> mask: atomic<u32>;
@compute @workgroup_size(32)
fn classify(@builtin(global_invocation_id) id: vec3u, @builtin(local_invocation_index) lane: u32) {
  if (id.x < view.count && visible(id.x)) { atomicOr(&mask, 1u << lane); }
  workgroupBarrier();
  if (lane == 0u) { blocks[id.x >> 5u].bits = atomicLoad(&mask); }
}

var<workgroup> totals: array<u32, 128>;
@compute @workgroup_size(128)
fn scan(@builtin(local_invocation_index) lane: u32) {
  let count = (view.count + 31u) >> 5u;
  let width = (count + 127u) >> 7u;
  let begin = lane * width;
  let end = min(begin + width, count);
  var sum = 0u;
  for (var i = begin; i < end; i++) { sum += countOneBits(blocks[i].bits); }
  totals[lane] = sum;
  workgroupBarrier();
  var first = 0u;
  for (var i = 0u; i < lane; i++) { first += totals[i]; }
  for (var i = begin; i < end; i++) {
    blocks[i].start = first;
    first += countOneBits(blocks[i].bits);
  }
  if (lane == 127u) {
    args[0] = view.indices;
    args[1] = first;
    args[2] = 0u;
    args[3] = 0u;
    args[4] = 0u;
  }
}

@compute @workgroup_size(32)
fn scatter(@builtin(global_invocation_id) id: vec3u, @builtin(local_invocation_index) lane: u32) {
  let block = blocks[id.x >> 5u];
  let bit = 1u << lane;
  if ((block.bits & bit) == 0u) { return; }
  let at = block.start + countOneBits(block.bits & (bit-1u));
  placements[at] = houses[id.x];
  drawings[at] = forms[id.x];
}
`
