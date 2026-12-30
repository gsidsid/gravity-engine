import { at, child, draw, root, smooth, type P } from './exact.ts'
import { fallGLSL, falls } from './fall.ts'
import { grown, natives, organs } from './natives.ts'
import { palette } from './grow.ts'
import { heightOf, rivals } from './settle.ts'

// The roof of a forest beyond the last single trees. The ground shader looks
// into a relief of crowns along the line of sight, so far woods have height,
// gaps, edges and shade for a few lookups and no triangles.

/** Texels along one side of the relief, and metres each. */
export const roofSize = 1024
export const roofTexel = 0.75
const roofSpan = roofSize * roofTexel
/** Mean distance between crowns in metres. */
const pitch = 6.4
/** Metres that the relief is tall where its slopes are stored as they are. */
const tall = 12

/** Crowns side by side, with no seam at the borders. Red is height, green and
 * blue the slope, alpha the share of tree cover from which a crown stands. */
export function roof(seed: number) {
  const n = roofSize,
    cells = Math.round(roofSpan / pitch),
    step = n / cells
  const height = new Float32Array(n * n),
    rank = new Float32Array(n * n).fill(1),
    key = child(root(seed), 411)
  for (let j = 0; j < cells; j++)
    for (let i = 0; i < cells; i++) {
      const k = at(key, i, j)
      const x = (i + 0.08 + 0.84 * draw(k, 0)) * step,
        z = (j + 0.08 + 0.84 * draw(k, 1)) * step
      // A few old trees rise above many of middle age, and some are young.
      const age = draw(k, 2)
      const top = 0.34 + 0.4 * age + 0.26 * age ** 6
      const wide = (2.1 + 3.1 * top * (0.75 + 0.5 * draw(k, 3))) / roofTexel
      const own = 0.04 + 0.9 * draw(k, 4)
      const point = 0.9 + 0.9 * draw(k, 5),
        lobes = 3 + Math.floor(4 * draw(k, 6)),
        turned = 6.283 * draw(k, 7)
      const r = Math.ceil(wide * 1.25), cx = Math.floor(x), cz = Math.floor(z)
      const limit = 1.17 * wide, limit2 = limit * limit, rim = top * (1 - 0.72)
      for (let b = -r; b <= r; b++) {
        const v = cz + b, dz = v + 0.5 - z, row = ((v + n) % n) * n
        for (let a = -r; a <= r; a++) {
          const u = cx + a, dx = u + 0.5 - x, squared = dx * dx + dz * dz
          if (squared > limit2) continue
          const q = row + ((u + n) % n), off = Math.sqrt(squared)
          if (off >= limit || height[q] >= top) continue
          // The widest lobe's envelope runs from top to rim. Its power
          // can only reject a neighbour in that range. Always evaluate
          // the actual lobes and their softened edges for survivors.
          if (height[q] >= rim && top * (1 - 0.72 * (off / limit) ** point) <= height[q]) continue
          const reach = wide * (1 + 0.17 * Math.sin(lobes * Math.atan2(dz, dx) + turned))
          const d = off / reach
          if (d >= 1) continue
          const h = top * (1 - 0.72 * d ** point) * smooth((1 - d) / 0.16)
          if (h <= height[q]) continue
          height[q] = h
          rank[q] = own
        }
      }
    }
  const out = new Uint8Array(4 * n * n)
  const slope = (d: number) => 127.5 + (127.5 * Math.max(-3, Math.min(3, (d * tall) / (2 * roofTexel)))) / 3
  for (let j = 0, q = 0; j < n; j++)
    for (let i = 0; i < n; i++, q++) {
      const east = height[j * n + ((i + 1) % n)] - height[j * n + ((i + n - 1) % n)],
        south = height[((j + 1) % n) * n + i] - height[((j + n - 1) % n) * n + i]
      out[4 * q] = 255 * height[q]
      out[4 * q + 1] = slope(east)
      out[4 * q + 2] = slope(south)
      out[4 * q + 3] = 255 * rank[q]
    }
  return out
}

/** Steps of moisture and of warmth in the table of tints, and its warmth in K. */
export const tints = 32
/** In leaf, in autumn colour and bare. */
export const seasons = 3
/** Grey-brown twigs with the shade between them. */
const twigs: P = [0.115, 0.095, 0.078]
const cold = 236,
  hot = 324
