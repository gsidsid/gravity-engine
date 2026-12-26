import { child, draw, log2, root } from './exact.ts'
import { thrives } from './genome.ts'
import { grown, natives } from './natives.ts'

// Which kind takes a place where something can grow. Every kind is asked how
// well it does in this warmth, moisture, soil and shade. The best takes it,
// with a head start from what already grows around: each kind has its own
// wide patches. There is no list of kinds per biome.

export type Site = { kelvin: number; moist: number; rock: number; slope: number; shade: number }
type Rival = { species: number; well: number }
/** `tall` a place in a wood, `low` one between trees, `wet` one in shallow water. */
export type Room = 'tall' | 'low' | 'wet'

/** Landings are by day, in summer. Plants live by the mean of day and night. */
const warmDay = 6
const swims = new Set(['reed', 'cattail', 'lotus'])
/** Life that no landing site of today has. */
const elsewhere = new Set(['lantern', 'methanereed'])

/** Kinds that can live at a site, with how well they do. */
export function rivals(at: Site, room: Room): Rival[] {
  const place = {
    kelvin: at.kelvin - warmDay,
    moist: room === 'wet' ? 1 : at.moist,
    soil: 1.6 * (1 - Math.min(1, Math.max(0, at.rock))),
    light: 1 - 0.6 * at.shade,
    slope: at.slope,
    pool: 0,
    frozen: 0,
  }
  /** Sand that neither stones nor water hold in place. */
  const drift = Math.max(0, 1 - at.rock / 0.2) * Math.max(0, Math.min(1, (0.34 - place.moist) / 0.14))
  const out: Rival[] = []
  natives.forEach((n, species) => {
    if (elsewhere.has(n.id) || (room === 'wet') !== swims.has(n.id)) return
    // The first shrubs are the shared shapes: one of them stands for all.
    if (species > 3 && species < grown) return
    // A tree among shrubs is a rare thing, except where no wood grows.
    if (room === 'tall' ? !n.tree : room === 'low' && species < grown) return
    const well = thrives(n.genome, place) * (room === 'low' && n.tree ? 0.13 : 1)
    // What saves water grows slowly, and is overgrown where water is plenty.
    const spare = Math.max(0, place.moist - 0.1 - 1.3 * n.genome.wet) / 0.11
    // A thick body full of water is slow as well, and drifting sand buries it.
    const slow = Math.min(1, Math.max(n.genome.swell, 2.5 * n.genome.thick))
    out.push({ species, well: (well * (1 - 0.98 * slow * drift)) / (1 + spare ** 3) })
  })
  const best = Math.max(...out.map((r) => r.well))
  return out.filter((r) => r.well > Math.max(0.012, 0.05 * best)).sort((a, b) => b.well - a.well)
}

/** Patches of every kind: numbers from 0 to 1 on a lattice, eased between. */
const size = 128
const fields = new Map<number, Float32Array>()
function patchesOf(seed: number) {
  let f = fields.get(seed)
  if (f) return f
  f = new Float32Array(size * size * natives.length)
  const key = child(root(seed), 97)
  for (let s = 0, k = 0; s < natives.length; s++) {
    const own = child(key, s)
    for (let i = 0; i < size * size; i++) f[k++] = draw(own, i)
  }
  // One site is planted at a time.
  fields.clear()
  fields.set(seed, f)
  return f
}
function patch(f: Float32Array, species: number, x: number, z: number) {
  const i = Math.floor(x),
    j = Math.floor(z)
  let u = x - i,
    v = z - j
  u *= u * (3 - 2 * u)
  v *= v * (3 - 2 * v)
  const at = species * size * size,
    r = at + (j & (size - 1)) * size,
    q = at + ((j + 1) & (size - 1)) * size,
    a = i & (size - 1),
    b = (i + 1) & (size - 1)
  return (f[r + a] * (1 - u) + f[r + b] * u) * (1 - v) + (f[q + a] * (1 - u) + f[q + b] * u) * v
}

/** The kind that takes the place, or -1. `was` has the advantage of being there. */
export function settle(list: readonly Rival[], seed: number, x: number, z: number, was = -1) {
  const f = patchesOf(seed)
  const here = seeded(seed, x, z) * 6007
  let best = -1,
    most = -Infinity
  for (const { species, well } of list) {
    const first =
      0.693 * log2(well) + 5 * patch(f, species, x / 190, z / 190) + (species === was ? 0.8 : 0)
    // Not even the best patch and chance would let it win.
    if (first + 3.2 < most) continue
    const chance = here * (species + 1)
    const score =
      first + 2.2 * patch(f, species, x / 41 + 31.7, z / 41 + 11.3) + chance - Math.floor(chance)
    if (score > most) {
      most = score
      best = species
    }
  }
  return best
}
/** Height of one plant: `age` 0 young to 1 old. */
export const heightOf = (species: number, age: number, seed: number, x: number, z: number) =>
  natives[species].genome.height_m *
  (0.42 + 0.68 * Math.min(1, Math.max(0, age))) *
  (0.88 + 0.24 * draw(child(child(root(seed), Math.round(x * 8)), Math.round(z * 8)), 7))
/** A number from 0 to 1 that belongs to a place, apart from any other draw. */
export const seeded = (seed: number, x: number, z: number) =>
  draw(child(child(root(seed), Math.round(x * 8)), Math.round(z * 8)), 11)
