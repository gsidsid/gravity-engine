// Independent CPU image reference for field and scroll tests. The game
// ships only the compute pipeline.
import { grown, like, spread } from '../src/sandbox/genesis/natives.ts'
import type { Shading } from '../src/sandbox/land/company.ts'
import { elevation, type LandData } from '../src/sandbox/land/field.ts'

import { crownSize, crownSpan } from '../src/sandbox/land/crownLight.ts'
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

// Orient the local image along the projected sun vector. Snapping its origin
// in receiver space preserves every overlapping texel when the window moves.
export function crownProjection(data: LandData, patches: Grove, alpha: Uint8Array, held: Shading = () => null) {
  const map = new Uint8Array(crownSize * crownSize * 2)
  const words = new Uint32Array(map.buffer)
  let marked = false
  const origin = { x: 0, y: 0, z: 0, w: 0 }
  const squared = new Float64Array(crownSize)
  const trunk = new Float64Array(crownSize)
  const column = new Uint8Array(crownSize)
  let spans = new WeakMap<Float32Array, Float64Array>()
  let spacing = 0
  const at = (x: number, z: number) => elevation(data, x, z)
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
    const sx = (32 * Math.round(a / 32) - origin.x) * scale
    const sy = (32 * Math.round(b / 32) - origin.y) * scale
    spacing = length
    origin.x = 32 * Math.round(a / 32)
    origin.y = 32 * Math.round(b / 32)
    origin.z = dx
    origin.w = dz
    // Scroll the prior receiver when only the camera moved. Start at
    // the leading row so in-place copies never trample unread samples.
    const reuse = fixed && Math.abs(sx) < crownSize && Math.abs(sy) < crownSize
    const left = Math.max(0, -sx),
      right = Math.min(crownSize, crownSize - sx)
    const top = Math.max(0, -sy),
      bottom = Math.min(crownSize, crownSize - sy)
    const previous = marked
    marked = false
    if (reuse && previous) {
      const row = crownSize * 2
      for (let k = 0; k < crownSize; k++) {
        const j = sy >= 0 ? k : crownSize - k - 1
        if (j >= top && j < bottom) {
          map.copyWithin(
            row * j + 2 * left,
            row * (j + sy) + 2 * (left + sx),
            row * (j + sy) + 2 * (right + sx),
          )
          if (left) map.fill(0, row * j, row * j + 2 * left)
          if (right < crownSize) map.fill(0, row * j + 2 * right, row * (j + 1))
        } else map.fill(0, row * j, row * (j + 1))
      }
    } else if (previous) map.fill(0)
    const mid = (crownSize - 1) * 0.5
    const west = origin.x * scale - mid, north = origin.y * scale - mid
    for (const patch of patches) {
      if (Math.abs(patch.x - x) > 650 || Math.abs(patch.z - z) > 650) continue
      const trees = patch.trees,
        left_ = held(trees)
      let bounds = spans.get(trees)
      if (!bounds) spans.set(trees, (bounds = limits(trees, dx, dz)))
      for (let i = 0; i < trees.length; i += 8) {
        if (i % group === 0) {
          const p = (i / group) * 4
          const l = bounds[p] - west, r = bounds[p + 1] - west
          const t = bounds[p + 2] - north, b = bounds[p + 3] - north
          if (r < 0 || l > crownSize || b < 0 || t > crownSize ||
              (reuse && l >= left && r < right && t >= top && b < bottom)) {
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
        // Keep the smallest trees' fractional coverage at the edge of a
        // scroll. The same integer footprint applies to both cache paths.
        const half = Math.max(1, radius)
        const limit = Math.max(1.2, 6 * height * scale) + half
        if (u < -half || u > crownSize + half || v < -limit || v > crownSize + half) continue
        const inside = reuse && u - half >= left && u + half < right
        if (inside && v - half >= top && v + limit < bottom) continue
        // A slope rising away from the sun shortens the projected shadow.
        const rise = at(east + dx * reach, south + dz * reach) - trees[i + 1]
        const run =
          Math.min(6 * height, (reach * height) / Math.max(0.4 * height, height + rise)) * scale
        const major = Math.max(1.2, run + 0.72 * radius)
        const bleed = Math.min(1, radius) * (left_ ? left_[i / 8] : 1)
        const row = Math.floor(4 * ((seed * 53.37) % 1)) * 64 * 256 + kind * 32
        const lo = Math.max(0, Math.ceil(u - half))
        const hi = Math.min(crownSize - 1, Math.floor(u + half))
        const end = Math.min(crownSize - 1, Math.floor(v + major + half * 0.27))
        const center = v - 0.36 * half
        // A column has the same atlas coordinate and trunk in every row.
        for (let k = lo; k <= hi; k++) {
          const q = (k - u) / half
          squared[k] = q * q
          column[k] = Math.min(31, Math.floor(16 + q * 16))
          trunk[k] = 31 * Math.max(0, 1 - 112 * q * q)
        }
        for (let j = Math.max(0, Math.ceil(v - half)); j <= end; j++) {
          const retained = reuse && j >= top && j < bottom
          if (retained && inside) continue
          // An overlapping row has at most one exposed end.
          const start = retained && !left ? Math.max(right, lo) : lo
          const finish = retained && left ? Math.min(left - 1, hi) : hi
          if (start > finish) continue
          marked = true
          const t = (j - center) / major
          const dir = row + Math.floor(t * 64) * 256
          const zeta = (j - v) / half
          const width = kind < 3 ? 0.78 - 0.59 * t : 0.79
          const density = Math.min(1, t * 6, (1 - t) * 7)
          for (let k = start; k <= finish; k++) {
            const q2 = squared[k]
            const offset = 2 * (k + j * crownSize)
            // Diffuse contact remains centred on the trunk under moving light.
            const ground = 1 - q2 - zeta * zeta
            if (ground > 0) map[offset + 1] = Math.max(map[offset + 1], 158 * bleed * ground)
            if (t < 0 || t >= 1) continue
            const cover = alpha[dir + column[k]]
            const mass = Math.max(0, 1 - q2 / (width * width)) * density
            const beam = bleed * (0.83 * cover + 61 * mass + trunk[k])
            // Layered foliage transmits less light, without a hard black core.
            const shadow = map[offset]
            map[offset] = Math.min(246, shadow + (1 - shadow / 255) * beam)
          }
        }
      }
    }
    // Crossing a clearing can leave a few older crowns in the scrolled
    // centre. Check only on that boundary. A blank map stays resident
    // until the next mark, including across a change of sun direction.
    if (reuse && previous && !marked) {
      for (let k = 0; k < words.length; k++)
        if (words[k]) {
          marked = true
          break
        }
    }
    return previous || marked
  }
  return { map, origin, update }
}