/** `kindFoliage` of kinds.ts. */
function foliage(species: number): P {
  const s = natives[species]
  if (species < grown) return [[0.053, 0.08, 0.042], [0.053, 0.08, 0.042], [0.127, 0.123, 0.038], [0.131, 0.145, 0.042]][species] as P
  const own = palette(s.genome, child(s.key, 998)).leaf,
    cone = s.form === 'boughs' && s.leaf === organs.needles && s.genome.apical > 0.7
  const c = s.tree && !cone ? own.map((v, k) => v * [0.84, 0.84, 0.76][k]) : own
  if (s.give < 0.05) return c.map((v) => v * 0.9) as P
  const gray = 0.25 * c[0] + 0.6 * c[1] + 0.15 * c[2]
  return c.map((v) => 0.8 * (gray + 0.86 * (v - gray))) as P
}
/** What grows where: the kind that does best on the left half, all others by
 * how well they do on the right. Colour as its root, alpha as metres of
 * height over 40. The same again in the colours of autumn, and then for trees
 * that stand bare, with the share of the crowns that is left in alpha. */
export function climates() {
  const out = new Uint8Array(8 * seasons * tints * tints)
  const looks = natives.map((_, s) => foliage(s)),
    golden = natives.map((t, s): P => {
      if (!falls[s]) return looks[s]
      if (s < grown) return s === 2 ? [0.29, 0.18, 0.05] : [0.31, 0.24, 0.06]
      return palette(t.genome, child(t.key, 998)).old.map((v) => 0.77 * v) as P
    }),
    bare = natives.map((_, s): P => (falls[s] ? twigs : looks[s]))
  for (let j = 0; j < tints; j++)
    for (let i = 0; i < tints; i++) {
      const place = { kelvin: cold + ((hot - cold) * (j + 0.5)) / tints, moist: (i + 0.5) / tints, rock: 0.2, slope: 0.15, shade: 0 }
      let list = rivals(place, 'tall')
      // Where no kind of the table does well, scatter.ts plants the first ones.
      if (!list.length) list = [1, 0].map((species) => ({ species, well: 1, lead: 0 }))
      const put = (kinds: typeof list, half: number) => {
        let all = 0,
          h = 0,
          left = 0
        const c = [0, 0, 0],
          gold = [0, 0, 0],
          wood = [0, 0, 0]
        for (const { species, well } of kinds) {
          all += well
          left += well * (falls[species] ? 0.4 : 1)
          for (let e = 0; e < 3; e++) {
            c[e] += well * looks[species][e]
            gold[e] += well * golden[species][e]
            wood[e] += well * (falls[species] ? 0.4 : 1) * bare[species][e]
          }
          h += well * (species < grown ? 14 : heightOf(species, 0.7, 1, 0, 0))
        }
        ;[c, gold, wood].forEach((hue, season) => {
          const q = 4 * (j * 2 * seasons * tints + (2 * season + half) * tints + i)
          hue.forEach((v, e) => (out[q + e] = 255 * Math.sqrt(Math.min(1, v / (season > 1 ? left : all)))))
          out[q + 3] = 255 * (season > 1 ? left / all : Math.min(1, h / all / 40))
        })
      }
      put(list.slice(0, 1), 0)
      put(list.length > 1 ? list.slice(1) : list, 1)
    }
  return out
}

