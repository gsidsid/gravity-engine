import { stoneSkin } from './skin.wgsl.ts'

// One aligned parameter record per side for all three stages.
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

const faceInputs = /* wgsl */ `
  @location(0) local: vec3f,
  @location(1) normal: vec3f,
  @location(2) @interpolate(flat) turn: vec4f,
  @location(3) @interpolate(flat) name: vec4f,
  @location(4) @interpolate(flat) box: vec4f,
  @location(5) @interpolate(flat) radius: f32,
  @location(6) @interpolate(flat) height: f32,
`

// The worker's 16-byte vertices are shared with the scene. The fourth
// 16-bit and 8-bit lanes hold an unsigned row and chart, respectively.
export const placeSide = params + /* wgsl */ `
@group(0) @binding(1) var stones: texture_2d<f32>;
struct Face {
  @builtin(position) @invariant clip: vec4f,
${faceInputs}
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

// Bake a dry stone face. The scene adds fresh snow, dust and wetness later.
export const shadeSide = params + stoneSkin + /* wgsl */ `
struct Side { ${faceInputs} }
struct Surface {
  @location(0) tone: vec4f,
  @location(1) form: vec4f,
}
fn spin(q: vec4f, v: vec3f) -> vec3f {
  return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v);
}
@fragment fn shade(side: Side) -> Surface {
  let name = u32(side.name.x) | (u32(side.name.y) << 16u);
  let normal = normalize(side.normal);
  let world = spin(side.turn, normal);
  let p = side.local * side.box.xyz;
  let a = params.side >> 1u;
  let fine = 2. * max(side.box[(a + 1) % 3], side.box[(a + 2) % 3]) / (params.cell - 2.);
  let origin = piece(name);
  let up = side.height + spin(side.turn, p).y;
  let open = (.35 + .65 * rise(world.y, -.7, .6)) * (.4 + .6 * rise(up, 0., .25));
  let dust = .002 * (1. - rise(up, 0., .4));
  let coarse = clamp(.16 * side.radius, .01, 1.1);
  let at = Place(origin, p, p.y + f32(origin.y), world, open, 25., .2, bare(name, normal), 0., dust, coarse, fine);
  let f = form(at);
  let h = u32(saturate((f.h + .064) / .128) * 65535.);
  return Surface(paint(at, f), vec4f(f32(h >> 8u) / 255., f32(h & 255u) / 255., f.pit, 1.));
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

// Read a published face from the shared stone atlas. Average along the
// longer footprint axis and soften unresolved gradients on grazing faces.
export const rockPatch = /* wgsl */ `
struct Patch { tint: vec4f, normal: vec3f, height: f32, pit: f32 }

fn rockPatch(side: u32, address: vec4f, n: vec3f, pixel: vec2f, footprint: vec2f) -> Patch {
  let a = side >> 1u;
  let b = (a + 1u) % 3u;
  let c = (a + 2u) % 3u;
  let s = address.z;
  let cell = address.xy + vec2f(f32(a),f32(side & 1u))*s + 1.;
  let size = vec2f(textureDimensions(rock_tone));
  let texels = length(footprint);
  let taps = select(1,4,texels > 1.4);
  var tint = vec4f(0.);
  var form = vec4f(0.);
  var g = vec2f(0.);
  for (var i = 0; i < taps; i++) {
    let p = pixel + footprint*((f32(i) + .5)/f32(taps) - .5);
    let uv = (cell + clamp(p,vec2f(0.),vec2f(s - 2.)))/size;
    let q = textureSampleLevel(rock_form,rock_formSampler,uv,0.);
    let slope = q.xy*2. - 1.;
    tint += textureSampleLevel(rock_tone,rock_toneSampler,uv,0.);
    form += q;
    g += 2.*slope*abs(slope);
  }
  form /= f32(taps);
  g *= min(1.,5./max(texels,1e-3))/f32(taps);
  var d = vec3f(0.);
  d[b] = g.x;
  d[c] = g.y;
  d -= n*dot(n,d);
  return Patch(tint/f32(taps),normalize(n - d),(form.b - .5)*.064,form.a);
}
`
