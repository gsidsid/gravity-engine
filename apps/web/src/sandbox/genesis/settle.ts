import { child, draw, log2, rise, root, type Key } from './exact.ts'
import { thrives } from './genome.ts'
import { grown, natives } from './natives.ts'

// Which kind takes a place where something can grow. Every kind is asked how
// well it does in this warmth, moisture, soil and shade. The best takes it,
// with a head start from what already grows around: each kind has its own
// wide patches. There is no list of kinds per biome.

export type Site = {
  /** On a summer day. */
  kelvin: number
  /** Mean of the whole year. Left out where every month is alike. */
  yearly?: number
  moist: number
  rock: number
  slope: number
  shade: number
  /** Depth of still water, metres. Below 0 how far the ground is from it. */
  pool?: number
  /** Share of the ground around that is marsh, 0 to 1. */
  marsh?: number
}
/** `lead` is what `well` counts for when a place is settled. */
type Rival = { species: number; well: number; lead: number }
/** `tall` a place in a wood, `low` one between trees, `wet` one in shallow water. */
export type Room = 'tall' | 'low' | 'wet'

/** Landings are by day, in summer. Plants live by the mean of day and night. */
const warmDay = 6
/** A hot summer after a cold winter is short. Plants live there as they do in a
 * place whose summers are cooler, but longer. */
export const mild = (kelvin: number, yearly = kelvin) => kelvin - 0.5 * Math.max(0, kelvin - yearly - 8)
/** The coldest month that a kind bears. What comes from warm places has no guard
 * against frost, but for small plants of dry country, which die back to the root. */
const bears = (warm: number) => 246 + 28 * rise(warm, 284, 291)
const swims = new Set(['reed', 'cattail', 'lotus'])
/** Life that no landing site of today has. */
const elsewhere = new Set(['lantern', 'methanereed'])

/** Who may ask for each room. The first shrubs are the shared shapes: one of
 * them stands for all. A tree among shrubs is a rare thing, except where no wood
 * grows. */
const guests = (room: Room) =>
  natives.flatMap((n, species) =>
    elsewhere.has(n.id) ||
    (room === 'wet') !== swims.has(n.id) ||
    (species > 3 && species < grown) ||
    (room === 'tall' ? !n.tree : room === 'low' && species < grown)
      ? []
      : [{ species, tree: n.tree, genome: n.genome, warm: n.genome.warm_k, width: n.genome.width_k }],
  )
const invited = { tall: guests('tall'), low: guests('low'), wet: guests('wet') }
/** Below this a kind can't hold a place. */
const least = 0.012

/** Kinds that can live at a site, with how well they do. */
export function rivals(at: Site, room: Room): Rival[] {
  const place = {
    kelvin: mild(at.kelvin, at.yearly) - warmDay,
    moist: room === 'wet' ? 1 : at.moist,
    soil: 1.6 * (1 - Math.min(1, Math.max(0, at.rock))),
    light: 1 - 0.6 * at.shade,
    slope: at.slope,
    pool: 0,
    frozen: 0,
  }
  /** Sand that neither stones nor water hold in place. */
  const drift = Math.max(0, 1 - at.rock / 0.2) * Math.max(0, Math.min(1, (0.34 - place.moist) / 0.14))
  const winter = at.yearly === undefined ? Infinity : 2 * at.yearly - at.kelvin
  const out: Rival[] = []
  let best = 0
  for (const { species, tree, genome, warm, width } of invited[room]) {
    // Most kinds are far out of their warmth, and that alone rules them out.
    const t = (place.kelvin - warm) / width
    if (1 - t * t <= least) continue
    const frost = tree || genome.wet > 0.2 ? rise(winter, bears(warm) - 7, bears(warm)) : 1
    if (!frost) continue
    const does = frost * thrives(genome, place) * (room === 'low' && tree ? 0.13 : 1)
    // What saves water grows slowly, and is overgrown where water is plenty.
    // A thick body full of water is slower still, and drifting sand buries it.
    const slow = Math.min(1, Math.max(genome.swell, 2.5 * genome.thick))
    const spare = (Math.max(0, place.moist - 0.1 - 1.3 * genome.wet) * (1 + 0.8 * slow)) / 0.11
    // A tree that breathes through its foot is overgrown wherever others can stand.
    const wades = tree && genome.wet > 0.92 ? 0.03 + 0.97 * rise(at.pool ?? -0.5, -0.35, 0) : 1
    // Leaves made for the dark scorch and dry out in the open.
    const burnt = tree ? 0 : 0.9 * rise(genome.shade, 0.7, 0.9) * (1 - rise(at.shade, 0.05, 0.5))
    // Waterside plants of the open are overgrown too. Rain alone makes no marsh.
    const waterside = tree ? 0 : rise(genome.wet, 0.8, 0.85) * (1 - rise(genome.shade, 0.55, 0.75))
    const drowned = 1 - waterside * 0.97 * (1 - rise(at.marsh ?? 1, 0.15, 0.6))
    // Large soft leaves wilt in the dry months of land that is only half wet.
    const wilted = tree ? 0 : rise(genome.wet, 0.8, 0.95) * (1 - rise(place.moist, 0.56, 0.72))
    const well = ((1 - burnt) * (1 - 0.98 * wilted) * wades * drowned * does * (1 - 0.98 * slow * drift)) / (1 + spare * spare * spare)
    if (well <= least) continue
    best = Math.max(best, well)
    out.push({ species, well, lead: 0 })
  }
  const list = out.filter((r) => r.well > 0.05 * best).sort((a, b) => b.well - a.well)
  // One alone has nothing to win against.
  if (list.length > 1) for (const r of list) r.lead = 0.693 * log2(r.well)
  return list
}

