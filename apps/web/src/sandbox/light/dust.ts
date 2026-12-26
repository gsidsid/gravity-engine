// Fine dust in the air over dry ground, from what the simulation reports. No
// memory: the same moment always looks the same, however it was reached.
import type { Air as Weather } from './climate'

/** Metres of height over which the dust falls to a third, as `depth_m` in
 * crates/environment/src/planet/dust.rs for the worlds of the sandbox. */
export const dustDepth = 1200
/** Dust devils drawn at a time. */
export const whirlCount = 3

export type DustyAir = {
  /** Share of light that a kilometre of air takes at the ground. */
  loss_per_km: number
  tone: [number, number, number]
  /** Share of the ground under the craft that is loose and dry, on a world that
   * says what its soil is. */
  bare?: number
  /** The same for snow that stays. */
  lying?: number
  /** Share of the land around that stands in still water. */
  marshy?: number
  /** Loss per km in the fog at the ground, and the height over which it thins. */
  fog_per_km: number
  fog_m: number
  /** Height of the ground near the craft, in the picture. */
  foot: number
  /** How far the wind has blown, east and south, in the axes of the picture. */
  run: [number, number]
  /** Foot and height, then lean, strength and turn, four numbers for each. */
  whirls: number[]
  turns: number[]
}
/** What the land says about its soil at a place. See land/reading.ts. */
export type Soils = {
  go(east: number, south: number): boolean
  iron(): number
  pale(): number
  pan(): number
  sand(): number
  heat(): number
  cover(kind: number): number
  /** Metres of still water, under 0 on dry ground. */
  pool?(): number
}

export const clearAir = (): DustyAir => ({
  loss_per_km: 0,
  fog_per_km: 0,
  fog_m: 50,
  tone: toneOf(0.5, 0.63),
  foot: 0,
  run: [0, 0],
  whirls: Array(4 * whirlCount).fill(0),
  turns: Array(4 * whirlCount).fill(0),
})

const clamp = (x: number) => Math.min(1, Math.max(0, x))
const ease = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
/** Metres squared of shadow that a kilogram casts, as the simulation has it. */
const shadow_m2_kg = 600
/** A dark thing is lost from sight in the densest storm after 350 m. */
const most = 3.912 / 0.35

/** Loss per km near the ground, from the dust at a height above it. */
export function lossOf(dust_kg_m3: number, above_m: number) {
  return Math.min(most, shadow_m2_kg * 1000 * dust_kg_m3 * Math.exp(Math.min(6, Math.max(0, above_m) / dustDepth)))
}
/** Loss per km in fog, as `observe` in the simulation has it. */
export function fogOf({ fog = 0, fog_top_m = 0 }: { fog?: number; fog_top_m?: number }, above_m: number) {
  return 28 * fog * fog * Math.exp((-2 * Math.max(0, above_m)) / Math.max(1, fog_top_m))
}
/** Sight in km without dust and fog, which are drawn on their own. */
export function sightWithout(sight_km: number, dust_kg_m3: number, fog_per_km = 0) {
  const other = 3.912 / sight_km - shadow_m2_kg * 1000 * dust_kg_m3 - fog_per_km
  return 3.912 / Math.max(3.912 / 80, other)
}

/** Colour of dust, linear, from the iron in the ground and how pale it is. */
export function toneOf(iron: number, pale: number): [number, number, number] {
  const grey = 0.1 + 0.32 * pale
  return [grey * (1.02 + 0.36 * iron), grey * (0.97 - 0.26 * iron), grey * (0.9 - 0.52 * iron)]
}
/** The haze comes from all the land around, not from the spot below. */
const around: readonly [number, number][] = [
  [0, 0],
  [1500, 0],
  [-1500, 0],
  [0, 1500],
  [0, -1500],
]
function soilOf(into: DustyAir, soils: Soils, at: readonly [number, number]) {
  let iron = 0,
    pale = 0,
    all = 0,
    marshy = 0
  for (const [i, [x, z]] of around.entries()) {
    soils.go(at[0] + x, at[1] + z)
    const bare = clamp(soils.sand() + soils.pan() + 0.5 * soils.cover(5))
    if (!i) {
      into.bare = bare
      into.lying = clamp(soils.cover(6))
    }
    marshy += clamp(3 * (soils.pool?.() ?? -1)) / around.length
    // Bare ground gives the dust. Where there is none, any soil will do.
    const share = bare + 0.01
    iron += share * soils.iron()
    pale += share * soils.pale()
    all += share
  }
  into.marshy = marshy
  into.tone = toneOf(iron / all, pale / all)
}

function chance(a: number, b: number, c: number, d: number) {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35) ^ Math.imul(c, 0x27d4eb2f) ^ Math.imul(d + 1, 0x165667b1)
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d)
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39)
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296
}
const cell_m = 700,
  life_s = 100

export type Whirl = { east: number; south: number; height_m: number; strength: number; turn: number }
/** Dust devils near a place. The sun must heat bare dry ground, and wind that
 * is too strong mixes the air before a whirl can stand. */
