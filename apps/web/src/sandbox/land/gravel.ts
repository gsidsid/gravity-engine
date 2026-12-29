import { row } from './rubble.ts'

// Stones too small to be triangles are a picture in the ground: grit and
// gravel up to 12 cm, and wider stones far away. Chips gather
// around and below every large stone.

/** Texels and metres along one side of the picture before it repeats. */
export const bedTexels = 512
export const bedMetres = 3.4
/** The same for the map of litter around the camera. */
export const litterTexels = 512
export const litterMetres = 96

/** Slope east and south, rank, and height with the stone's own tone. A stone
 * shows where gravel lies thicker than one minus its rank. */
export function gravelBed(seed: number, size = bedTexels) {
  const out = new Uint8Array(size * size * 4)
  for (let k = 0; k < out.length; k += 4) {
    out[k] = out[k + 1] = 128
    out[k + 3] = 110
  }
  let state = (seed ^ 0x6d2b79f5) >>> 0
  const draw = () => {
    state = (Math.imul(state ^ (state >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0
    return ((state ^ (state >>> 13)) >>> 0) / 4294967296
  }
  const cell = bedMetres / size
  // Every size covers as much ground as the next. The largest come first and
  // smaller ones take what is free, so that each is whole when others hide.
  const mine: number[] = []
  for (let width = 0.112; width > 0.017; width /= 1.32) {
    const count = Math.round((0.26 * bedMetres * bedMetres) / (width * width))
    for (let i = 0; i < count; i++) {
      const half = (0.5 * width * (0.8 + 0.5 * draw())) / cell
      const x = draw() * size,
        z = draw() * size
      const turn = draw() * 6.2832,
        thin = 0.55 + 0.45 * draw()
      const sides = 5 + Math.floor(draw() * 3)
      const cuts = Array.from({ length: sides }, (_, s) => {
        const a = ((s + 0.7 * draw()) / sides) * 6.2832
        return [Math.cos(a), Math.sin(a), 0.72 + 0.28 * draw(), 0.35 + 0.9 * draw()]
      })
      // Fine grit is everywhere, wide pieces only where much lies.
      const rank = 0.04 + 0.96 * draw() ** (0.75 + 8 * width)
      const tone = draw(),
        tilt = [0.5 * (draw() - 0.5), 0.5 * (draw() - 0.5)]
      const c = Math.cos(turn),
        s = Math.sin(turn),
        reach = Math.ceil(half * 1.05)
      mine.length = 0
      let taken = 0
      for (let b = -reach; b <= reach; b++)
        for (let a = -reach; a <= reach; a++) {
          const dx = Math.floor(x) + a - x,
            dz = Math.floor(z) + b - z
          const u = (dx * c + dz * s) / half,
            v = (dz * c - dx * s) / (half * thin)
          let inside = 1,
            face = cuts[0]
          for (const cut of cuts) {
            const gap = cut[2] - u * cut[0] - v * cut[1]
            if (gap < inside) {
              inside = gap
              face = cut
            }
          }
          if (inside <= 0) continue
          // A flat top with broken sides of different steepness.
          const side = inside < 0.34 * face[3] ? 1 : 0
          const lean = 0.85 * side
          const gx = lean * (face[0] * c - face[1] * s) + tilt[0],
            gz = lean * (face[0] * s + face[1] * c) + tilt[1]
          const at =
            4 *
            (((((Math.floor(z) + b) % size) + size) % size) * size +
              ((((Math.floor(x) + a) % size) + size) % size))
          if (out[at + 2]) taken++
          else
            mine.push(
              at,
              128 + 127 * Math.max(-1, Math.min(1, gx)),
              128 + 127 * Math.max(-1, Math.min(1, gz)),
              255 * (0.12 + 0.6 * tone + 0.28 * Math.min(1, inside * 3)),
            )
        }
      if (taken > mine.length / 60) continue
      for (let k = 0; k < mine.length; k += 4) {
        out[mine[k]] = mine[k + 1]
        out[mine[k] + 1] = mine[k + 2]
        out[mine[k] + 2] = Math.max(1, 255 * rank)
        out[mine[k] + 3] = mine[k + 3]
      }
    }
  }
  // A chip torn out of loose ground leaves a shallow scoop. Use the
  // unused texels between stones, which have rank zero. Their alpha
  // records the depth and their normals point in towards the hollow.
  // Keep this after stone placement so every existing chip keeps its seed.
  for (let i = 0; i < 95; i++) {
    const x = draw() * size,
      z = draw() * size
    const radius = (0.026 + 0.08 * draw()) / cell
    const thin = 0.58 + 0.42 * draw(),
      angle = 6.2832 * draw()
    const c = Math.cos(angle),
      s = Math.sin(angle)
    const slope = 0.18 + 0.21 * draw()
    for (let j = Math.ceil(z - radius); j <= z + radius; j++)
      for (let k = Math.ceil(x - radius); k <= x + radius; k++) {
        const u = ((k - x) * c + (j - z) * s) / radius
        const v = ((j - z) * c - (k - x) * s) / (radius * thin)
        const depth = 1 - u * u - v * v
        if (depth <= 0) continue
        const at = 4 * ((((j % size) + size) % size) * size + (((k % size) + size) % size))
        if (out[at + 2] || out[at + 3] < 110 - 95 * depth) continue
        const lean = 127 * 2 * depth * slope
        out[at] = 128 - lean * (u * c - (v * s) / thin)
        out[at + 1] = 128 - lean * (u * s + (v * c) / thin)
        out[at + 3] = 110 - 95 * depth
      }
  }
  return out
}

/** The map of gravel that Rust makes: colour of the rock here and the share of
 * the ground under stones that are too small for triangles. */
export const mapTexels = 192
export const mapMetres = 3

/** For the ground. Stones that shrink out of the triangles go on here, so the
 * picture gets wider with the distance, in steps of two that fade over, until a
 * pixel holds many stones. */
export const gravelShader = `
uniform sampler2D gravel,strewn,pebbled;
uniform vec4 strewnFrame,pebbledFrame;
uniform float smallest;
struct Gravel{float rockShare,tone,shade;vec2 lean;};
vec4 bedAt(vec2 at,vec2 dx,vec2 dy,float step,float share,vec2 toSun,out float shade){
  float k=${(1 / bedMetres).toFixed(6)}*exp2(-step);
  // Each step lies turned, so that no pattern repeats in the next.
  float a=2.4*step;
  mat2 turn=mat2(cos(a),sin(a),-sin(a),cos(a));
  vec2 q=turn*at*k+.37*step,x=turn*dx*k,y=turn*dy*k;
  vec4 s=textureGrad(gravel,q,x,y);
  float blur=clamp(log2(max(.001,sqrt(length(x)*length(y))*${bedTexels.toFixed(1)}))*.5-.75,0.,1.);
  float least=1.-share;
  float gap=1.-smoothstep(.004,.035,s.b);
  float dent=gap*(1.-smoothstep(.1,.43,s.a))*smoothstep(0.,.25,share);
  float shown=smoothstep(least-.12,least+.02,s.b)*(1.-gap);
  // toSun already follows the physical size of this octave. Multiplying
  // again here used to detach shadows from the wide pieces seen in flight.
  float upstream=textureGrad(gravel,q+turn*toSun*k,x,y).b;
  shade=max(.33*dent,smoothstep(.004,.035,upstream)*smoothstep(least-.12,least+.02,upstream)*(1.-shown));
  // From afar each pixel holds many stones and shows their share.
  shown=mix(shown,.7*share,blur);
  shade*=1.-blur;
  return vec4(((s.xy*2.-1.)*turn)*(1.-blur)*(shown+dent),mix(s.a,.5,blur),shown);
}
/** share: how much of the ground is under gravel. sun: where its light comes from. */
Gravel gravelAt(vec2 at,vec2 dx,vec2 dy,float share,float range,vec3 sun){
  // It stops at pieces of 40 cm: wider ones are rare, and a slope
  // full of them would look like slabs from the air.
  float pixel=sqrt(length(dx)*length(dy));
  float o=clamp(log2(max(1.,max(smallest*range/.12,pixel*${(bedTexels / (3 * bedMetres)).toFixed(5)}))),0.,1.8);
  float i=floor(o),f=o-i;
  float thick=min(share*1.9,.97);
  vec2 way=sun.xz/max(sun.y,.25)*.008;
  float near=0.,wide=0.;
  vec4 a=bedAt(at,dx,dy,i,thick*(1.-f),way*exp2(i),near),b=vec4(0.);
  if(f>.02)b=bedAt(at,dx,dy,i+1.,thick*f,way*exp2(i+1.),wide);
  // Close to the camera grit of a few millimetres fills the gaps.
  float close=(1.-smoothstep(.007,.019,pixel))*(1.-smoothstep(28.,36.,range));
  if(close>0.){
    float low=0.;
    vec4 c=bedAt(at,dx,dy,-2.,min(.9,.12+1.25*share)*close,way*.25,low);
    c.xy*=.7;
    near=max(near,.6*low);
    if(max(a.w,b.w)<.5&&c.w>b.w)b=c;
  }
  Gravel g;
  g.rockShare=max(a.w,b.w);
  // Blend overlapping edges instead of flipping the normal at a tie.
  float pick=smoothstep(-.18,.18,b.w-a.w);
  vec3 top=mix(a.xyz,b.xyz,pick);
  g.lean=top.xy+(1.-g.rockShare)*mix(b.xy,a.xy,pick);
  g.tone=top.z;
  g.shade=max(near,wide)*(1.-g.rockShare);
  return g;
}
/** Chips, and the dark joint at the foot, around the large stones here. */
vec2 strewnAt(vec2 at){
  vec2 q=(at-strewnFrame.xy)/strewnFrame.z;
  float edge=1.-smoothstep(.4,.5,max(abs(q.x),abs(q.y)));
  return texture2D(strewn,q+.5).rg*edge*strewnFrame.w;
}
/** Colour of the small stones here and their share of the ground. */
vec4 pebbledAt(vec2 at){
  vec2 q=(at-pebbledFrame.xy)/pebbledFrame.z;
  vec4 s=texture2D(pebbled,q+.5);
  s.a*=(1.-smoothstep(.42,.5,max(abs(q.x),abs(q.y))))*pebbledFrame.w;
  return s;
}
`

type Tile = { origin: [number, number, number]; stones: Float32Array; ranges?: Uint32Array }
/** Draw loose chips. A false result guarantees that the whole map is blank. */
export function strew(out: Uint8Array, tiles: Iterable<Tile>, east: number, south: number) {
  out.fill(0)
  let marked = false
  const scale = litterTexels / litterMetres
  for (const { origin, stones, ranges } of tiles) {
    for (let k = 0; k < stones.length; k += row) {
      const width = stones[k + 11]
      // Rows are sorted, so all that follow are smaller.
      if (width < 0.16) break
      // A road or a graded site can remove the triangles of a whole stone.
      if (ranges && !ranges[2 * (k / row) + 1]) continue
      const x = (origin[0] + stones[k] - east) * scale + litterTexels / 2 - 0.5,
        z = (origin[2] + stones[k + 2] - south) * scale + litterTexels / 2 - 0.5
      const foot = 0.5 * width * scale,
        reach = foot * 2.6 + 0.6
      if (x < -reach || z < -reach || x > litterTexels + reach || z > litterTexels + reach) continue
      marked = true
      const nx = stones[k + 12],
        nz = stones[k + 13]
      const most = Math.min(1, 0.45 + 0.4 * width)
      const j1 = Math.min(litterTexels - 1, Math.floor(z + reach)),
        i1 = Math.min(litterTexels - 1, Math.floor(x + reach))
      for (let j = Math.max(0, Math.ceil(z - reach)); j <= j1; j++)
        for (let i = Math.max(0, Math.ceil(x - reach)); i <= i1; i++) {
          const dx = i - x,
            dz = j - z
          // Loose pieces roll on, so they reach farther below a stone.
          const below = Math.max(0, dx * nx + dz * nz)
          const far = Math.hypot(dx, dz) - 1.1 * below
          const chips = most * Math.min(1, Math.max(0, (reach - far) / (reach - 0.7 * foot)))
          const joint = Math.min(1, Math.max(0, 1 - (far - 0.75 * foot) / (0.4 * foot + 0.7)))
          const at = 2 * (j * litterTexels + i)
          out[at] = Math.max(out[at], 255 * chips)
          out[at + 1] = Math.max(out[at + 1], 255 * joint * Math.min(1, foot))
        }
    }
  }
  return marked
}
