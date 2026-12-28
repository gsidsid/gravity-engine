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
export function crownProjection(data: LandData, patches: Grove, alpha: Uint8Array, held: Shading = () => null, spare = 1.6) {
  const map = new Uint8Array(crownSize * crownSize * 2)
  const origin = { x: 0, y: 0, z: 0, w: 0 }
  const squared = new Float64Array(crownSize)
  const trunk = new Float64Array(crownSize)
  const column = new Uint8Array(crownSize)
  let spans = new WeakMap<Float32Array, Float64Array>()
  let spacing = 0
  const at = (x: number, z: number) => elevation(data, x, z)
  let a0 = NaN, b0 = NaN
  let next: ReturnType<typeof begin> | undefined, spareMap: Uint8Array | undefined
  // The leading strip can take several frames to paint. Work only on
  // the back copy. A turn, changed sun or late ground correction cannot
  // reveal unfinished samples in the live map.
  const roots: number[] = []
  function valid(work: ReturnType<typeof begin>, x: number, z: number) {
    if (work.seat !== data.seat) return false
    for (const p of patches) {
      const before = Math.abs(p.x - work.x) <= 650 && Math.abs(p.z - work.z) <= 650
      if (before !== (Math.abs(p.x - x) <= 650 && Math.abs(p.z - z) <= 650)) return false
    }
    // Only Y can be corrected by settle(). Check the roots actually
    // sampled, never the full survey. Unpainted roots will use live Y.
    for (let k = 0; k < roots.length; k += 3)
      if (patches[roots[k]].trees[roots[k + 1]] !== roots[k + 2]) return false
    return true
  }
  function update(x: number, z: number, light: { x: number; y: number; z: number }, active: boolean) {
    if (!active || light.y <= 0) {
      next = undefined
      origin.z = origin.w = 0
      return false
    }
    const horizontal = Math.hypot(light.x, light.z)
    const dx = horizontal > 1e-6 ? -light.x / horizontal : 0
    const dz = horizontal > 1e-6 ? -light.z / horizontal : 1
    const length = Math.min(5, horizontal / light.y)
    const a = x * dz - z * dx,
      b = x * dx + z * dz
    const fixed = dx === origin.z && dz === origin.w && length === spacing
    const da = a - a0, db = b - b0
    a0 = a
    b0 = b
    if (fixed && Math.abs(a - origin.x) < 24 && Math.abs(b - origin.y) < 24) {
      if (spare <= 0 || (!da && !db)) return false
      // Predict only the next crossing of the existing 24 m hysteresis
      // band. Do not shift the visible origin or upload ahead of time.
      const eta = (u: number, du: number) => du ? (Math.sign(du) * 24 - u) / du : Infinity
      const frames = Math.ceil(Math.min(eta(a - origin.x, da), eta(b - origin.y, db)))
      if (frames > 7 || Math.max(Math.abs(da), Math.abs(db)) > 16) {
        next = undefined
        return false
      }
      const u = a + frames * da, v = b + frames * db
      const east = 32 * Math.round(u / 32), south = 32 * Math.round(v / 32)
      const end = performance.now() + spare
      if (!next || next.east !== east || next.south !== south) {
        roots.length = 0
        spareMap ??= new Uint8Array(map.length)
        spareMap.set(map)
        next = begin(spareMap, u * dz + v * dx, v * dz - u * dx, east, south, true)
      }
      if (!next.done) paint(next, end)
      return false
    }
    const east = 32 * Math.round(a / 32), south = 32 * Math.round(b / 32)
    if (fixed && next && next.east === east && next.south === south && valid(next, x, z)) {
      if (!next.done) paint(next)
      map.set(next.map)
    } else {
      if (!fixed) spans = new WeakMap()
      origin.z = dx
      origin.w = dz
      spacing = length
      paint(begin(map, x, z, east, south, fixed))
    }
    next = undefined
    origin.x = east
    origin.y = south
    return true
  }
  function begin(map: Uint8Array, x: number, z: number, east: number, south: number, fixed: boolean) {
    const sx = (east - origin.x) * scale, sy = (south - origin.y) * scale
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
    return { map, x, z, east, south, reuse, left, right, top, bottom, seat: data.seat,
      patch: 0, cursor: 0, done: false }
  }
  function paint(work: ReturnType<typeof begin>, endTime?: number) {
    const { map, x, z, reuse, left, right, top, bottom } = work
    const dx = origin.z, dz = origin.w, length = spacing
    const mid = (crownSize - 1) * 0.5
    const west = work.east * scale - mid, north = work.south * scale - mid
    for (; work.patch < patches.length; work.patch++) {
      const patch = patches[work.patch]
      if (Math.abs(patch.x - x) > 650 || Math.abs(patch.z - z) > 650) continue
      const trees = patch.trees,
        left_ = held(trees)
      let bounds = spans.get(trees)
      if (!bounds) spans.set(trees, (bounds = limits(trees, dx, dz)))
      for (let i = work.cursor; i < trees.length; i += 8) {
        if (i % group === 0) {
          if (endTime !== undefined && !(i % (8 * group)) && performance.now() >= endTime) {
            work.cursor = i
            return
          }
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
        const u = (east * dz - south * dx - work.east) * scale + mid
        const v = (east * dx + south * dz - work.south) * scale + mid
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
        if (endTime !== undefined) roots.push(work.patch, i + 1, trees[i + 1])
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
          const t = (j - center) / major
          const dir = row + Math.floor(t * 64) * 256
          const zeta = (j - v) / half
          const width = kind < 3 ? 0.78 - 0.59 * t : 0.79
          const density = Math.min(1, t * 6, (1 - t) * 7)
          // Contact is independent of beam saturation and has much shorter
          // reach. At either boundary its largest possible value is zero.
          if (Math.abs(zeta) < 1) for (let k = start; k <= finish; k++) {
            const ground = 1 - squared[k] - zeta * zeta
            const point = 2 * (k + j * crownSize) + 1
            if (ground > 0) map[point] = Math.max(map[point], 158 * bleed * ground)
          }
          if (t < 0 || t >= 1) continue
          for (let k = start; k <= finish; k++) {
            const offset = 2 * (k + j * crownSize)
            // All beam contributions are nonnegative. Once this byte
            // reaches the cap, later trees cannot change it.
            const shadow = map[offset]
            if (shadow === 246) continue
            const cover = alpha[dir + column[k]]
            const mass = Math.max(0, 1 - squared[k] / (width * width)) * density
            const beam = bleed * (0.83 * cover + 61 * mass + trunk[k])
            // Layered foliage transmits less light, without a hard black core.
            map[offset] = Math.min(246, shadow + (1 - shadow / 255) * beam)
          }
        }
      }
      work.cursor = 0
    }
    work.done = true
  }
  return { map, origin, update }
}
