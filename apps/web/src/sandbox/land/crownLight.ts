import { clamp, triangle, type LandData } from './field.ts'
import { locate } from './detail.ts'

// Half-metre receiver texels near the camera. The broad basin map is
// retained beyond the overlap and remains the sole caster above the valley.
export const crownSize = 768
export const crownSpan = 384
const scale = crownSize / crownSpan
type Atlas = { pixels: Uint8Array; size: number }
type Grove = readonly { x: number; z: number; trees: Float32Array }[]

// Downsample the exact same silhouettes used by the distant trees. Keep
// fractional transmittance where sunlight comes through individual sprays.
export function opacity(atlas: Atlas) {
  const { size, pixels } = atlas
  const width = 32
  const stride = 8 * width
  const step = size / stride
  const result = new Uint8Array(stride * stride)
  for (let j = 0; j < stride; j++)
    for (let i = 0; i < stride; i++) {
      let sum = 0
      for (let z = j * step; z < (j + 1) * step; z++)
        for (let x = i * step; x < (i + 1) * step; x++) sum += pixels[(x + z * size) * 4 + 3]
      result[i + j * stride] = Math.round(sum / (step * step))
    }
  return result
}

export const localLight = `
#ifdef WOODLAND
uniform sampler2D crownLight;
uniform vec4 crownFrame;
#endif
vec2 crownShade(vec2 xz,vec2 broad){
#ifdef WOODLAND
  float strength=length(crownFrame.zw);
  vec2 axis=crownFrame.zw/max(.0001,strength);
  vec2 p=vec2(dot(xz,vec2(axis.y,-axis.x)),dot(xz,axis))-crownFrame.xy;
  p/=${crownSpan.toFixed(1)};
  float blend=(1.-smoothstep(.318,.491,max(abs(p.x),abs(p.y))))*strength;
  vec2 closeup=texture2D(crownLight,p+.5).rg;
  return mix(broad,max(closeup,broad*vec2(.31,.39)),blend);
#else
  return broad;
#endif
}
`

// Orient the local image along the projected sun vector. Snapping its origin
// in receiver space preserves every overlapping texel when the window moves.
export function crownProjection(data: LandData, patches: Grove, alpha: Uint8Array) {
  const { axis, vertices } = data
  const n = axis.length
  const map = new Uint8Array(crownSize * crownSize * 2)
  const origin = { x: 0, y: 0, z: 0, w: 0 }
  let spacing = 0
  function at(x: number, z: number) {
    const i = locate(axis, x),
      j = locate(axis, z)
    return triangle(
      vertices,
      n,
      j * n + i,
      clamp((x - axis[i]) / (axis[i + 1] - axis[i])),
      clamp((z - axis[j]) / (axis[j + 1] - axis[j])),
      0,
    )
  }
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
    if (reuse) {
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
    } else map.fill(0)
    const mid = (crownSize - 1) * 0.5
    for (const patch of patches) {
      if (Math.abs(patch.x - x) > 650 || Math.abs(patch.z - z) > 650) continue
      const trees = patch.trees
      for (let i = 0; i < trees.length; i += 8) {
        const east = trees[i],
          south = trees[i + 2],
          height = trees[i + 3]
        const u = (east * dz - south * dx - origin.x) * scale + mid
        const v = (east * dx + south * dz - origin.y) * scale + mid
        const seed = trees[i + 6],
          kind = trees[i + 7]
        const breadth = kind < 3 ? 0.647 : kind === 3 ? 0.784 : 1.63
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
        const bleed = Math.min(1, radius)
        const row = Math.floor(4 * ((seed * 53.37) % 1)) * 64 * 256 + kind * 32
        const lo = Math.max(0, Math.ceil(u - half))
        const hi = Math.min(crownSize - 1, Math.floor(u + half))
        const end = Math.min(crownSize - 1, Math.floor(v + major + half * 0.27))
        const center = v - 0.36 * half
        for (let j = Math.max(0, Math.ceil(v - half)); j <= end; j++) {
          const retained = reuse && j >= top && j < bottom
          if (retained && inside) continue
          const t = (j - center) / major
          const dir = row + Math.floor(t * 64) * 256
          const zeta = (j - v) / half
          for (let k = lo; k <= hi; k++) {
            if (retained && k >= left && k < right) continue
            const q = (k - u) / half
            const offset = 2 * (k + j * crownSize)
            // Diffuse contact remains centred on the trunk under moving light.
            const ground = 1 - q * q - zeta * zeta
            if (ground > 0) map[offset + 1] = Math.max(map[offset + 1], 158 * bleed * ground)
            if (t < 0 || t >= 1) continue
            const cover = alpha[dir + Math.min(31, Math.floor(16 + q * 16))]
            const width = kind < 3 ? 0.78 - 0.59 * t : 0.79
            const mass = Math.max(0, 1 - (q * q) / (width * width)) * Math.min(1, t * 6, (1 - t) * 7)
            const beam = bleed * (0.83 * cover + 61 * mass + 31 * Math.max(0, 1 - 112 * q * q))
            // Layered foliage transmits less light, without a hard black core.
            const shadow = map[offset]
            map[offset] = Math.min(246, shadow + (1 - shadow / 255) * beam)
          }
        }
      }
    }
    return true
  }
  return { map, origin, update }
}
