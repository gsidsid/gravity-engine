import {
  at,
  child,
  clamp,
  cos,
  exp,
  mix,
  noise,
  pow,
  rise,
  sin,
  TAU,
  type Key,
  type P,
} from './exact.ts'
import { bell, draw } from './swift.ts'
import { flora, founder, individual, regional, type Genome, type Species } from './genome.ts'
import { founders } from './founders.ts'
import { grow, palette, skin } from './grow.ts'
import { chartAt } from './swardChart.ts'
import { patches, patchNoise as fractal } from './swardPatch.ts'
import type { Place } from './matter.ts'
import type { Tone } from './world.ts'

// The living skin of the ground: grass and moss, one blade at a time. What
// grows where follows from heat, moisture, soil, light and slope through the
// same law as the trees. Every tuft, blade and moss leaf is addressed by the
// square of ground it stands on, so tiles can be sown in any order.

/** What the ground cover needs to know about a point. */
export type Spot = Pick<
  Place,
  | 'height'
  | 'slope'
  | 'sx'
  | 'sz'
  | 'kelvin'
  | 'moist'
  | 'soil'
  | 'light'
  | 'frozen'
  | 'pool'
  | 'sand'
  | 'fresh'
> & {
  /** Share of the ground that is loose stone or bare rock. */
  stone: number
  /** Share of the grains fine enough to stick and crack. */
  clay: number
  /** Leaves and wood that come down, as a share of a closed forest's fall. */
  shed: number
  /** Trodden, driven on or scoured: 0 none to 1 always. */
  worn: number
  /** Colour of the bare ground when dry. */
  tone: Tone
  /** Grass that a dry season turned to straw: 0 none, 1 all. See `land/sere.ts`. */
  sere?: number
}
export type Land = (x: number, z: number) => Spot

/** Mosses are plants without roots: they drink through their leaves, live on
 * a skin of soil or none, and leave the light to others. */
const moss = founder({
  height_m: 0.03,
  stout: 0.012,
  units: 6,
  stems: 40,
  leaf_m: 0.0034,
  leaves: 5,
  lean: 1.0,
  slim: 0.17,
  widest: 0.3,
  tip: 1.3,
  curl: 0.3,
  fold: 0.3,
  green: 0.12,
  dark: 0.12,
  turned: 0.6,
  warm_k: 281,
  width_k: 20,
  wet: 0.72,
  shade: 0.98,
  root_m: 0.01,
  wood: 0.05,
})
/** Low plants that creep among grass and spread by runners. */
const creeper = founder({
  height_m: 0.06,
  stout: 0.012,
  units: 4,
  stems: 7,
  splay: 1.15,
  bare: 0.3,
  reach: 0.4,
  orders: 0,
  up: 0.75,
  seek: 0.6,
  kink: 0.25,
  weep: 0.05,
  leaf_m: 0.021,
  leaves: 1.2,
  lean: 1.15,
  slim: 0.4,
  widest: 0.62,
  tip: 0.5,
  heart: 0.35,
  leaflets: 3,
  fan: 1,
  fold: 0.2,
  curl: 0.1,
  green: 0.45,
  dark: 0.45,
  bloom: 0.1,
  petals: 9,
  petal_m: 0.005,
  hue: 0.95,
  warm_k: 283,
  width_k: 11,
  wet: 0.5,
  shade: 0.3,
  root_m: 0.05,
  wood: 0.1,
})
/** Leaves pressed to the ground around one root, out of reach of grazing. */
const rosette = founder({
  height_m: 0.035,
  stout: 0.05,
  units: 4,
  stems: 1,
  splay: 0.1,
  bare: 0,
  whorl: 0.1,
  reach: 0.05,
  orders: 0,
  up: 0.3,
  leaf_m: 0.085,
  leaves: 2.6,
  lean: 1.25,
  slim: 0.2,
  widest: 0.62,
  tip: 0.7,
  lobes: 3,
  cut: 0.25,
  teeth: 6,
  bite: 0.05,
  fold: 0.18,
  curl: 0.35,
  ripple: 0.12,
  green: 0.4,
  dark: 0.35,
  turned: 0.6,
  warm_k: 283,
  width_k: 12,
  wet: 0.42,
  shade: 0.35,
  root_m: 0.08,
  wood: 0.1,
})
export type Turf = {
  key: Key
  grasses: Species[]
  mosses: Species[]
  herbs: Species[]
  hold: Map<Species, Map<number, Hold>>
}
type Hold = { g: Genome; fresh: P; old: P; full: boolean }
export function turf(key: Key, allow: readonly string[] = ['grass', 'herb', 'creeper', 'moss']): Turf {
  const line = (name: string, g: Genome, genera: number, each: number, kin = 61) =>
    allow.includes(name) ? flora(child(key, kin), { [name]: g }, [name], genera, each) : []
  // Grasses of hot plains are a line of their own, where those of cool
  // meadows wither.
  const savanna = { ...founders.grass, warm_k: 304, width_k: 13, wet: 0.28, turned: 0.85 }
  return {
    key: child(key, 62),
    grasses: [...line('grass', founders.grass, 3, 3), ...line('grass', savanna, 1, 3, 63)],
    herbs: [...line('herb', rosette, 2, 3), ...line('creeper', creeper, 1, 3)],
    mosses: line('moss', moss, 2, 2),
    hold: new Map(),
  }
}
/** Genes of a species in this neighbourhood. They change over hundreds of
 * metres, so one copy serves 16 m of ground. */
const traits = new WeakMap<Species, ReturnType<typeof regional>>()
function local(t: Turf, s: Species, x: number, z: number, full = false): Hold {
  const i = Math.floor(x / 16),
    j = Math.floor(z / 16)
  let mine = t.hold.get(s)
  if (!mine) t.hold.set(s, (mine = new Map()))
  const place = i * 4194304 + j
  let h = mine.get(place)
  if (!h) {
    let sample = traits.get(s)
    if (!sample) {
      // These drive the grass blade and moss shapes, the canopy and the
      // leaf colours in palette(). A grown herb also needs its other traits.
      sample = regional(s, child(s.key, 999), [
        'turned', 'height_m', 'stems', 'leaf_m', 'slim', 'bloom', 'splay', 'curl', 'weep',
        'fold', 'dark', 'green', 'hairy', 'pigment',
      ])
      traits.set(s, sample)
    }
    const g = sample((i + 0.5) * 16, (j + 0.5) * 16)
    const c = palette(g, child(s.key, 998))
    h = { g, fresh: c.leaf, old: c.old, full: false }
    if (mine.size > 400) mine.clear()
    mine.set(place, h)
  }
  if (full && !h.full) {
    h.g = individual(s, child(s.key, 999), (i + 0.5) * 16, (j + 0.5) * 16)
    h.full = true
  }
  return h
}