export function whirlsNear(east: number, south: number, seconds: number, air: Weather, sunHeight: number, loss_per_km: number, cloud = 0): Whirl[] {
  const wind = air.steady_m_s ?? air.wind_m_s,
    speed = Math.hypot(wind[0], wind[2])
  const fit = ease(0.12, 0.45, sunHeight) * (1 - ease(0.35, 0.75, cloud)) * (1 - ease(7, 13, speed)) * ease(0.02, 0.06, loss_per_km) * (1 - ease(1, 2.5, loss_per_km))
  if (fit < 0.02) return []
  const found: (Whirl & { away: number })[] = []
  const x = Math.floor(east / cell_m),
    z = Math.floor(south / cell_m)
  for (let i = -2; i <= 2; i++)
    for (let j = -2; j <= 2; j++) {
      const a = x + i,
        b = z + j,
        time = seconds / life_s + chance(a, b, 0, 0),
        round = Math.floor(time),
        age = time - round
      if (chance(a, b, round, 1) > 0.2) continue
      // It goes with the wind, and the middle of its way is in its own cell.
      const ride = (age - 0.5) * life_s * 0.8,
        e = (a + chance(a, b, round, 2)) * cell_m + wind[0] * ride,
        s = (b + chance(a, b, round, 3)) * cell_m + wind[2] * ride,
        size = chance(a, b, round, 4),
        away = Math.hypot(e - east, s - south)
      found.push({
        east: e,
        south: s,
        // Most are small.
        height_m: 35 + 190 * size ** 3,
        strength: fit * ease(0, 0.18, age) * (1 - ease(0.7, 1, age)) * (1 - ease(1200, 1500, away)),
        turn: seconds * (1.5 - 0.7 * size) * (chance(a, b, round, 5) > 0.5 ? 1 : -1),
        away,
      })
    }
  return found.sort((p, q) => p.away - q.away).slice(0, whirlCount)
}

/** `at`: of the craft on its chart, east and south. `eye`: of the lens on the
 * same chart. `floor`: height of the ground at a place, in the picture. */
export function stir(
  into: DustyAir,
  { air, at, above_m, seconds, sunHeight, cloud, run, floor, thrust, soils }: {
    air: Weather & { dust_kg_m3?: number; fog?: number; fog_top_m?: number }
    at: readonly [number, number]
    above_m: number
    seconds: number
    sunHeight: number
    cloud: number
    run: readonly number[]
    floor: (east: number, south: number) => number
    /** Radius around the craft in which its exhaust stirs the air. */
    thrust: number
    /** Only where the world says what its soil is. */
    soils?: Soils
  },
) {
  const loss = lossOf(air.dust_kg_m3 ?? 0, above_m)
  into.loss_per_km = loss < 0.002 ? 0 : loss
  into.bare = into.lying = into.marshy = undefined
  into.fog_per_km = fogOf(air, 0)
  into.fog_m = Math.max(10, (air.fog_top_m ?? 0) / 2)
  if (soils) soilOf(into, soils, at)
  else into.tone = toneOf(0.5, 0.63)
  // Water keeps its warmth through the night. Its vapour condenses a few metres
  // up in the cool still air, until the sun or the wind takes it away.
  const [e, , n] = air.steady_m_s ?? air.wind_m_s
  const steam = 9 * ease(0, 0.35, into.marshy ?? 0) * (1 - ease(2.5, 6.5, Math.hypot(e, n))) * (1 - 0.85 * ease(0.25, 0.75, sunHeight * (1 - 0.6 * cloud)))
  if (steam > into.fog_per_km) {
    into.fog_per_km = steam
    into.fog_m = Math.max(4, (air.fog_top_m ?? 0) / 2)
  }
  into.foot = floor(at[0], at[1])
  if (!Number.isFinite(into.foot)) into.loss_per_km = into.fog_per_km = 0
  into.run = [run[0] - at[0], run[2] - at[1]]
  into.whirls.fill(0)
  into.turns.fill(0)
  if (!into.loss_per_km || above_m > 4000) return
  const wind = air.steady_m_s ?? air.wind_m_s
  whirlsNear(at[0], at[1], seconds, air, sunHeight, loss, cloud).forEach((w, i) => {
    const y = floor(w.east, w.south),
      x = w.east - at[0],
      z = w.south - at[1]
    if (!Number.isFinite(y)) return
    // A jet nearby tears a whirl apart.
    const whole = thrust > 0 ? ease(thrust, 2.5 * thrust, Math.hypot(x, z)) : 1
    into.whirls.splice(4 * i, 4, x, y, z, w.height_m)
    into.turns.splice(4 * i, 4, wind[0] * 0.035, wind[2] * 0.035, w.strength * whole, w.turn % 628.3185)
  })
}

/** The haze of clean air. Worlds with bare ground paint theirs brown, but here
 * the dust is drawn on its own. */
export function withoutDust<T extends { r: number; g: number; b: number }>(painted: Readonly<T>, into: T) {
  const share = ease(0, 0.08, painted.r - painted.b),
    even = 0.3 * painted.r + 0.59 * painted.g + 0.11 * painted.b
  into.r = painted.r + share * (0.94 * even - painted.r)
  into.g = painted.g + share * (1.02 * even - painted.g)
  into.b = painted.b + share * (1.05 * even - painted.b)
  return into
}
