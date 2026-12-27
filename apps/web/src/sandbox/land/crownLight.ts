import { grown, like, spread } from '../genesis/natives.ts'
import type { Shading } from './company.ts'
import { elevation, type LandData } from './field.ts'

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

/** The highest cut of a sunbeam that the map of shadows can hold, metres. */
export const overtopping = 80

export const localLight = `
#ifdef WOODLAND
uniform sampler2D crownLight;
uniform vec4 crownFrame;
#endif
/** Sun left for a point some way above the ground by the trees around it. The beam
 * through that point ends further down the shadow, and the map says how high it
 * is cut off there. A tree doesn't count for itself: its own leaves do that. */
float overtopped(sampler2D map,vec2 xz,vec3 extent,vec3 sun,float above,float tall){
  vec2 end=xz-sun.xz/max(.145,sun.y)*above;
  float cut=texture2D(map,(end-extent.xy)/extent.z+.5).b*${overtopping.toFixed(1)},own=above+.15*tall+1.;
  return 1.-.88*smoothstep(own,own+6.,cut);
}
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
#ifdef WOODLAND
float glade(vec2 q){
  vec2 i=floor(q),f=q-i;f=f*f*(3.-2.*f);
  vec4 h=fract(sin(mod(i.x+vec4(0.,1.,0.,1.),289.)*127.1+mod(i.y+vec4(0.,0.,1.,1.),283.)*311.7)*4375.85);
  return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);
}
#endif
/** The map knows which share of the sun the leaves above let through. On the
 * floor of a wood that share is spots of full light, each a blurred picture of
 * the sun, and shade between them. \`p\` lies on the same ray to the sun as the
 * ground whose spots it takes. */
float dapple(vec3 p,vec3 sun,float shade){
#ifdef WOODLAND
  float strength=length(crownFrame.zw);
  vec2 axis=crownFrame.zw/max(.0001,strength);
  vec2 from=vec2(dot(p.xz,vec2(axis.y,-axis.x)),dot(p.xz,axis))-crownFrame.xy;
  float seen=strength*(1.-smoothstep(35.,85.,length(from)))*smoothstep(.04,.3,shade);
  if(seen<.01)return shade;
  float low=max(.2,sun.y);
  vec2 q=p.xz-sun.xz/low*p.y;
  // A low sun draws the spots out.
  q=vec2(dot(q,vec2(axis.y,-axis.x)),dot(q,axis)*mix(1.,low,.7));
  float gaps=.62*glade(q*1.1)+.38*glade(q*3.7+17.3);
  // Even a closed wood lets a tenth of the sun through, as small spots.
  float limit=mix(.2,.67,shade);
  return mix(shade,1.-smoothstep(limit-.05,limit+.07,gaps),seen*.92);
#else
  return shade;
#endif
}
`

// Orient the local image along the projected sun vector. Snapping its origin
// in receiver space preserves every overlapping texel when the window moves.
export function crownProjection(data: LandData, patches: Grove, alpha: Uint8Array, held: Shading = () => null) {
  const map = new Uint8Array(crownSize * crownSize * 2)
  const origin = { x: 0, y: 0, z: 0, w: 0 }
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
      const trees = patch.trees,
        left_ = held(trees)
      for (let i = 0; i < trees.length; i += 8) {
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