/** Who holds the ground at a point. Neighbours of one species keep together,
 * since they spread by roots and seed, so each has patches of many sizes. */
export type Stand = {
  grass: number[]
  grassy: number
  fit: number
  moss: number[]
  mossy: number
  herb: number[]
  herby: number
}
export function stand(t: Turf, s: Spot, x: number, z: number, wet = damp(t, x, z)): Stand {
  const grass = grassAt(t, s, x, z, wet)
  return { ...grass, ...herbAt(t, s, x, z, grass.grassy), ...mossAt(t, s, x, z, grass.grassy) }
}
/** Share of the soil that grass, moss and herbs hide at a point. */
export function hides(t: Turf, s: Spot, x: number, z: number) {
  const { grassy, mossy, herby } = stand(t, s, x, z)
  return 1 - (1 - 0.8 * clamp(grassy)) * (1 - clamp(mossy)) * (1 - 0.5 * clamp(herby))
}
const patch = (k: Key, x: number, z: number, m: number) =>
  fractal(child(k, 77), x / m, 0.4, z / m, 3, 0.62)
/** What stones, wear and fallen leaves leave of the ground. Leaves smother
 * what is short, and trees drink first. */
const room = (s: Spot) =>
  (1 - 0.9 * s.stone) * (1 - 0.85 * s.worn) * (1 - 0.8 * rise(s.shed, 0.25, 0.9))
function grassAt(t: Turf, s: Spot, x: number, z: number, held = damp(t, x, z)) {
  const gaps = rise(s.moist + 0.5 * held, -0.06, 0.3)
  let grassy = 0
  const grass = patches(t.grasses, s, x, z, 1.9, 3.4)
  for (const weight of grass) grassy += weight
  // What the place could bear, and what stands there now.
  const fit = clamp(1.25 * (1 - exp(-1.9 * grassy))) * room(s)
  // Where summers are short, thin sedge stands in wet hollows, and moss and
  // lichen have the rest.
  const warm = rise(s.kelvin, 273, 285)
  let sedge = 1
  if (warm < 1 && fit > 0) {
    const wet = s.moist + 0.7 * held + 0.35 * patch(child(t.key, 21), x, z, 3.1)
    sedge = mix(0.02 + 0.6 * rise(wet, 0.62, 1.05), 1, warm)
  }
  return { grass, grassy: fit * gaps * sedge, fit }
}
function herbAt(t: Turf, s: Spot, x: number, z: number, cover: number) {
  let herby = 0
  const herb = patches(t.herbs, s, x, z, 1.1, 4)
  for (const weight of herb) herby += weight
  return { herb, herby: clamp(0.9 * herby) * room(s) * (0.3 + 0.7 * cover) }
}
function mossAt(t: Turf, s: Spot, x: number, z: number, cover: number) {
  let mossy = 0
  const wetter = { ...s, soil: Math.max(s.soil, 0.02), slope: s.slope * 0.4 }
  const moss = patches(t.mosses, wetter, x, z, 0.7, 3)
  for (const weight of moss) mossy += weight
  return {
    moss,
    // Moss takes what taller plants and litter leave open.
    mossy:
      clamp(1 - exp(-1.6 * mossy)) *
      (1 - 0.75 * cover) *
      (1 - 0.7 * s.worn) *
      (1 - 0.7 * rise(s.shed, 0.4, 1)),
  }
}
/** Pockets that hold more water and dung than the ground around them. */
const damp = (t: Turf, x: number, z: number) =>
  fractal(child(t.key, 3), x / 0.33, 0, z / 0.33, 3) +
  0.6 * fractal(child(t.key, 4), x / 2.7, 0.4, z / 2.7, 3)
function pick(shares: readonly number[], u: number) {
  let sum = 0
  for (const v of shares) sum += v
  let left = u * sum
  for (let i = 0; i < shares.length; i++) if ((left -= shares[i]) < 0) return i
  return shares.length - 1
}

/** Moss grows as cushions that swell where they started first. Height of the
 * living surface above the soil, 0 where there is none. */
export function cushion(t: Turf, mossy: number, x: number, z: number) {
  if (mossy < 0.03) return 0
  const k = child(t.key, 8)
  const edge =
    mossy * 1.25 + 0.55 * noise(k, x / 0.09, 0.5, z / 0.09) + 0.3 * noise(k, x / 0.031, 3.5, z / 0.031)
  const here = rise(edge, 0.42, 0.6)
  if (here <= 0) return 0
  // Pillows run into each other, and each is lumpy itself.
  const c = 0.075
  let top = 0
  const u = (x + 0.02 * noise(k, x / 0.035, 6.1, z / 0.035)) / c - 0.5,
    v = (z + 0.02 * noise(k, x / 0.035, 9.4, z / 0.035)) / c - 0.5
  const i = Math.floor(u),
    j = Math.floor(v)
  for (let a = 0; a < 2; a++)
    for (let b = 0; b < 2; b++) {
      const q = at(k, i + a, j + b)
      const dx = i + a + draw(q, 0) - u - 0.5,
        dz = j + b + draw(q, 1) - v - 0.5
      const r = 0.28 + 0.22 * draw(q, 2)
      const d = 1 - (dx * dx + dz * dz) / (r * r)
      if (d > 0) top += r * c * 0.75 * d * (0.3 + 0.7 * draw(q, 3))
    }
  const lumps = 0.008 * fractal(child(k, 5), x / 0.022, 0.6, z / 0.022, 3)
  return Math.max(0.0006, here * (0.0045 + (top + lumps) * rise(edge, 0.45, 0.9)))
}

