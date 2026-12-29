import type { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { FieldKernel } from '../../gpu/fields.ts'
import type { Region } from '../simulation/survey'
import { clamp } from '../simulation/frames'

export const horizonSize = 512
const span = 12288
export const middleOf = (axis: ArrayLike<number>) => axis[axis.length >> 1] ?? 0

// Do the small 1D searches in survey precision. Each texel refers to
// exactly the two triangles the ground uses, even far from the origin.
export function horizonInputs({ east, south, vertices, sea }: Region, sun: Vector3) {
  const n = horizonSize, spacing = span / n
  const rays = []
  for (let i = 1; i < 100; i *= 1.63)
    rays.push(Math.round(i * sun.x), Math.round(i * sun.z), i * sun.y * spacing, 0)

  const start = 4 + rays.length
  const table = new Float32Array(start + n * 4)
  table.set([east.length, sea, rays.length / 4, 0])
  table.set(rays, 4)
  function address(axis: Float64Array, column: number) {
    const middle = middleOf(axis)
    for (let i = 0, j = 0; i < n; i++) {
      const x = middle + (i + .5 - n / 2) * spacing
      while (j < axis.length - 2 && axis[j + 1] < x) j++
      const at = start + i * 4 + column
      table[at] = j
      table[at + 2] = clamp((x - axis[j]) / (axis[j + 1] - axis[j]))
    }
  }
  if (east.length > 1) {
    address(east, 0)
    address(south, 1)
  }
  return [table, vertices as Float32Array<ArrayBuffer>]
}

export const horizonKernel: FieldKernel = {
  label: 'Terrain height and solar horizon',
  stages: ['elevation', 'horizon'],
  inputs: 2,
  scratch: true,
  code: /* wgsl */ `
@group(0) @binding(0) var chart: texture_storage_2d<rgba8unorm, write>;
@group(0) @binding(1) var<storage, read> table: array<vec4f>;
@group(0) @binding(2) var<storage, read> terrain: array<vec4f>;
@group(0) @binding(3) var<storage, read_write> heights: array<f32>;

@compute @workgroup_size(8, 8)
fn elevation(@builtin(global_invocation_id) id: vec3u) {
  let size = textureDimensions(chart);
  if (any(id.xy >= size)) { return; }
  let width = u32(table[0].x);
  var level = table[0].y;
  if (width > 1) {
    let start = u32(table[0].z) + 1;
    let x = table[start + id.x].xz;
    let y = table[start + id.y].yw;
    let k = u32(y.x) * width + u32(x.x);
    var a = terrain[k].x;
    var uv = vec2f(x.y, y.y);
    if (uv.x + uv.y > 1.) {
      a = terrain[k + width + 1].x;
      uv = 1. - uv.yx;
    }
    level = max(level, a + uv.x * (terrain[k + 1].x - a) + uv.y * (terrain[k + width].x - a));
  }
  heights[id.y * size.x + id.x] = level;
}

// The dispatch boundary makes all elevations visible to the ray march.
@compute @workgroup_size(8, 8)
fn horizon(@builtin(global_invocation_id) id: vec3u) {
  let size = textureDimensions(chart);
  if (any(id.xy >= size)) { return; }
  let level = heights[id.x + id.y * size.x];
  var blocker = level;
  for (var i = 1u; i <= u32(table[0].z); i++) {
    let ray = table[i];
    let p = vec2i(id.xy) + vec2i(ray.xy);
    if (any(p < vec2i(0)) || any(p >= vec2i(size))) { break; }
    blocker = max(blocker, heights[u32(p.x) + u32(p.y) * size.x] - ray.z);
  }
  let h = u32(clamp(level * 16. + .5, 0., 65535.));
  let shadow = min(255., floor((blocker - level) * .35));
  textureStore(chart, id.xy, vec4f(f32(h >> 8u), f32(h & 255u), shadow, 255.) / 255.);
}
`,
}
