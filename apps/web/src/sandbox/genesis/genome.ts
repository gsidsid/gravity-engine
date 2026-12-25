import { bell, child, draw, exp2, log2 as lg, mix, noise, rise, type Key } from './exact.ts'
import type { World } from './world.ts'

// Heredity. A species is a list of numbers, its genes. Species descend from
// founders by inherited change, so relatives look related, and no species is
// drawn by hand. Genes drift with place as well, so the same species differs
// between two valleys, and then every seedling differs a little again.

/** Each gene: name, lowest and highest value, and how easily it changes. */
export const genes = {
  // Body
  height_m: [0.03, 70, 0.5, 'log'],
  stout: [0.004, 0.09, 0.4, 'log'], // stem radius at the foot per height
  taper: [0.4, 1.6, 0.3],
  units: [3, 34, 0.4], // steps in the main stem
  stems: [1, 60, 0.4, 'log'],
  splay: [0, 1.35, 0.4], // how far several stems lean out
  // Branching
  bare: [0, 0.75, 0.5], // share of the stem without branches
  whorl: [1, 6, 0.4], // branches per step
  spiral: [1.2, 3.1416, 0.25], // turn between neighbouring branches
  fork: [0.12, 1.5, 0.5], // angle between stem and branch, low down
  close: [0, 1.1, 0.4], // how much that angle closes towards the top
  reach: [0.05, 1.1, 0.5], // longest branch per height
  apical: [0, 1, 0.6], // 1: one leader rules, 0: all branches equal
  middle: [0, 1, 0.5], // longest branches: 0 at the foot, 1 near the top
  orders: [0, 4, 0.35],
  ratio: [0.2, 0.75, 0.4], // child length per parent length
  crowd: [0.5, 2.2, 0.4], // branches per length on side branches
  flat: [0, 1, 0.5], // side branches lie in one plane
  // Bending
  up: [-0.5, 0.9, 0.5], // growth turns up or down
  seek: [0, 1, 0.4], // turns to the light
  kink: [0, 0.75, 0.5], // crooked growth
  weep: [0, 1.4, 0.45], // sags under its weight
  // Leaves
  leaf_m: [0.002, 1.6, 0.5, 'log'],
  leaves: [0, 5, 0.5], // leaves per step of a twig
  tuft: [1, 26, 0.5, 'log'], // blades from one bud
  lean: [0.1, 1.6, 0.4], // leaf angle to twig
  slim: [0.008, 1.1, 0.5, 'log'], // half width per length
  widest: [0.12, 0.85, 0.4],
  tip: [0.35, 2.6, 0.4], // 0.4 blunt, 2 drawn out
  heart: [0, 1, 0.35], // lobes at the base
  lobes: [0, 7, 0.5],
  cut: [0, 0.92, 0.55], // how deep the lobes are cut
  teeth: [0, 22, 0.5],
  bite: [0, 0.16, 0.5],
  leaflets: [0, 17, 0.5], // divided leaf, below 2 it is whole
  fan: [0, 1, 0.5], // 0 leaflets along a rib, 1 from one point
  fold: [0, 0.9, 0.5],
  curl: [-0.7, 1.3, 0.5],
  ripple: [0, 0.35, 0.5],
  gloss: [0, 1, 0.5],
  // Colour
  green: [0, 1, 0.45], // 0 yellow green, 1 blue green
  dark: [0, 1, 0.45],
  hairy: [0, 1, 0.5], // pale felt
  turned: [0, 1, 0.5], // colour of old leaves
  bark: [0, 1, 0.5],
  pale: [0, 1, 0.5],
  // Flowers: leaves that changed their work
  bloom: [0, 1, 0.5],
  petals: [3, 13, 0.4],
  petal_m: [0.002, 0.09, 0.4, 'log'],
  hue: [0, 1, 0.8],
  spike: [0, 1, 0.5],
  // Swollen stems
  swell: [0, 1, 0.35],
  ribs: [0, 24, 0.4],
  spines: [0, 1, 0.5],
  // Where it can live
  warm_k: [255, 318, 0.2],
  width_k: [3, 22, 0.3],
  wet: [0, 1, 0.3],
  shade: [0, 1, 0.4], // tolerates shade
  root_m: [0.01, 1.5, 0.4, 'log'],
  wood: [0.05, 1, 0.3], // stiffness
} as const satisfies Record<string, readonly [number, number, number, 'log'?]>
export type Gene = keyof typeof genes
export type Genome = Record<Gene, number>
export const names = Object.keys(genes) as Gene[]

/** Founders are written in plain units. What is left out is `plain`. */
const plain: Genome = {
  height_m: 1, stout: 0.012, taper: 0.9, units: 10, stems: 1, splay: 0.3, bare: 0.1, whorl: 1, spiral: 2.399963, fork: 0.8, close: 0.3,
  reach: 0.4, apical: 0.5, middle: 0.3, orders: 2, ratio: 0.45, crowd: 1, flat: 0.2, up: 0.2, seek: 0.3, kink: 0.2, weep: 0.25,
  leaf_m: 0.05, leaves: 1, tuft: 1, lean: 0.8, slim: 0.28, widest: 0.42, tip: 1, heart: 0.1, lobes: 0, cut: 0, teeth: 0, bite: 0, leaflets: 0, fan: 0,
  fold: 0.2, curl: 0.2, ripple: 0.06, gloss: 0.4, green: 0.4, dark: 0.45, hairy: 0.05, turned: 0.3, bark: 0.4, pale: 0.35,
  bloom: 0, petals: 5, petal_m: 0.012, hue: 0.5, spike: 0.3, swell: 0, ribs: 0, spines: 0,
  warm_k: 284, width_k: 9, wet: 0.5, shade: 0.4, root_m: 0.3, wood: 0.5,
}
export const founder = (g: Partial<Genome>): Genome => ({ ...plain, ...g })