/** One blade. Angles in radians, lengths in metres. */
export type Leaf = {
  x: number
  y: number
  z: number
  /** Direction it leans to, and how far from upright at its foot. */
  way: number
  lean: number
  /** Turn towards the ground, and sideways, from foot to tip. */
  bend: number
  veer: number
  /** A break: where, and by how much it folds over. */
  snap: number
  drop: number
  twist: number
  length: number
  width: number
  /** 0 flat to 1 folded along the middle. */
  fold: number
  /** 0 leaf, 1 flowering stem, 2 scale or chip that is widest in the middle. */
  kind: number
  fresh: P
  old: P
  /** 0 green, 1 dead. Blades die from the tip down. */
  age: number
  /** Order in which blades give way as the view moves off, 0 stays longest. */
  rank: number
  own: number
}

export const tuft = 1 / 16
export const shoot = 1 / 288

/** Share of blades kept where the smallest visible length is `fine`. What
 * stays grows wider by the same factor, so the ground stays as covered. Far
 * off the last ones thin out and `canopy` alone is left. */
export const kept = (width: number, fine: number) =>
  clamp((width * 1.6) / Math.max(1e-9, fine), 0.012, 1) * (1 - rise(fine, 0.018, 0.045))

export type Surface = (x: number, z: number) => number
/** Share of a full growing season: 0 where a summer day stays at freezing. */
const summer = (s: Spot) => rise(s.kelvin, 269, 288)
/** Keeps a size below `most`, however far a line has drifted. */
const lowly = (v: number, most: number) =>
  v < most * 0.6 ? v : most * (1 - 0.4 * exp((0.6 - v / most) / 0.4))
/** The longest blades that a summer has time for. */
const tallest = (s: Spot) => mix(0.12, 1.4, pow(summer(s), 2))
const broadest = (s: Spot) => mix(0.0018, 0.008, summer(s))
/** Plants of short summers are olive, and turn ochre and red as they wither. */
const wan = (c: P, season: number, turn: number): P => [
  c[0] * mix(1.9 + 1.3 * turn, 1, season),
  c[1] * mix(0.95 - 0.12 * turn, 1, season),
  c[2] * mix(0.5, 1, season),
]
const turning = (t: Turf, x: number, z: number) =>
  rise(fractal(child(t.key, 13), x / 7.1, 0, z / 7.1, 4), -0.12, 0.3)
/** How grass fares at a point: its growth, its thirst and its food. */
function mood(t: Turf, s: Spot, x: number, z: number, wet = damp(t, x, z)) {
  // Where a summer day stays cold, blades have weeks to grow and wither early.
  const season = summer(s)
  // A warm summer with little water leaves grass standing as straw. It shot up on
  // the rain of spring before, except where even that is missing.
  const sere = s.sere ?? 0
  const change = 1.6 * sere * (1 - sere)
  const parched = clamp(
    sere - 0.6 * wet + (change ? change * fractal(child(t.key, 14), x / 9.3, 0, z / 9.3, 3) : 0),
  )
  // Where nothing grazes or treads it and the soil is deep, grass grows up to the
  // hip. It stands in drifts, with short turf between them.
  // The lowest soil, light or water band has no meadow term.
  const drift =
    s.soil <= 0.12 || s.moist <= 0.2 || s.light <= 0.3 || !season || s.stone >= 0.4 || s.worn >= 0.3
      ? 0
      : rise(fractal(child(t.key, 15), x / 23, 0, z / 23, 3), -0.3, 0.12)
  return {
    parched,
    meadow:
      drift *
      rise(s.soil, 0.12, 0.6) *
      rise(s.moist, 0.2, 0.42) *
      rise(s.light, 0.3, 0.7) *
      season *
      (1 - rise(s.stone, 0.05, 0.4)) *
      (1 - rise(s.worn, 0, 0.3)),
    vigour:
      clamp(
        0.1 + 0.8 * rise(s.moist, 0.1, 0.7) + 1.15 * wet + 0.45 * parched * rise(s.moist, 0.24, 0.42),
      ) *
      (1 - 0.6 * s.worn) *
      mix(0.12, 1, season),
    thirst: clamp(
      1.05 -
        1.5 * s.moist -
        0.7 * wet +
        0.75 * (1 - season) +
        0.85 * parched +
        0.5 * fractal(child(t.key, 6), x / 1.7, 0, z / 1.7, 3),
    ),
    // Tussocks, hollows and humps: growth differs over metres as well.
    tall: clamp(1 + 1.3 * fractal(child(t.key, 11), x / 2.9, 0, z / 2.9, 3), 0.45, 1.6),
    rich: 0.5 + 0.5 * noise(child(t.key, 7), x / 2.3, 0, z / 2.3),
  }
}
const lengthOf = (
  g: Pick<Genome, 'height_m'>,
  how: { vigour: number; tall: number; meadow: number },
  s: Spot,
  top = tallest(s),
) =>
  lowly(
    0.75 * how.tall * g.height_m * mix(0.22, 1, how.vigour * how.vigour) * (1 + 1.5 * how.meadow),
    top,
  )
/** Share of a tuft that stands dead. Some kinds keep green for long, but not
 * through a whole dry summer. */
const withered = (how: { thirst: number; parched: number }, turned: number) =>
  how.thirst * mix(0.45 + 0.55 * turned, 0.95, 0.75 * how.parched)
/** Share of the blades of a standing tuft that are dead. */
const deadOf = (dry: number, parched: number) => 0.08 + 0.42 * dry + 0.42 * parched
const straw: P = [0.56, 0.44, 0.26]
/** What is still alive in a dry summer has lost most of its green. */
const pale: P = [0.36, 0.33, 0.13]
const greens = (h: Pick<Hold, 'fresh'>, how: { rich: number; parched: number }): P => [
  mix(h.fresh[0] * mix(1.08, 0.7, how.rich), pale[0], 0.7 * how.parched),
  mix(h.fresh[1] * mix(1.16, 0.98, how.rich), pale[1], 0.7 * how.parched),
  mix(h.fresh[2] * mix(0.9, 1.1, how.rich), pale[2], 0.7 * how.parched),
]
/** Dead blades on one tuft's square. */
const thatch = (who: { grassy: number; fit: number }, dry: number, s: Spot, scatter: number) =>
  who.grassy * 5 +
  75 * who.fit * dry * rise(who.grassy + 0.25 + 0.9 * scatter, 0.05, 0.6) * (1 - 0.5 * s.worn)