/** Needs `sat`. */
export const forestGLSL = `${fallGLSL}
uniform sampler2D forest,forestKinds;
struct Roof{float cover;vec3 hue;vec3 slope;float depth;float shade;vec2 reach;};
/** half_: 0 or 1, and 2 more for autumn, 4 for bare trees. */
vec4 forestKind(vec2 climate,float half_){
  vec2 q=clamp(vec2(climate.x,(climate.y-${cold}.)/${hot - cold}.),${(0.5 / tints).toFixed(5)},${(1 - 0.5 / tints).toFixed(5)});
  vec4 t=textureLod(forestKinds,vec2((q.x+half_)*${(0.5 / 3).toFixed(6)},q.y),0.);
  t.rgb*=t.rgb;
  return t;
}
/** Looks from point p on ground with normal n towards the eye. The wood stands
 * on a share \`cover\` of it, and \`mottle\` is slow noise from 0 to 1. */
Roof forestRoof(vec2 p,vec2 dx,vec2 dy,vec3 n,vec3 v,vec3 sun,float cover,vec3 mottle,vec2 climate,float stage){
  Roof o=Roof(0.,vec3(0.),vec3(0.),1.,0.,vec2(0.));
  // Bent rows, so that the relief never repeats in step.
  vec2 at=(p+31.*sin(p.yx*vec2(.0041,.0047)+1.3*sin(p*.0013)))/${roofSpan.toFixed(1)};
  dx/=${roofSpan.toFixed(1)};dy/=${roofSpan.toFixed(1)};
  // Stands of one age, and glades between them.
  const mat2 across=mat2(.8,.6,-.6,.8);
  vec4 stand=textureGrad(forest,across*at*.107,across*dx*.107,across*dy*.107);
  cover=sat(cover*1.3+.75*(stand.r-.42)*smoothstep(0.,.3,cover)+.45*(mottle.z-.5)*(1.-.5*cover)-.05);
  if(cover<.02)return o;
  vec4 most=forestKind(climate,0.),rest=forestKind(climate,1.);
  most.a*=40.;rest.a*=40.;
  float other=smoothstep(.35,.75,stand.a+.7*(mottle.x-.5));
  float top=mix(most.a,rest.a,other)*(.62+.8*stand.r)*(.6+.4*cover);
  // Height gained over the slope for every metre towards the eye and the sun.
  vec2 lean=v.xz*top/max(.24,dot(n,v)/n.y),beam=sun.xz*top/max(.2,dot(n,sun)/n.y);
  // A pixel over several crowns holds the share of them that stand.
  float far=max(dot(dx,dx),dot(dy,dy)),low=min(dot(dx,dx),dot(dy,dy));
  float wide=sqrt(sqrt(far*low))*${roofSpan.toFixed(1)};
  float lod=max(0.,.5*log2(min(far,9.*low)+1e-14)+${Math.log2(roofSize).toFixed(1)});
  float blur=mix(.03,.5,smoothstep(1.2,7.,wide));
#define FOREST(q) vec4 t=textureLod(forest,q,lod);float there=smoothstep(t.a-blur,t.a+blur,cover),h=t.r*there;
  // Short steps along a flat line of sight, or it jumps over whole crowns.
  // Every pixel starts a little apart, and the frames average that.
  float pace=clamp(mix(2.6,9.,blur*2.)/length(lean),.06,.34);
  float z=1.-.5*pace*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),last=1.,over=0.,hit=0.;
  lean/=${roofSpan.toFixed(1)};beam/=${roofSpan.toFixed(1)};
  vec4 seen=vec4(0.);
  for(int i=0;i<17&&z>-.02;i++){
    FOREST(at+lean*z)
    if(h>=z){
      float a=h-z;
      z=mix(z,last,a/max(1e-4,a+over));
      hit=there;seen=t;break;
    }
    over=z-h;last=z;z-=pace;
  }
  vec2 foot=at;
  if(hit>0.){
    foot=at+lean*z;
    // Displacement from the ground towards the crown, in chart metres.
    // The pattern warp in 'at' belongs to the crown relief alone.
    o.reach=lean*max(z,0.)*${roofSpan.toFixed(1)};
    o.cover=hit;
    o.slope=vec3(seen.g-.5,0.,seen.b-.5)*6.*top/${tall}.;
    o.depth=mix(z,.55,smoothstep(.1,.5,blur));
    // Light falls to the foot of a tree that stands alone.
    o.depth=mix(o.depth,max(o.depth,.3+.6*sat(z/max(.05,seen.r))),1.-smoothstep(.2,.8,cover));
    float own=fract(seen.a*37.3),shift=fract(seen.a*11.9);
    vec3 a=most.rgb,b=rest.rgb;
    float kind=smoothstep(.42,.58,other+.6*(own-.5)*(1.-blur));
    if(stage>0.){
      // As single trees turn and drop their leaves, or the mean of many.
      float turn=mix(fallAt(stage,own),sat(1.3*stage-.15),blur),gold=smoothstep(0.,.4,turn),gone=fallBare(turn);
      vec4 a2=forestKind(climate,4.),b2=forestKind(climate,5.);
      a=mix(mix(a,forestKind(climate,2.).rgb,gold),a2.rgb,gone);
      b=mix(mix(b,forestKind(climate,3.).rgb,gold),b2.rgb,gone);
      // Through bare crowns the floor of the wood shows.
      o.cover*=mix(1.,mix(a2.a,b2.a,kind),gone);
    }
    o.hue=mix(a,b,kind)*mix(.76+.48*own,1.,2.*blur)*mix(vec3(1.),vec3(1.1,1.03,.86),shift*(1.-blur)+.5*blur);
    o.hue*=.84+.32*stand.a;
    // From high up no crown shows, and the groups they stand in make the relief.
    float group=smoothstep(.08,.45,blur);
    o.hue*=mix(1.,.82+.5*stand.r,group);
    o.slope.xz=mix(o.slope.xz,((stand.gb-.5)*across)*1.6,group);
  }else z=0.;
  // Crowns towards the sun shade this place, near ones more sharply.
  for(int i=1;i<3&&blur<.4;i++){
    float up=float(i*i)*.09+.03;
    FOREST(foot+beam*up)
    o.shade=max(o.shade,smoothstep(0.,.1+.18*float(i),h-z-up));
  }
  // Crowns below a pixel still shade each other. Light that passes through
  // their leaves makes up for part of it, as it does in the single trees.
  o.shade=max(o.shade,.42*hit*smoothstep(.03,.25,blur));
  return o;
}
`
