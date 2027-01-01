import { TileIndex } from '../../gpu/tiles.ts'
import type { Field, FieldKernel } from '../../gpu/fields.ts'
import { crownSize, crownSpan } from './crownLight.ts'
import { grown, like, spread } from '../genesis/natives.ts'
import type { Shading } from './company.ts'
import { elevation, type LandData } from './field.ts'

const scale = crownSize / crownSpan
type Grove = readonly { x: number; z: number; trees: Float32Array }[]

// Consecutive records come from neighbouring plots. Small groups keep the
// original compositing order but let a moving window skip untouched plots.
// Ground settlement changes root elevation, never these planar bounds.
const group = 16 * 8
const widest = (0.665 + 0.691) * Math.max(1.63, 2 * Math.max(...spread)) * 0.5 * scale
function limits(trees: Float32Array, dx: number, dz: number) {
  const ranges = new Float64Array(4 * Math.ceil(trees.length / group))
  for (let first = 0, p = 0; first < trees.length; first += group) {
    const end = Math.min(first + group, trees.length)
    let west = Infinity, east = -Infinity, north = Infinity, south = -Infinity, tall = 0
    for (let i = first; i < end; i += 8) {
      const u = (trees[i] * dz - trees[i + 2] * dx) * scale
      const v = (trees[i] * dx + trees[i + 2] * dz) * scale
      west = Math.min(west, u)
      east = Math.max(east, u)
      north = Math.min(north, v)
      south = Math.max(south, v)
      tall = Math.max(tall, trees[i + 3])
    }
    // Conservatively include the one-texel minimum and the longest shadow.
    const width = 1 + widest * tall
    ranges[p++] = west - width
    ranges[p++] = east + width
    ranges[p++] = north - width
    ranges[p++] = south + width + Math.max(1.2, 6 * tall * scale)
  }
  return ranges
}

const tile = 8

// Orient the local image along the projected sun vector. Snapping its origin
// in receiver space preserves every overlapping texel when the window moves.
export function crownField(field: Field, data: LandData, patches: Grove, alpha: Uint8Array, held: Shading) {
  const tiles = new TileIndex(crownSize, crownSize, tile)
  const atlas = new Uint32Array(alpha.buffer as ArrayBuffer, alpha.byteOffset, alpha.byteLength / 4)
  let records = new Float32Array(8 * 512)
  let populated = false
  const origin = { x: 0, y: 0, z: 0, w: 0 }
  let spans = new WeakMap<Float32Array, Float64Array>()
  let spacing = 0
  function update(x: number, z: number, light: { x: number; y: number; z: number }, active: boolean) {
    if (!active || light.y <= 0) {
      origin.z = origin.w = 0
      return false
    }
    const horizontal = Math.hypot(light.x, light.z)
    const dx = horizontal > 1e-6 ? -light.x / horizontal : 0
    const dz = horizontal > 1e-6 ? -light.z / horizontal : 1
    const length = Math.min(5, horizontal / light.y)
    const a = x * dz - z * dx,
      b = x * dx + z * dz
    if (
      Math.abs(a - origin.x) < 24 &&
      Math.abs(b - origin.y) < 24 &&
      dx === origin.z &&
      dz === origin.w &&
      length === spacing
    )
      return false
    const fixed = dx === origin.z && dz === origin.w && length === spacing
    if (!fixed) spans = new WeakMap()
    spacing = length
    origin.x = 32 * Math.round(a / 32)
    origin.y = 32 * Math.round(b / 32)
    origin.z = dx
    origin.w = dz
    field.schedule(() => gather(x, z, dx, dz, length))
    return true
  }

  function gather(x: number, z: number, dx: number, dz: number, length: number) {
    let count = 0
    const mid = (crownSize - 1) * 0.5
    const west = origin.x * scale - mid, north = origin.y * scale - mid
    for (const patch of patches) {
      if (Math.abs(patch.x - x) > 650 || Math.abs(patch.z - z) > 650) continue
      const trees = patch.trees,
        weight = held(trees)
      let bounds = spans.get(trees)
      if (!bounds) spans.set(trees, (bounds = limits(trees, dx, dz)))
      for (let i = 0; i < trees.length; i += 8) {
        if (i % group === 0) {
          const p = (i / group) * 4
          const l = bounds[p] - west, r = bounds[p + 1] - west
          const t = bounds[p + 2] - north, b = bounds[p + 3] - north
          if (r < 0 || l > crownSize || b < 0 || t > crownSize) {
            i += group - 8
            continue
          }
        }
        const east = trees[i],
          south = trees[i + 2],
          height = trees[i + 3]
        const u = (east * dz - south * dx - origin.x) * scale + mid
        const v = (east * dx + south * dz - origin.y) * scale + mid
        const seed = trees[i + 6],
          species = trees[i + 7],
          kind = like(species)
        const breadth = species >= grown ? 2 * spread[species] : kind < 3 ? 0.647 : kind === 3 ? 0.784 : 1.63
        const radius = (0.665 + 0.691 * ((seed * 72.347) % 1)) * breadth * height * 0.5 * scale
        const reach = height * length
        const half = Math.max(1, radius)
        const limit = Math.max(1.2, 6 * height * scale) + half
        if (u < -half || u > crownSize + half || v < -limit || v > crownSize + half) continue
        // A slope rising away from the sun shortens the projected shadow.
        const rise = elevation(data, east + dx * reach, south + dz * reach) - trees[i + 1]
        const run =
          Math.min(6 * height, (reach * height) / Math.max(0.4 * height, height + rise)) * scale
        const major = Math.max(1.2, run + 0.72 * radius)
        const bleed = Math.min(1, radius) * (weight ? weight[i / 8] : 1)
        const row = Math.floor(4 * ((seed * 53.37) % 1)) * 64 * 256 + kind * 32
        const lo = Math.max(0, Math.ceil(u - half))
        const hi = Math.min(crownSize - 1, Math.floor(u + half))
        const end = Math.min(crownSize - 1, Math.floor(v + major + half * 0.27))
        const start = Math.max(0, Math.ceil(v - half))
        if (lo > hi || start > end) continue
        const at = 8 * tiles.add(lo, start, hi, end)
        if (at === records.length) {
          const more = new Float32Array(records.length * 2)
          more.set(records)
          records = more
        }
        // Separating integer coordinates keeps the fractional location
        // invariant as a tree scrolls from one end of the map to the other.
        records[at] = u - Math.floor(u)
        records[at + 1] = v - Math.floor(v)
        records[at + 2] = half
        records[at + 3] = major
        records[at + 4] = bleed
        records[at + 5] = row
        records[at + 6] = Math.floor(u)
        records[at + 7] = Math.floor(v)
        count++
      }
    }
    if (!populated && !count) return
    populated = count > 0
    return [records.subarray(0, count * 8), tiles.finish(), atlas]
  }
  return { origin, update }
}