/** The same ground cover where single blades are too small to see: its mean
 * colour from above, how much of the ground it hides and how high it stands.
 * It reads the very fields that place the blades, so nothing jumps when the
 * view moves off. Average it over what one pixel or texel sees. Shares below follow from areas: blades times their size. */
export function canopy(
  t: Turf,
  s: Spot,
  soil: Tone,
  x: number,
  z: number,
  /** Leaves that fell on the moss and under the grass, over the tone so far. */
  strew?: (below: Tone) => P,
): { tone: P; shade: P; hides: number; height: number; moss: number } {
  const wet = damp(t, x, z)
  const who = stand(t, s, x, z, wet)
  // Only an empty species list with zero carrying capacity makes both
  // leaves and thatch vanish. A short or shadowed sward can still tint
  // the ground. Keep moss, litter and herbs independent of that decision.
  const empty = who.fit === 0 && Object.is(who.grassy, 0) && who.grass.every(v => v === 0)
  const how = t.grasses.length && !empty ? mood(t, s, x, z, wet) : undefined
  const tone: P = [soil[0], soil[1], soil[2]]
  const lay = (c: readonly number[], share: number) => {
    for (let k = 0; k < 3; k++) tone[k] = mix(tone[k], c[k], share)
  }
  const season = summer(s)
  const turn = season === 1 ? 0 : turning(t, x, z)
  const place = chartAt(t, x, z)
  // Mean over the edge of a cushion, which `cushion` draws sharp.
  const moss = t.mosses.length ? rise(who.mossy * 1.25, 0.3, 0.72) : 0
  if (moss > 0)
    lay(
      blend(place.moss, who.moss, (h) =>
        wan([h.fresh[0] * 0.78, h.fresh[1] * 0.72, h.fresh[2] * 0.5], season, turn),
      ),
      moss * 0.85,
    )
  if (strew) {
    const over = strew(tone)
    tone[0] = over[0]
    tone[1] = over[1]
    tone[2] = over[2]
  }
  let height = 0,
    hides = 0,
    deep = 0.12 * moss
  if (how) {
    const { vigour } = how
    const top = tallest(s), broad = broadest(s)
    let turned = 0,
      stems = 0,
      long = 0,
      wide = 0,
      sum = 1e-9
    const green: P = [0, 0, 0]
    for (let i = 0; i < who.grass.length; i++) {
      if (!who.grass[i]) continue
      const g = place.grass(i),
        w = who.grass[i]
      sum += w
      turned += w * g.turned
      stems += w * clamp(g.stems * (0.35 + 0.65 * vigour) * 0.95, 5, 34)
      long += w * lengthOf(g, how, s, top)
      wide += w * clamp(2 * g.slim * g.leaf_m * mix(0.45, 0.85, vigour), 0.0013, broad)
      const live = wan(greens(g, how), season, turn)
      for (let k = 0; k < 3; k++) green[k] += live[k] * w
    }
    turned /= sum
    stems /= sum
    long /= sum
    wide /= sum
    const dry = withered(how, turned)
    const area = 1 / (tuft * tuft)
    const flat =
      1 -
      exp(
        -thatch(who, dry, s, patchy(t, x, z)) *
          area *
          (0.41 * long + 0.012) *
          Math.max(0.0016, wide) *
          0.72,
      )
    lay([straw[0] * 0.55, straw[1] * 0.54, straw[2] * 0.52], flat)
    const leaves = 1 - exp(-who.grassy * stems * area * 0.85 * long * wide * 0.5)
    const dead = Math.min(0.96, deadOf(dry, how.parched) + 0.12 * dry)
    lay(
      [0, 1, 2].map((k) => mix(green[k] / sum, straw[k] * 0.85, dead)),
      leaves,
    )
    height = long * 0.75 * who.grassy
    deep = Math.max(deep, leaves + 0.25 * flat * (1 - leaves))
    hides = 1 - (1 - flat) * (1 - leaves)
  } else if (t.grasses.length) {
    // With empty weights, flat and leaves are both +0. Keep the first
    // zero-weight colour mix so a signed zero in the soil becomes +0.
    lay(straw, 0)
  }
  if (t.herbs.length)
    lay(
      blend(place.herb, who.herb, (h) => wan(h.fresh, season, turn)),
      who.herby * 0.5 * 0.32,
    )
  // Blades shade each other and the soil. Traced patches give back this much
  // of what a flat sheet of the same colour does, blue least of all, since
  // light that went through a leaf has lost it.
  const cast = 1 - (1 - deep) * (1 - deep) * (1 - 0.35 * deep)
  const shade: P = [1 - 0.64 * cast, 1 - 0.65 * cast, 1 - 0.76 * cast]
  return { tone, shade, hides: Math.max(hides, moss * 0.85), height, moss }
}
function blend(local: (i: number) => Pick<Hold, 'fresh'>, shares: number[], f: (h: Pick<Hold, 'fresh'>) => P): P {
  const out: P = [0, 0, 0]
  let sum = 1e-9
  for (let i = 0; i < shares.length; i++) {
    if (!shares[i]) continue
    const c = f(local(i))
    sum += shares[i]
    for (let k = 0; k < 3; k++) out[k] += c[k] * shares[i]
  }
  return [out[0] / sum, out[1] / sum, out[2] / sum]
}

/** For a caller that thins and widens blades itself as the view moves:
 * `share` is the part of the blades it can use, and what grows here is read
 * once per square of side `cell`. `thatch` is the part of the dead blades.
 * With `apart`, one blade stands for each square of that many tufts. */
export type Thin = { share: number; cell: number; thatch: number; apart?: number }

/** A grass card never reads a leaf's side bend or fold. It needs the
 * straw colour only when the whole blade has died. */
export type Card = Omit<Leaf, 'veer' | 'fold' | 'old'> & { old?: P }

type GrassArea = [
  t: Turf,
  land: Land,
  floor: Surface,
  i0: number,
  j0: number,
  i1: number,
  j1: number,
  fine: (x: number, z: number) => number,
]

