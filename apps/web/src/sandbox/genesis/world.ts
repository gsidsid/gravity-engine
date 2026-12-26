import { clamp, exp, mix, pow, rise, smooth } from './exact.ts'

// A world is described by measurable quantities only. Nothing here or in the
// processes asks what kind of world it is: no "desert", no "Mars". Which
// processes act, how strongly and at what scale follows from these numbers.

/** Anything that can freeze, melt and boil at the surface: water on Earth,
 * methane on Titan, sodium or rock on a world close to its star. */
export type Volatile = {
  name: string
  freezes_k: number
  boils_k: number
  liquid_kg_m3: number
  solid_kg_m3: number
  viscosity_pa_s: number
  /** Condensed on the ground per Earth year, as liquid. */
  falls_m_y: number
  /** Standing liquid, as the height of its surface. */
  level_m?: number
  liquid_tone: Tone
  solid_tone: Tone
}
/** Linear colour. */
export type Tone = readonly [number, number, number]
export type Rock = {
  name: string
  density_kg_m3: number
  /** Cohesion of the cracked rock mass, not of a hand sample. */
  cohesion_pa: number
  /** Share of a sheet of liquid's work that removes rock, granite = 1. */
  erodes: number
  /** Dissolves in the liquid of this world, 0 to 1. */
  dissolves: number
  /** Distance between cracks. */
  cracks_m: number
  /** Beds: 0 massive, 1 thinly bedded. */
  bedded: number
  tone: Tone
  /** Colour of its weathered skin where air or liquid has worked on it. */
  skin: Tone
  grain: 'crystal' | 'glass' | 'sand' | 'mud' | 'ice' | 'metal'
}
export type World = {
  name: string
  seed: number
  gravity_m_s2: number
  radius_m: number
  /** `stirred_m`: depth of the air that mixes daily. It caps the size of dunes. */
  air: { pressure_pa: number; density_kg_m3: number; viscosity_pa_s: number; stirred_m: number }
  /** Light that reaches the ground at noon, and the temperature of the star. */
  light: { flux_w_m2: number; star_k: number; sun: readonly [number, number, number]; sky: Tone }
  climate: { mean_k: number; lapse_k_m: number; swing_k: number; wind_m_s: number; wind_from: number }
  volatiles: Volatile[]
  /** Beds from the top down, each with its thickness; the last goes on. */
  crust: { rock: Rock; thick_m: number }[]
  dip: number
  /** Rise of the ground by deep forces, and its age since it was last renewed. */
  uplift_m_my: number
  /** Blocks that slip past each other along faults. */
  faults_m_my: number
  relief_m: number
  age_my: number
  /** How often things strike, compared with the Moon today. The fiercer rain
   * of early times, and the shield of air, are accounted for below. */
  impacts: number
  /** Loose material that wind can carry, as an even layer. */
  sand_m: number
  sand_size_m: number
  sand_tone?: Tone
  life?: { founders: string[]; vigour: number } | null
}

