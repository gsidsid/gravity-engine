import { row } from './rubble.ts'

// Stones too small to be triangles are a picture in the ground: grit and
// gravel up to 9 cm. Loose rock says how thick it lies, and chips gather
// around and below every large stone.

/** Texels and metres along one side of the picture before it repeats. */
export const bedTexels = 512
const bedMetres = 2.56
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
  // Every size covers as much ground as the next. The largest lie on top.
  for (let width = 0.014; width < 0.09; width *= 1.32) {
    const count = Math.round((0.17 * bedMetres * bedMetres) / (width * width))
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
      const rank = 0.12 + 0.88 * draw() ** (0.7 + 12 * width)
      const tone = draw(),
        tilt = [0.5 * (draw() - 0.5), 0.5 * (draw() - 0.5)]
      const c = Math.cos(turn),
        s = Math.sin(turn),
        reach = Math.ceil(half * 1.05)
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
          out[at] = 128 + 127 * Math.max(-1, Math.min(1, gx))
          out[at + 1] = 128 + 127 * Math.max(-1, Math.min(1, gz))
          out[at + 2] = 255 * rank
          out[at + 3] = 255 * (0.12 + 0.6 * tone + 0.28 * Math.min(1, inside * 3))
        }
    }
  }
  return out
}

/** For the ground: `thick` is the share of the finest gravel that shows. */
export const gravelShader = `
uniform sampler2D gravel,strewn;
uniform vec4 strewnFrame;
struct Gravel{float cover,tone;vec2 lean;};
Gravel gravelAt(vec2 at,vec2 dx,vec2 dy,float thick){
  const float k=${(1 / bedMetres).toFixed(6)};
  vec4 a=textureGrad(gravel,at*k,dx*k,dy*k);
  // A second bed, turned and wider, so that no pattern repeats.
  mat2 turn=mat2(.515,.857,-.857,.515);
  vec2 b2=turn*at*k*.61+.37;
  vec4 b=textureGrad(gravel,b2,turn*dx*k*.61,turn*dy*k*.61);
  float blur=clamp(log2(max(length(dx),length(dy))*${(bedTexels / bedMetres).toFixed(1)})*.4,0.,1.);
  float least=1.-thick;
  vec2 shown=smoothstep(vec2(least-.02),vec2(least+.03),vec2(a.b,b.b-.12));
  // From afar each pixel holds many stones and shows their share.
  shown=mix(shown,vec2(.55*thick,.35*thick),blur);
  Gravel g;
  g.cover=max(shown.x,shown.y);
  vec4 top=mix(a,b,shown.y);
  g.lean=(mix(a.xy*2.-1.,(b.xy*2.-1.)*turn,shown.y))*(1.-blur)*g.cover;
  g.tone=mix(top.a,.5,blur);
  return g;
}
/** Chips, and the dark joint at the foot, around the large stones here. */
vec2 strewnAt(vec2 at){
  vec2 q=(at-strewnFrame.xy)/strewnFrame.z;
  float edge=1.-smoothstep(.4,.5,max(abs(q.x),abs(q.y)));
  return texture2D(strewn,q+.5).rg*edge*strewnFrame.w;
}
`

type Tile = { origin: [number, number, number]; stones: Float32Array }
/** Draw the litter of the stones in some tiles around a point. */
export function strew(out: Uint8Array, tiles: Iterable<Tile>, east: number, south: number) {
  out.fill(0)
  const scale = litterTexels / litterMetres
  for (const { origin, stones } of tiles) {
    for (let k = 0; k < stones.length; k += row) {
      const width = stones[k + 11]
      // Rows are sorted, so all that follow are smaller.
      if (width < 0.22) break
      const x = (origin[0] + stones[k] - east) * scale + litterTexels / 2 - 0.5,
        z = (origin[2] + stones[k + 2] - south) * scale + litterTexels / 2 - 0.5
      const foot = 0.5 * width * scale,
        reach = foot * 2.6 + 0.6
      if (x < -reach || z < -reach || x > litterTexels + reach || z > litterTexels + reach) continue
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
}