export const crownKernel: FieldKernel = {
  label: 'Woodland • projected crowns',
  stages: ['project'],
  inputs: 3,
  code: /* wgsl */ `
struct Crown {
  shape: vec4f,
  projection: vec4f,
}

@group(0) @binding(0) var light: texture_storage_2d<rgba8unorm, write>;
@group(0) @binding(1) var<storage, read> crowns: array<Crown>;
@group(0) @binding(2) var<storage, read> tiles: array<u32>;
@group(0) @binding(3) var<storage, read> atlas: array<u32>;

@compute @workgroup_size(8, 8)
fn project(@builtin(global_invocation_id) id: vec3u, @builtin(workgroup_id) group: vec3u) {
  let bin = group.y * ${crownSize / tile}u + group.x;
  let end = tiles[bin + 1u];
  var shadow = 0.;
  var ambient = 0.;
  for (var i = tiles[bin]; i < end; i++) {
    let tree = crowns[tiles[i]];
    let delta = (vec2f(id.xy) - tree.projection.zw) - tree.shape.xy;
    let radius = tree.shape.z;
    let major = tree.shape.w;
    if (abs(delta.x) > radius || delta.y < -radius || delta.y > major + .27 * radius) { continue; }
    let p = delta / radius;
    let bleed = tree.projection.x;
    ambient = max(ambient, floor(158. * bleed * (1. - dot(p, p))));
    let t = (delta.y + .36 * radius) / major;
    if (t < 0. || t >= 1.) { continue; }

    let row = u32(tree.projection.y);
    let kind = (row >> 5u) & 7u;
    let at = row + u32(t * 64.) * 256u + min(31u, u32(16. + p.x * 16.));
    let cover = f32((atlas[at >> 2u] >> (8u * (at & 3u))) & 255u);
    let width = select(.79, .78 - .59 * t, kind < 3u);
    let density = min(1., min(t * 6., (1. - t) * 7.));
    let q2 = p.x * p.x;
    let mass = max(0., 1. - q2 / (width * width)) * density;
    let trunk = 31. * max(0., 1. - 112. * q2);
    let beam = bleed * (.83 * cover + 61. * mass + trunk);
    // Keep the receiver's 8-bit transmittance after each overlapping crown.
    shadow = floor(min(246., shadow + (1. - shadow / 255.) * beam));
  }
  textureStore(light, id.xy, vec4f(shadow, ambient, 0., 255.) / 255.);
}
`,
}