/** Patches of a kind: numbers from 0 to 1 on a lattice, eased between. They are
 * drawn when the kind first competes. */
const size = 128
type Patches = { key: Key; kinds: (Float32Array | undefined)[] }
const fields = new Map<number, Patches>()
function patchesOf(seed: number) {
  let f = fields.get(seed)
  if (f) return f
  // One site is planted at a time: its trees by the seed of the world, and what
  // stands between them by its own.
  if (fields.size > 1) fields.clear()
  f = { key: child(root(seed), 97), kinds: [] }
  fields.set(seed, f)
  return f
}
function drawn(f: Patches, species: number) {
  const own = child(f.key, species),
    out = new Float32Array(size * size)
  for (let i = 0; i < out.length; i++) out[i] = draw(own, i)
  return (f.kinds[species] = out)
}
/** Where a point lies between four places of the lattice. All kinds use the same. */
type Spot = { a: number; b: number; c: number; d: number; u: number; v: number }
function spot(to: Spot, x: number, z: number) {
  const i = Math.floor(x),
    j = Math.floor(z)
  const u = x - i,
    v = z - j,
    r = (j & (size - 1)) * size,
    q = ((j + 1) & (size - 1)) * size,
    a = i & (size - 1),
    b = (i + 1) & (size - 1)
  to.a = r + a
  to.b = r + b
  to.c = q + a
  to.d = q + b
  to.u = u * (u * (3 - 2 * u))
  to.v = v * (v * (3 - 2 * v))
}
function patch(f: Patches, species: number, { a, b, c, d, u, v }: Spot) {
  const of = f.kinds[species] ?? drawn(f, species)
  return (of[a] * (1 - u) + of[b] * u) * (1 - v) + (of[c] * (1 - u) + of[d] * u) * v
}
const wide: Spot = { a: 0, b: 0, c: 0, d: 0, u: 0, v: 0 },
  near: Spot = { ...wide }

/** The kind that takes the place, or -1. `was` has the advantage of being there. */
export function settle(list: readonly Rival[], seed: number, x: number, z: number, was = -1) {
  if (list.length < 2) return list.length ? list[0].species : -1
  const f = patchesOf(seed)
  const here = seeded(seed, x, z) * 6007
  spot(wide, x / 190, z / 190)
  spot(near, x / 41 + 31.7, z / 41 + 11.3)
  let best = -1,
    most = -Infinity
  for (const { species, lead } of list) {
    const first = lead + 5 * patch(f, species, wide) + (species === was ? 0.8 : 0)
    // Not even the best patch and chance would let it win.
    if (first + 3.2 < most) continue
    const chance = here * (species + 1)
    const score = first + 2.2 * patch(f, species, near) + chance - Math.floor(chance)
    if (score > most) {
      most = score
      best = species
    }
  }
  return best
}
/** The address of a place, to an eighth of a metre. Several draws belong to
 * each plant, so the last one is kept. */
let lastSeed = NaN,
  lastX = NaN,
  lastZ = NaN,
  lastKey: Key = [0, 0]
function address(seed: number, x: number, z: number) {
  const i = Math.round(x * 8),
    j = Math.round(z * 8)
  if (seed !== lastSeed || i !== lastX || j !== lastZ) {
    lastKey = child(child(root(seed), i), j)
    lastSeed = seed
    lastX = i
    lastZ = j
  }
  return lastKey
}
/** Height of one plant: `age` 0 young to 1 old. */
export const heightOf = (species: number, age: number, seed: number, x: number, z: number) =>
  natives[species].genome.height_m *
  (0.42 + 0.68 * Math.min(1, Math.max(0, age))) *
  (0.88 + 0.24 * draw(address(seed, x, z), 7))
/** A number from 0 to 1 that belongs to a place, apart from any other draw. */
export const seeded = (seed: number, x: number, z: number) =>
  draw(address(seed, x, z), 11)
