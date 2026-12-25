// What a world's weather lays down, as properties. Snow, sand, regolith and
// tholin dust are the same thing to the renderer with other numbers, and so are
// water and methane. A new planet needs new values here, not new shaders.

type Rgb = [number, number, number]
/** Loose matter that settles: snow, sand, dust, ash. */
export type Deposit = {
  /** Linear colour as fallen, and once trodden or driven on. */
  fresh: Rgb
  worn: Rgb
  /** Rise over run of the steepest slope it stays on, and how much that varies. */
  holds: number
  varies: number
  /** Relief of the grain, 0 smooth to 1, and the share of facets that flash. */
  grain: number
  sparkle: number
  /** How strongly wind shapes it into waves and banks, 0 to 1. None without air. */
  drifts: number
  /** Rounding of an edge, relative to the depth. Cohesive matter keeps a lip. */
  lip: number
  rough: number
  /** Melts above this, kelvin. Infinity for minerals. */
  melts: number
  /** Speed of fall of one grain in still air, m/s, at the reference world. */
  falls: number
}
/** Whatever rains and wets. */
export type Liquid = {
  /** Reflectance factor of a porous soaked surface, by colour. */
  soaks: Rgb
  /** Gloss of a wet dense surface and of a puddle. */
  gloss: number
  freezes: number
  boils: number
  falls: number
}

export const deposits = {
  snow: {
    fresh: [0.74, 0.765, 0.8], worn: [0.46, 0.49, 0.525], holds: 0.88, varies: 0.3, grain: 0.22, sparkle: 0.015,
    drifts: 1, lip: 1.15, rough: 0.82, melts: 273.15, falls: 1.4,
  },
  sand: {
    fresh: [0.36, 0.245, 0.145], worn: [0.27, 0.19, 0.12], holds: 0.6, varies: 0.05, grain: 0.22, sparkle: 0,
    drifts: 0.9, lip: 3, rough: 0.95, melts: Infinity, falls: 3,
  },
  /** Mars: iron oxide dust, much finer than sand. */
  rust: {
    fresh: [0.31, 0.155, 0.08], worn: [0.22, 0.12, 0.07], holds: 0.75, varies: 0.1, grain: 0.08, sparkle: 0,
    drifts: 0.8, lip: 2, rough: 0.97, melts: Infinity, falls: 0.01,
  },
  /** Airless bodies: sharp grains that lock together and lie where they fell. */
  regolith: {
    fresh: [0.12, 0.116, 0.108], worn: [0.075, 0.073, 0.069], holds: 0.84, varies: 0.12, grain: 0.42, sparkle: 0.003,
    drifts: 0, lip: 1.4, rough: 0.98, melts: Infinity, falls: 0,
  },
  /** Titan: soft organic grains. */
  tholin: {
    fresh: [0.21, 0.11, 0.035], worn: [0.13, 0.07, 0.025], holds: 0.7, varies: 0.1, grain: 0.15, sparkle: 0,
    drifts: 1, lip: 2, rough: 0.9, melts: Infinity, falls: 0.3,
  },
} satisfies Record<string, Deposit>

export const liquids = {
  water: { soaks: [0.4, 0.42, 0.44], gloss: 0.13, freezes: 273.15, boils: 373.15, falls: 8.6 },
  /** Titan: big slow drops, paler wetting because the index is near 1.27. */
  methane: { soaks: [0.56, 0.55, 0.53], gloss: 0.16, freezes: 90.7, boils: 111.7, falls: 1.6 },
} satisfies Record<string, Liquid>

/** Values as the shaders take them: four vec4. */
export function packDeposit(d: Deposit) {
  return [...d.fresh, d.rough, ...d.worn, d.sparkle, d.holds, d.varies, d.grain, d.drifts, d.lip, 0, 0, 0]
}
export const depositGLSL = `
uniform vec4 deposit[4]; // fresh rough, worn sparkle, holds varies grain drifts, lip
`