/** Grass of the squares i0..i1, j0..j1 (each `tuft` wide). */
export function grass(...bed: [...GrassArea, Thin, 'card']): Generator<Card>
export function grass(...bed: [...GrassArea, Thin?]): Generator<Leaf>
export function* grass(
  ...[t, land, floor, i0, j0, i1, j1, fine, thin, form]: [...GrassArea, Thin?, 'card'?]
): Generator<Leaf | Card> {
  const card = form === 'card'
  const k0 = child(t.key, 1)
  const look = (x: number, z: number) => {
    const s = land(x, z)
    const wet = damp(t, x, z)
    return {
      s,
      who: grassAt(t, s, x, z, wet),
      top: undefined as number | undefined,
      x, z, wet,
      how: thin?.thatch === 0 ? undefined : mood(t, s, x, z, wet),
      old: thin?.thatch === 0 ? 0 : patchy(t, x, z),
    }
  }
  const known = new Map<number, ReturnType<typeof look>>()
  const around = (x: number, z: number) => {
    if (!thin) return look(x, z)
    const a = Math.floor(x / thin.cell),
      b = Math.floor(z / thin.cell),
      id = a * 1048576 + b
    let v = known.get(id)
    if (!v) known.set(id, (v = look((a + 0.5) * thin.cell, (b + 0.5) * thin.cell)))
    return v
  }
  // Far off most squares keep no blade at all, which their first draws tell.
  // `lying` is more than a square ever holds of dead ones.
  const lying = 120 * (thin?.thatch ?? 1) + 1
  const apart = thin?.apart ?? 1,
    chosen = child(t.key, 16)
  for (let b = j0; b < j1; b += apart)
    for (let a = i0; a < i1; a += apart) {
      let i = a,
        j = b
      if (apart > 1) {
        const one = at(chosen, a, b)
        i += Math.floor(apart * draw(one, 0))
        j += Math.floor(apart * draw(one, 1))
      }
      const k = at(k0, i, j)
      if (thin && thin.share * lying < 1) {
        const first = draw(k, 12)
        if (apart > 1 && thin.thatch === 0) {
          // One blade, no thatch. Its exact rank is known before any
          // terrain, species or colour work, even on the closest lens.
          const most = Math.max(first, draw(child(k, 100), 0))
          if (most * most >= thin.share) continue
        } else if (first >= Math.sqrt(thin.share) && draw(child(k, 400), 0) >= thin.share * lying) continue
      }
      const x = (i + draw(k, 0)) * tuft,
        z = (j + draw(k, 1)) * tuft
      const cell = around(x, z)
      const { s, who, old } = cell
      const grows = draw(k, 2) < who.grassy
      if (!grows && thin?.thatch === 0) continue
      // A distant plot has no thatch. Defer the extra noise until one
      // blade survives. The sample belongs to the cell centre, not the
      // first blade that happens to use it.
      const how = cell.how ??= mood(t, s, cell.x, cell.z, cell.wet)
      const n = pick(who.grass, draw(k, 3))
      const sp = t.grasses[n]
      if (!sp) return
      const h = local(t, sp, x, z)
      const g = h.g
      // Rich, moist ground grows long blades, wear and drought keep them short.
      const { vigour, meadow } = how
      const dry = withered(how, g.turned)
      // The cap depends only on the temperature of the cell. Keep it lazy
      // for cells where no grass survives.
      const top = cell.top ??= tallest(s)
      const long = lengthOf(g, how, s, top) * (0.8 + 0.4 * draw(k, 4))
      // Long blades hold each other up, and bow only near the tip.
      const slack = mix(1, 0.42, meadow)
      const wide0 = clamp(2 * g.slim * g.leaf_m * mix(0.45, 0.85, vigour), 0.0013, broadest(s))
      const share = thin ? thin.share : kept(wide0, fine(x, z))
      const swell = thin ? 1 : Math.min(9, 1 / Math.max(share, 1e-3))
      const hue = 1 + 0.16 * bell(k, 5)
      const fresh = wan(greens(h, how), summer(s), turning(t, x, z))
      fresh[0] *= hue
      if (grows) {
        const many =
          apart > 1
            ? 1
            : Math.round(clamp(g.stems * (0.35 + 0.65 * vigour) * mix(0.6, 1.3, draw(k, 6)), 5, 34))
        const wide = tuft * (0.18 + 0.35 * draw(k, 7))
        const way0 = TAU * draw(k, 8)
        const first = draw(k, 12)
        for (let m = 0; m < many; m++) {
          // Whole tufts give way as well as blades of a tuft, so those that
          // stay are still tufts. Ranks rise through a tuft, so what is not
          // needed is never sown.
          const part = Math.sqrt(share)
          if (first >= part || m >= part * many) break
          const q = child(k, 100 + m)
          const most = Math.max(first, (m + draw(q, 0)) / many),
            rank = most * most
          if (rank >= share) break
          const stem =
            m === 0 && draw(k, 9) < g.bloom * vigour * mix(0.5, 1.7, Math.max(meadow, how.parched))
          const from = TAU * draw(q, 1),
            r = Math.sqrt(draw(q, 2))
          const bx = x + wide * r * cos(from),
            bz = z + wide * r * sin(from)
          const dead = draw(q, 3) < deadOf(dry, how.parched)
          const age = dead
            ? 0.75 + 0.25 * draw(q, 4)
            : clamp(0.55 * dry * draw(q, 4) + 0.12 * draw(q, 5))
          const length = stem
            ? long * (1.35 + 0.5 * draw(q, 6))
            : long * mix(mix(0.35, 0.5, meadow), 1.2, pow(draw(q, 6), 0.7))
          const broken = draw(q, 7) < (dead ? 0.4 : 0.09) * slack
          yield {
            x: bx,
            y: floor(bx, bz) - 0.002,
            z: bz,
            way: mix(way0, from, 0.86) + 0.55 * bell(q, 8),
            lean: stem
              ? 0.12 * bell(q, 9)
              : // Close to upright at the foot. The upper part bends over.
                (0.55 * g.splay + 0.6 * s.worn + 0.12 * (1 - vigour)) *
                  (0.15 + 1.15 * r) *
                  (0.5 + draw(k, 13)) *
                  slack +
                0.12 * bell(q, 9) +
                (dead ? 0.35 * slack : 0),
            bend: stem
              ? 0.25
              : (0.1 + 1.5 * g.curl * draw(q, 10) + 1.0 * g.weep * rise(length, 0.06, 0.3)) *
                mix(0.4, 1, summer(s)) *
                (0.35 + 1.1 * draw(q, 11)) *
                slack,
            veer: card ? undefined : 0.5 * bell(q, 12),
            snap: 0.25 + 0.6 * draw(q, 13),
            drop: broken ? 0.8 + 1.2 * draw(q, 14) : 0,
            twist: 1.1 * bell(q, 15),
            length,
            width:
              (stem
                ? 0.0016
                : wide0 * mix(1, 0.62, meadow) * (0.65 + 0.7 * draw(q, 16)) * (dead ? 0.7 : 1)) * swell,
            fold: card ? undefined : clamp(g.fold + 0.2 * bell(q, 17)),
            kind: stem ? 1 : 0,
            fresh,
            old: card && age < 1 ? undefined : [
              straw[0] * (0.75 + 0.5 * draw(q, 18)),
              straw[1] * (0.72 + 0.5 * draw(q, 18)),
              straw[2] * (0.65 + 0.55 * draw(q, 19)),
            ],
            age,
            rank,
            own: draw(q, 20),
          }
        }
      }
      // Thatch: last year's blades, flat on the ground until they rot. Dry
      // ground keeps them for years.
      if (thin?.thatch === 0) continue
      const lies = thatch(who, dry, s, old)
      const count = Math.floor(lies * (thin?.thatch ?? 1) * (0.5 + draw(k, 10)) + draw(k, 11))
      for (let m = 0; m < count; m++) {
        if (m >= share * count) break
        const q = child(k, 400 + m)
        const rank = (m + draw(q, 0)) / count
        if (rank >= share) break
        const bx = (i + draw(q, 1)) * tuft,
          bz = (j + draw(q, 2)) * tuft
        const rot = pow(draw(q, 3), 1.5)
        const shade = 0.55 + 0.6 * draw(q, 4)
        yield {
          x: bx,
          y: floor(bx, bz) + 0.0008 + 0.005 * draw(q, 5) * Math.min(1, lies / 12),
          z: bz,
          // Blades that fell together lie roughly together.
          way: TAU * noise(child(t.key, 9), x / 0.23, 0, z / 0.23) * 1.4 + 0.9 * bell(q, 6),
          lean: 1.5 + 0.09 * bell(q, 7),
          bend: 0.12 * bell(q, 8),
          veer: card ? undefined : 0.5 * bell(q, 9),
          snap: draw(q, 10),
          drop: 0,
          twist: 1.6 * bell(q, 11),
          length: long * mix(0.12, 0.7, draw(q, 12)) + 0.012,
          width: Math.max(0.0016, wide0) * (0.6 + 0.8 * draw(q, 13)) * swell,
          fold: card ? undefined : 0.5 * draw(q, 14),
          kind: 0,
          fresh,
          old: [
            mix(straw[0], 0.17, rot) * shade,
            mix(straw[1], 0.125, rot) * shade,
            mix(straw[2], 0.08, rot) * shade,
          ],
          age: 1,
          rank,
          own: draw(q, 15),
        }
      }
    }
}
const patchy = (t: Turf, x: number, z: number) => fractal(child(t.key, 10), x / 0.7, 0, z / 0.7, 3)

