// One aligned parameter record per side. The first eight bytes also match
// the skin fragment's std140 block. Texels are addressed from the top left.
const params = /* wgsl */ `
struct Params {
  side: i32,
  cell: f32,
  origin: vec2i,
  stepM: vec2f,
  firstRow: i32,
}
@group(0) @binding(0) var<uniform> params: Params;
`

// The worker's 16-byte vertices are shared with the scene. The fourth
// 16-bit and 8-bit lanes hold an unsigned row and chart, respectively.
export const placeSide = params + /* wgsl */ `
@group(0) @binding(1) var stones: texture_2d<f32>;
struct Face {
  @builtin(position) @invariant clip: vec4f,
  @location(0) local: vec3f,
  @location(1) normal: vec3f,
  @location(2) @interpolate(flat) turn: vec4f,
  @location(3) @interpolate(flat) name: vec4f,
  @location(4) @interpolate(flat) box: vec4f,
  @location(5) @interpolate(flat) radius: f32,
  @location(6) @interpolate(flat) height: f32,
}
@vertex fn place(@location(0) vertex: vec4u, @location(1) facing: vec4u) -> Face {
  let row = params.firstRow + i32(vertex.w);
  let centre = textureLoad(stones, vec2i(0, row), 0);
  let ground = textureLoad(stones, vec2i(3, row), 0);
  var f: Face;
  f.turn = textureLoad(stones, vec2i(1, row), 0);
  f.name = textureLoad(stones, vec2i(2, row), 0);
  f.box = textureLoad(stones, vec2i(5, row), 0);
  f.radius = centre.w;
  f.height = centre.y - ground.z;
  let point = vec3i(vertex.xyz << vec3u(16u)) >> vec3u(16u);
  let direction = vec3i(facing.xyz << vec3u(24u)) >> vec3u(24u);
  f.local = max(vec3f(point) / 32767., vec3f(-1.));
  f.normal = max(vec3f(direction) / 127., vec3f(-1.));
  let axis = params.side >> 1u;
  let scale = (params.cell - 2.) / params.cell;
  let uv = vec2f(f.local[(axis + 1) % 3], -f.local[(axis + 2) % 3]) * scale;
  let outward = select(-f.local[axis], f.local[axis], (params.side & 1) == 0);
  f.clip = select(vec4f(2., 2., 2., 1.), vec4f(uv, 0.5 - 0.45 * outward, 1.),
                  i32(facing.w) == params.side);
  return f;
}
`

// Expand the rim by the nearest covered texel and differentiate in metres.
// Operate only on the completed patch. Keep all other atlas texels untouched.
export const finishSide = params + /* wgsl */ `
@group(0) @binding(1) var tone: texture_2d<f32>;
@group(0) @binding(2) var form: texture_2d<f32>;
@group(0) @binding(3) var filled: texture_storage_2d<rgba8unorm, write>;
@group(0) @binding(4) var atlas: texture_storage_2d<rgba8unorm, write>;
fn limit(p: vec2i) -> vec2i {
  return clamp(p, vec2i(0), vec2i(i32(params.cell) - 1));
}
fn sampleForm(p: vec2i) -> vec4f { return textureLoad(form, limit(p), 0); }
fn height(f: vec4f) -> f32 {
  return dot(floor(f.rg * 255. + 0.5), vec2f(256., 1.)) / 65535. * 0.128 - 0.064;
}
fn slope(p: vec2i, d: vec2i, mid: f32, metres: f32) -> f32 {
  let a = sampleForm(p - d);
  let b = sampleForm(p + d);
  let left = select(mid, height(a), a.a > 0.5);
  let right = select(mid, height(b), b.a > 0.5);
  return (right - left) / (metres * select(1., 2., a.a > 0.5 && b.a > 0.5));
}
@compute @workgroup_size(8, 8)
fn finish(@builtin(global_invocation_id) at: vec3u) {
  if (any(at.xy >= vec2u(u32(params.cell)))) { return; }
  let pixel = vec2i(at.xy);
  var p = pixel;
  if (sampleForm(p).a < 0.5) {
    var best = p;
    var least = 99;
    for (var j = -2; j <= 2; j++) {
      for (var i = -2; i <= 2; i++) {
        let d = i * i + j * j;
        if (d < least && sampleForm(p + vec2i(i, j)).a > 0.5) {
          least = d;
          best = p + vec2i(i, j);
        }
      }
    }
    p = limit(best);
  }
  let f = sampleForm(p);
  let h = height(f);
  let g = vec2f(slope(p, vec2i(1, 0), h, params.stepM.x),
                slope(p, vec2i(0, 1), h, params.stepM.y));
  let xy = 0.5 + 0.5 * sign(g) * sqrt(min(abs(g) * 0.5, vec2f(1.)));
  textureStore(filled, pixel, textureLoad(tone, p, 0));
  textureStore(atlas, pixel + params.origin, vec4f(xy, clamp(0.5 + h / 0.064, 0., 1.), f.b));
}
`