const toUnit = (n: Gene, v: number) => {
  const [low, high, , log] = genes[n] as readonly [number, number, number, 'log'?]
  return log ? lg(v / low) / lg(high / low) : (v - low) / (high - low)
}
const fromUnit = (n: Gene, u: number) => {
  const [low, high, , log] = genes[n] as readonly [number, number, number, 'log'?]
  // Genes push back at the ends of their range, so few pile up there.
  const t = u < 0 ? -u / (1 - 3 * u) : u > 1 ? 1 - (u - 1) / (1 + 3 * (u - 1)) : u
  return log ? low * exp2(t * lg(high / low)) : low + (high - low) * t
}


/** A child line. `step` 1 is the change between genera. Genes change in
 * bursts: most a little, a few by a lot, as in real lineages. */
export function mutate(parent: Genome, key: Key, step: number): Genome {
  const out = {} as Genome
  names.forEach((n, i) => {
    const jump = draw(key, i * 3) < 0.12 ? 2.6 : 0.75
    out[n] = fromUnit(n, toUnit(n, parent[n]) + bell(key, i * 3 + 1) * genes[n][2] * 0.2 * step * jump)
  })
  return out
}

export type Species = { id: string; founder: string; genome: Genome; key: Key }
/** The species of a world: a tree of descent under each founder. */
export function flora(key: Key, founders: Record<string, Genome>, use: readonly string[], genera = 3, each = 4): Species[] {
  const list: Species[] = []
  use.forEach((name, f) => {
    const k = child(child(key, 51), f)
    for (let a = 0; a < genera; a++) {
      const ka = child(k, a)
      const genus = a ? mutate(founders[name], ka, 1) : founders[name]
      for (let b = 0; b < each; b++) {
        const kb = child(ka, b + 100)
        list.push({ id: `${name} ${a + 1}.${b + 1}`, founder: name, key: kb, genome: a + b ? mutate(genus, kb, 0.45) : genus })
      }
    }
  })
  return list
}

/** Genes of one individual: its species, the drift of its valley, itself. */
export function individual(s: Species, key: Key, x: number, z: number): Genome {
  const out = {} as Genome
  names.forEach((n, i) => {
    const drift = noise(child(s.key, i), x / 640, 0.5, z / 640)
    out[n] = fromUnit(n, toUnit(n, s.genome[n]) + genes[n][2] * (0.12 * drift + 0.045 * bell(key, 200 + i)))
  })
  // Traits that switch are fixed in a species. They do not flicker inside it.
  if (s.genome.leaflets < 2) out.leaflets = 0
  else out.leaflets = Math.max(3, out.leaflets)
  out.fan = s.genome.fan
  out.swell = s.genome.swell
  return out
}

/** How well a species does at a place, 0 to 1. The same law for all. What
 * wins at a place decides what grows there, so forests thin out by themselves
 * where it gets too cold, dry, steep or dark. */
export function thrives(g: Genome, at: { kelvin: number; moist: number; soil: number; light: number; slope: number; pool: number; frozen: number }) {
  const t = (at.kelvin - g.warm_k) / g.width_k
  const heat = Math.max(0, 1 - t * t)
  // Dry ground starves large thin leaves first. Wet ground drowns dry roots.
  const thirst = g.wet * 0.75 + 0.04
  const drink = rise(at.moist, thirst * 0.35, thirst) * (1 - rise(at.moist, 0.45 + 0.6 * g.wet, 1 + 0.5 * g.wet))
  const hold = rise(at.soil, 0.1 * g.root_m, g.root_m) * (1 - rise(at.slope, 0.75 + 0.3 / (1 + g.height_m), 1.5 + 0.5 / (1 + g.height_m)))
  const see = rise(at.light, 0.5 * (1 - g.shade) * 0.7, 0.35 + 0.5 * (1 - g.shade))
  return heat * drink * hold * see * (1 - rise(at.pool, 0.02, 0.4 * g.wet + 0.05)) * (1 - 0.9 * at.frozen)
}

/** Tallest stem that stands under its own weight (Greenhill 1881), so low
 * gravity gives tall thin growth without a rule of its own. */
export function tallest(g: Genome, w: World) {
  const stiff = mix(2e8, 1.1e10, g.wood),
    dense = 750
  // Allowed height for a radius of stout * height, with a margin of 4.
  const k = (0.792 * 0.792 * 0.792 * stiff * 4) / (dense * w.gravity_m_s2)
  return k * g.stout * g.stout * 0.0156
}
export const limits = (g: Genome, w: World) => Math.min(g.height_m, tallest(g, w))