export const plot = 1 / 7
export type Flora = {
  positions: number[]
  normals: number[]
  indices: number[]
  part: number[]
  along: number[]
  tones: number[]
  kinds: number[]
}
/** Broad-leaved plants between the grass, grown by the same rules as trees. */
export function herbs(
  t: Turf,
  land: Land,
  floor: Surface,
  i0: number,
  j0: number,
  i1: number,
  j1: number,
  fine: (x: number, z: number) => number,
): Flora {
  const out: Flora = {
    positions: [],
    normals: [],
    indices: [],
    part: [],
    along: [],
    tones: [],
    kinds: [],
  }
  const k0 = child(t.key, 13)
  for (let j = j0; j < j1; j++)
    for (let i = i0; i < i1; i++) {
      const k = at(k0, i, j)
      const x = (i + draw(k, 0)) * plot,
        z = (j + draw(k, 1)) * plot
      const f = fine(x, z)
      const share = clamp(0.012 / Math.max(1e-6, f * 4))
      if (draw(k, 2) >= 0.5 || draw(k, 5) >= share) continue
      const s = land(x, z)
      const who = herbAt(t, s, x, z, grassAt(t, s, x, z).grassy)
      if (draw(k, 2) >= who.herby * 0.5) continue
      const sp = t.herbs[pick(who.herb, draw(k, 3))]
      if (!sp) continue
      const h = local(t, sp, x, z, true)
      const vigour =
        clamp(0.35 + 0.6 * s.moist + 0.5 * noise(child(t.key, 5), x / 0.8, 0, z / 0.8)) *
        (1 - 0.5 * s.worn)
      const season = summer(s),
        turn = turning(t, x, z)
      const small = mix(0.2, 1, season)
      const size = (small * mix(0.4, 1.15, vigour * draw(k, 6))) / Math.sqrt(share)
      const g = {
        ...h.g,
        height_m: lowly(h.g.height_m, 0.2),
        leaf_m: small * lowly(h.g.leaf_m, 0.18) * mix(0.6, 1.1, vigour) * (0.8 + 0.4 * draw(k, 7)),
        bloom: draw(k, 8) < h.g.bloom * vigour * 0.5 ? h.g.bloom : 0,
      }
      const p = grow(
        g,
        k,
        {
          toLight: [0.1, 0.98, 0.1],
          light: s.light,
          wind: [0.2, 0, 0.1],
          gravity: 9.81,
          age: 0.6,
          vigour,
        },
        Math.max(0.012, g.height_m * size),
      )
      const one = skin(p, {
        sides: 4,
        rows: f < 0.0005 ? 12 : f < 0.0012 ? 7 : 3,
        wide: f < 0.0005 ? 2 : 1,
        bark: false,
      })
      const ink = palette(g, k)
      ink.leaf = wan(ink.leaf, season, turn)
      const first = out.positions.length / 3
      const y = floor(x, z) - 0.001
      for (let v = 0; v < one.positions.length; v += 3) {
        const px = x + one.positions[v],
          pz = z + one.positions[v + 2]
        out.positions.push(px, Math.max(y + one.positions[v + 1], floor(px, pz) + 0.0008), pz)
        const e = (v / 3) * 4,
          kind = one.part[e],
          lit = one.part[e + 1]
        const old = one.part[e + 2] * one.part[e + 2]
        for (let c = 0; c < 3; c++)
          out.tones.push(
            (kind === 1
              ? mix(ink.leaf[c], ink.old[c], old)
              : kind === 3
                ? ink.petal[c]
                : mix(ink.leaf[c], [0.2, 0.09, 0.05][c], 0.5)) * lit,
          )
        out.kinds.push(kind === 1 || kind === 3 ? 1 : 0)
      }
      // A leaf is seen and lit from above, also where it grew over on its back.
      for (let v = 0; v < one.normals.length; v += 3) {
        const thin = one.part[(v / 3) * 4]
        const up = (thin === 1 || thin === 3) && one.normals[v + 1] < 0 ? -1 : 1
        for (let c = 0; c < 3; c++) out.normals.push(up * one.normals[v + c])
      }
      for (const v of one.part) out.part.push(v)
      for (let v = 0; v < (one.along?.length ?? 0); v += 2)
        out.along.push(first + one.along![v], one.along![v + 1])
      for (const v of one.indices) out.indices.push(first + v)
    }
  return out
}