const gas = 8.314
/** What the physics allows on this world. All scales below are derived. */
export type Regime = ReturnType<typeof regime>
export function regime(w: World) {
  const g = w.gravity_m_s2,
    rock = w.crust[0].rock
  // Culmann: the highest vertical wall that holds under its own weight.
  const wall = (r: Rock) => (3.85 * r.cohesion_pa * 4) / 4 / (r.density_kg_m3 * g)
  // Deep down, weight closes the cracks, so the crust carries far more there
  // than a wall does: 9 km on Earth, 26 km on Mars. Ice gives way sooner. Small
  // bodies could hold anything, up to a share of their own size.
  const deep = w.crust.reduce((a, b) => (b.thick_m > a.thick_m ? b : a)).rock
  const carries = Math.min(
    ((deep.grain === 'ice' ? 40 : 400) * deep.cohesion_pa) / (deep.density_kg_m3 * g),
    0.3 * w.radius_m,
  )
  const escape = Math.sqrt(2 * g * w.radius_m)
  // Impactors arrive if they are heavier than the air they sweep through.
  const column = w.air.pressure_pa / g,
    smallest = (2 * column) / 3000
  const crater = (body: number) =>
    1.161 *
    pow(3000 / rock.density_kg_m3, 1 / 3) *
    pow(body, 0.78) *
    pow(17000, 0.44) *
    pow(g, -0.22) *
    0.89
  const bowl = 19000 * (1.62 / g)
  // Wind lifts grains when its drag beats weight and stickiness (Shao, Lu 2000).
  const air = w.air.density_kg_m3,
    d = w.sand_size_m
  const lift = air > 0 ? Math.sqrt(0.0123 * ((2650 * g * d) / air + 3e-4 / (air * d))) : Infinity
  const drag = w.climate.wind_m_s * 0.055
  // Once grains fly, their impacts keep others flying at a lower speed. The
  // gap is wide in thin air, which is why Mars has storms at all.
  const keep = lift * clamp(0.8 - 0.1 * pow(0.6 / Math.max(air, 1e-9), 0.25), 0.12, 0.8)
  const wind = air > 0 && w.sand_m > 0 ? rise(drag / keep, 0.75, 1.6) : 0
  const wave = air > 0 ? 53 * (2650 / air) * d : Infinity
  // Dust stays up if it settles more slowly than the air stirs.
  const settle = air > 0 ? (2650 * g * 4e-6 * 4e-6) / (18 * w.air.viscosity_pa_s) : Infinity
  const haze = air > 0 ? wind * clamp(0.03 / settle) : 0

  const states = w.volatiles.map((v) => {
    const t = w.climate.mean_k
    const warm = rise(t, v.freezes_k - 12, v.freezes_k + 6),
      cool = 1 - rise(t, v.boils_k - 4, v.boils_k + 8)
    return { ...v, runs: v.boils_k > v.freezes_k ? warm * cool : 0, gone: 1 - cool }
  })
  // Work of running liquid on its bed, Earth's rain on granite = 1.
  const runoff = states.reduce(
    (sum, v) =>
      sum +
      ((v.falls_m_y * (v.liquid_kg_m3 / 1000) * g) / 9.81 / 1) * pow(0.001 / v.viscosity_pa_s, 0.1),
    0,
  )
  const swing = w.climate.swing_k
  // Frost breaks rock where the temperature keeps crossing the freezing point.
  const frostwork =
    Math.min(1, swing / 10) *
    states.reduce(
      (sum, v) =>
        sum +
        v.falls_m_y *
          exp(-(((w.climate.mean_k - v.freezes_k) / 22) * ((w.climate.mean_k - v.freezes_k) / 22))),
      0,
    )
  const reaction = Math.min(
    4,
    states.reduce((sum, v) => sum + v.falls_m_y * v.runs, 0) *
      exp((-5000 / gas / Math.max(40, w.climate.mean_k)) * 4 + 8.35),
  )
  // Craters that ground of this age holds, against ground of 3500 million
  // years (Neukum 2001): far more before that time than after it.
  const struck = (my: number) => 5.44e-14 * (exp(0.00693 * my) - 1) + 8.38e-7 * my
  // How far the ground lies open to small impacts: 1 without air, 0 once the
  // air stops them.
  const bare = 1 - rise(w.air.pressure_pa, 5, 500)
  const weathers =
    40 * frostwork + 110 * reaction + 0.02 * smooth(swing / 200) + 0.0024 * bare * w.impacts
  // Frost, roots and swelling move soil evenly. Small impacts stir small
  // things more slowly than large ones (Fassett 2022).
  const kneads = 1e-6 * smooth(swing / 200) + 0.009 * Math.min(1, frostwork + reaction),
    shakes = 5.5e-6 * bare * w.impacts
  const stirs = (cell: number) =>
    (kneads + shakes * pow(Math.min(1, (3 * cell) / 210), 0.9)) / (kneads + shakes + 1e-30)
  const abrades = 0.05 * wind
  // Early ground was struck, and so stirred, more often than its age says.
  const often = struck(w.age_my) / struck(3500) / (w.age_my / 3500)
  return {
    /** Highest vertical wall of the uppermost rock. */
    wall_m: wall(rock),
    wall,
    /** The same once weather has worked on it: rot and frost open the cracks,
     * so wet ground has slopes where dry ground has cliffs. */
    stands: (r: Rock) => wall(r) / (1 + weathers / 12),
    /** Tangent of the angle at which loose ground comes to rest. */
    rest: 0.65,
    /** Craters: smallest that the air lets through, where bowls give way to
     * flat floors, how many there are, and whether fine debris stays. */
    crater_m: Math.max(0.05, smallest > 0.001 ? crater(smallest) : 0.05),
    bowl_m: bowl,
    impacts: (w.impacts * struck(w.age_my)) / struck(3500),
    flux: w.impacts,
    /** Impacts since the ground formed, against the same time at today's rate. */
    early: (kneads + shakes * pow(Math.max(1, often), 0.2)) / (kneads + shakes + 1e-30),
    shattered_m: bare * Math.min(60, 9 * Math.sqrt((w.impacts * w.age_my * often) / 3500)),
    fines: rise(escape, 2, 220),
    /** Wind: 0 still to 1 always moving, and the first wavelength of dunes. */
    wind,
    dune_m: wave,
    /** Dunes merge and grow until the stirred layer of air stops them. */
    great_dune_m: Math.min(w.air.stirred_m, wave * 600),
    /** Ripples: about 3500 times the thickness of the layer of air that sticks
     * to the ground. A hand wide on Earth, two metres on Mars. */
    ripple_m: air > 0 ? (3500 * w.air.viscosity_pa_s) / air / Math.max(drag, 1e-9) : Infinity,
    /** Rock worn away by blown sand, in metres per million years. */
    abrades,
    haze,
    /** Height in which rising air loses most of its vapour. */
    vapour_m: air > 0 ? (0.26 * w.air.pressure_pa) / (air * g) : Infinity,
    states,
    runoff,
    /** Loose ground made per million years, in metres, on bare rock. */
    weathers,
    /** Depth of loose ground that keeps weather or small impacts off the rock. */
    cover_m: mix(0.7, 3, bare),
    /** Time in which fresh rock takes on the colour of its surroundings. */
    fades_my:
      1 /
      (bare * (Math.max(0.1, w.impacts) / 400) +
        (1 - bare) * 0.5 * (0.05 + reaction + frostwork + 40 * abrades)),
    bare,
    /** Height above or below the level of the world that its crust can carry. */
    carries_m: carries,
    /** Loose ground creeps downhill by frost, roots or shaking, in m2 per year
     * (Moon: 5.5e-6, Fassett and Thomson 2014), and the share of it that acts
     * on things a few cells wide. */
    creeps: kneads + shakes,
    stirs,
    /** Millions of years until ground of a size has lost its earlier form. */
    memory: (size: number) =>
      1 /
      ((8 * 1e6 * (kneads + shakes) * stirs(size / 3)) / (size * size) +
        (0.4 * Math.min(weathers, 300) + w.uplift_m_my + 2 * abrades) / size +
        1e-12),
    skin: clamp(reaction * 1.4 + (air > 0 ? 0.35 : 0)),
  }
}

/** Shares of frozen and liquid volatile at a temperature and place. */
export function phase(v: Volatile, kelvin: number) {
  const melt = rise(kelvin, v.freezes_k - 3, v.freezes_k + 4)
  return { frozen: 1 - melt, liquid: melt * (1 - rise(kelvin, v.boils_k - 2, v.boils_k + 5)) }
}
