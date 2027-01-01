import { at, child, clamp, draw, mix, rise, root, smooth, type P } from './exact.ts'
import { falls } from './fall.ts'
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
/** Linear mean colour and remaining crown cover for the orbital survey.
 * Use forestLight's seasonal rows at up to 512 knots once per survey.
 * The woodland map still places each stand and masks the open ground. */
export function surveyTint(
  { climate, state }: { climate: Float32Array; state: Float32Array },
  table: Uint8Array,
  summer: number,
): [number, number, number, number] {
  const step = Math.max(1, Math.ceil(climate.length / (4 * 512)))
  const colour: P = [0, 0, 0]
  let trees = 0, live = 0
  const cell = (v: number) => clamp(Math.floor(tints * v), 0, tints - 1)
  const row = 4 * tints
  const linear = (i: number) => (table[i] / 255) ** 2
  for (let k = 4 * Math.floor(step / 2); k < climate.length; k += 4 * step) {
    const woods = climate[k + 3]
    if (woods <= .008) continue
    const warm = climate[k + 2], year = state[k + 3] < .004 ? warm : 200 + 127.5 * state[k + 3]
    const mild = warm - .5 * Math.max(0, warm - year - 8)
    const now = mix(year, warm, summer)
    const autumn = rise(282 - now, 0, 9) * rise(warm - now, 0, 6)
    const falling = rise(autumn, .02, .48), bare = rise(autumn, .37, .94)
    const start = 4 * cell(climate[k]) + 2 * seasons * row * cell((mild - cold) / (hot - cold))
    for (let i = start; i <= start + row; i += row) {
      const weight = woods * mix(1, table[i + 4 * row + 3] / 255, bare)
      trees += woods
      live += weight
      for (let c = 0; c < 3; c++) {
        const j = i + c
        const leaf = mix(linear(j), linear(j + 2 * row), falling)
        colour[c] += weight * mix(leaf, linear(j + 4 * row), bare)
      }
    }
  }
  return live ? [.75 * colour[0] / live, .88 * colour[1] / live, .81 * colour[2] / live, live / trees] : [0, 0, 0, 0]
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