/** Moss leaves of the squares i0..i1, j0..j1 (each `shoot` wide). `high`
 * is the depth of the living surface above the soil. */
export function* mosses(
  t: Turf,
  land: Land,
  high: Surface,
  floor: Surface,
  i0: number,
  j0: number,
  i1: number,
  j1: number,
  fine: (x: number, z: number) => number,
): Generator<Leaf> {
  const k0 = child(t.key, 2)
  // Who grows here changes slowly, so it is worked out per 8 shoots.
  const known = new Map<number, { s: Spot; who: number[] }>()
  const around = (i: number, j: number) => {
    const a = Math.floor(i / 8),
      b = Math.floor(j / 8),
      id = a * 1048576 + b
    let v = known.get(id)
    if (!v) {
      const x = (a + 0.5) * 8 * shoot,
        z = (b + 0.5) * 8 * shoot,
        s = land(x, z)
      known.set(id, (v = { s, who: stand(t, s, x, z).moss }))
    }
    return v
  }
  for (let j = j0; j < j1; j++)
    for (let i = i0; i < i1; i++) {
      const k = at(k0, i, j)
      const x = (i + draw(k, 0)) * shoot,
        z = (j + draw(k, 1)) * shoot
      const deep = high(x, z)
      if (deep <= 0.0008) continue
      const share = kept(0.0016, fine(x, z))
      const rank = draw(k, 2)
      if (rank >= share) continue
      const { s, who } = around(i, j)
      const n = pick(who, 0.5 + 0.35 * noise(child(t.key, 12), x / 0.12, 0, z / 0.12))
      const h = local(t, t.mosses[n], x, z)
      const swell = Math.min(5, 1 / Math.sqrt(Math.max(share, 1e-3)))
      // Dry moss folds its leaves to the stem and turns brown at the tips.
      const wet = rise(s.moist, 0.25, 0.6)
      const y = floor(x, z)
      const lit = 0.95 + 0.75 * rise(deep, 0.004, 0.02) + 0.2 * bell(k, 3)
      const fresh = wan(
        [h.fresh[0] * lit * mix(1.5, 1.05, wet), h.fresh[1] * lit, h.fresh[2] * lit * 0.7],
        summer(s),
        turning(t, x, z),
      )
      const star = 5 + Math.floor(3 * draw(k, 4))
      const turnBy = TAU * draw(k, 5)
      const tilt = 0.3 * bell(k, 6)
      for (let m = 0; m < star; m++) {
        const q = child(k, 10 + m)
        const inner = m % 2
        yield {
          x,
          y: y + 0.0014 * draw(k, 7) + inner * 0.0006,
          z,
          way: turnBy + (TAU * m) / star + 0.25 * bell(q, 0),
          lean: mix(0.35, inner ? 0.7 : 1.1, wet) + tilt * cos((TAU * m) / star) + 0.12 * bell(q, 1),
          bend: mix(-0.3, 0.55, wet),
          veer: 0,
          snap: 1,
          drop: 0,
          twist: 0.2 * bell(q, 2),
          length: h.g.leaf_m * (0.8 + 0.5 * draw(q, 3)) * swell,
          width: h.g.leaf_m * 0.42 * (0.8 + 0.4 * draw(q, 4)) * swell,
          fold: 0.4,
          kind: 2,
          fresh,
          old: [0.2, 0.13, 0.04],
          age: clamp((1 - wet) * 0.5 + 0.25 * draw(q, 5) * draw(k, 8)),
          rank,
          own: draw(q, 6),
        }
      }
    }
}

/** Half width along a blade, as a share of its width. */
export function profile(kind: number, t: number, own: number) {
  if (kind === 1)
    return t < 0.74
      ? 0.5
      : 0.5 + 1.9 * sin(clamp((t - 0.74) / 0.26) * 3.1416) * (0.65 + 0.35 * sin(t * 160 + own * 6))
  if (kind === 2)
    return 0.5 * Math.sqrt(Math.max(0, 4 * t * (1 - t))) * (1.25 - 0.5 * t) + 0.04 * (1 - t)
  return 0.5 * (0.62 + 0.38 * rise(t, 0, 0.3)) * Math.sqrt(Math.max(0, 1 - t * t * t)) * (1 - 0.35 * t)
}
/** Air and burden on a blade: `push` is `airBend` of the shared airflow, at
 * most 1 long. `load` is 0 to 1 of what the blade can carry upright. */
export type Strain = { push: P; load: number }
export const calm: Strain = { push: [0, 0, 0], load: 0 }

/** Middle line of a blade: a walk of equal steps, so wind and snow bend it
 * and never stretch it. The vertex shader takes the same steps. */
export function trail(b: Leaf, rows: number, strain: Strain, low: Surface) {
  const points: P[] = [[b.x, b.y, b.z]],
    along: P[] = []
  const step = b.length / rows
  // Short stiff blades give way less than long ones.
  const give = 1.5 * clamp(b.length / 0.12, 0.12, 1.2)
  let [x, y, z] = points[0]
  const [px, py, pz] = strain.push
  for (let i = 0; i < rows; i++) {
    const t = (i + 0.5) / rows
    const down =
      b.lean +
      b.bend * t * t * (0.4 + 0.75 * t) +
      b.drop * rise(t, b.snap - 0.06, b.snap + 0.06) +
      1.5 * strain.load * t
    const way = b.way + b.veer * t
    const s = sin(down)
    let dx = cos(way) * s + px * give * (0.15 + t),
      dy = cos(down) + (py - 0.5 * Math.sqrt(px * px + pz * pz)) * give * (0.15 + t) * 0.6,
      dz = sin(way) * s + pz * give * (0.15 + t)
    const l = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz + 1e-9)
    dx *= l
    dy *= l
    dz *= l
    const floor = low(x + dx * step, z + dz * step) + 0.0006 + 0.004 * b.own * t
    const to = Math.max(y + dy * step, floor)
    const rise_ = (to - y) / step
    const flat = Math.sqrt(
      Math.max(0.02, 1 - Math.min(0.98, rise_ * rise_)) / Math.max(1e-6, dx * dx + dz * dz),
    )
    if (to > y + dy * step) {
      dx *= flat
      dz *= flat
      dy = rise_
    }
    x += dx * step
    y = to
    z += dz * step
    along.push([dx, dy, dz])
    points.push([x, y, z])
  }
  return { points, along }
}
export type Mesh = { positions: number[]; normals: number[]; indices: number[]; tones: number[] }
export const mesh = (): Mesh => ({ positions: [], normals: [], indices: [], tones: [] })
/** Colour along a blade: pale at the sheath, dead from the tip inwards. */
export function dye(b: Leaf, t: number, out: P) {
  const dead = b.age >= 1 ? 1 : clamp((t - (1.12 - 1.25 * b.age)) * 5) * clamp(b.age * 6)
  const foot = b.kind === 2 ? 0 : (1 - rise(t, 0, 0.22)) * 0.55
  for (let k = 0; k < 3; k++) {
    const live = mix(
      b.fresh[k] * (b.kind === 2 ? 0.55 + 0.75 * t : 0.82 + 0.3 * t),
      [0.24, 0.24, 0.12][k],
      foot * 0.6,
    )
    out[k] = mix(live, b.old[k], b.kind === 1 ? clamp(0.45 + dead) : dead)
  }
  return out
}
/** Adds one blade as a strip. `wide` 1 gives it a middle rib, else it is flat.
 * `cap` is the depth of snow or dust that lies on what faces up. */
export function strip(
  out: Mesh,
  b: Leaf,
  rows: number,
  wide: number,
  strain: Strain,
  low: Surface,
  cap = 0,
  capTone: Tone = [0.8, 0.83, 0.88],
) {
  const { points, along } = trail(b, rows, strain, low)
  const tone: P = [0, 0, 0]
  const cols = wide ? 3 : 2
  const first = out.positions.length / 3
  for (let r = 0; r <= rows; r++) {
    const t = r / rows,
      p = points[r]
    const a = along[Math.max(0, r - 1)],
      c = along[Math.min(rows - 1, r)]
    let ax = a[0] + c[0],
      ay = a[1] + c[1],
      az = a[2] + c[2]
    let l = 1 / Math.sqrt(ax * ax + ay * ay + az * az + 1e-12)
    ax *= l
    ay *= l
    az *= l
    // Side: level, then turned about the blade by its twist.
    const w = b.way + b.veer * t
    let sx = -sin(w),
      sy = 0,
      sz = cos(w)
    const k = sx * ax + sz * az
    sx -= ax * k
    sy -= ay * k
    sz -= az * k
    l = 1 / Math.sqrt(sx * sx + sy * sy + sz * sz + 1e-12)
    sx *= l
    sy *= l
    sz *= l
    const turned = b.twist * (0.25 + t) * (b.lean > 1.3 ? 0.35 : 1),
      cc = cos(turned),
      ss = sin(turned)
    let nx = ay * sz - az * sy,
      ny = az * sx - ax * sz,
      nz = ax * sy - ay * sx
    if (ny < 0) {
      nx = -nx
      ny = -ny
      nz = -nz
    }
    const ux = sx * cc + nx * ss,
      uy = sy * cc + ny * ss,
      uz = sz * cc + nz * ss
    nx = nx * cc - sx * ss
    ny = ny * cc - sy * ss
    nz = nz * cc - sz * ss
    const half = Math.max(0.00004, b.width * profile(b.kind, t, b.own))
    dye(b, t, tone)
    const lies = cap > 0 ? clamp(1.6 * Math.abs(ny) - 0.35) * rise(t, 0.05, 0.3) : 0
    for (let c2 = 0; c2 < cols; c2++) {
      const e = wide ? c2 - 1 : c2 * 2 - 1
      const up = b.fold * 0.55 * Math.abs(e) * half + (e === 0 ? lies * Math.min(cap, half * 1.7) : 0)
      const swell = cap > 0 ? 1 + lies * 0.35 : 1
      out.positions.push(
        p[0] + ux * e * half * swell + nx * up,
        p[1] + uy * e * half * swell + ny * up,
        p[2] + uz * e * half * swell + nz * up,
      )
      // Rounded normals stand for the curve across a blade.
      const q = e * (lies > 0.3 ? 0.9 : -(0.25 + 0.5 * b.fold))
      const m = 1 / Math.sqrt(1 + q * q)
      out.normals.push((nx + ux * q) * m, (ny + uy * q) * m, (nz + uz * q) * m)
      const rib = e === 0 ? 1.12 : 0.96
      for (let v = 0; v < 3; v++) out.tones.push(mix(tone[v] * rib, capTone[v], lies))
    }
    if (r)
      for (let c2 = 0; c2 < cols - 1; c2++) {
        const q = first + r * cols + c2
        out.indices.push(q, q + 1, q - cols, q + 1, q - cols + 1, q - cols)
      }
  }
}
/** Rows a blade needs so that no corner shows at a visible length of `fine`. */
export const rowsFor = (b: Leaf, fine: number) => {
  if (b.kind === 2) return b.length < fine * 5 ? 2 : 3
  if (b.kind === 1) return b.length < fine * 60 ? 5 : 16
  const turn = Math.abs(b.bend) + b.drop + Math.abs(b.veer) * 0.6 + 0.4
  return Math.max(
    2,
    Math.min(9, Math.ceil(Math.sqrt((b.length * turn) / (8 * Math.max(fine, 1e-5))) * 1.3)),
  )
}
