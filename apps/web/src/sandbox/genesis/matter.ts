import {
  clamp,
  child,
  cos,
  exp,
  exp2,
  fractal,
  log2,
  mix,
  noise,
  rise,
  sin,
  smooth,
  type Key,
} from './exact.ts'
import { phase, type Tone } from './world.ts'
import { bed, between, temperature, type Ground } from './processes.ts'

// What lies at a point and how it looks, from continuous causes: heat,
// liquid, depth of soil, slope, light and age. No list of biomes, and so no
// borders to blend. A snow line is where it stays below freezing.

export type Place = {
  height: number
  /** Slope as rise over run, towards x and z. */
  slope: number
  sx: number
  sz: number
  kelvin: number
  /** 0 dry to 1 soaked. */
  moist: number
  /** Depth of loose ground a root can use. */
  soil: number
  /** Share of the light that arrives over a day, 0 to 1. */
  light: number
  frozen: number
  /** Depth of standing liquid. */
  pool: number
  sand: number
  fresh: number
}
export function place(g: Ground, x: number, z: number): Place {
  const { n, cell, world } = g
  const u = Math.min(n - 1.001, Math.max(0, (x - g.x0) / cell)),
    v = Math.min(n - 1.001, Math.max(0, (z - g.z0) / cell))
  const i = Math.floor(u),
    j = Math.floor(v),
    a = u - i,
    b = v - j
  const p = j * n + i
  const read = (f: (p: number) => number) =>
    mix(mix(f(p), f(p + 1), a), mix(f(p + n), f(p + n + 1), a), b)
  const height = read((q) => g.rock[q] + g.loose[q])
  const at = (q: number) => g.rock[q] + g.loose[q]
  // Slopes run on from cell to cell, so nothing that follows them shows the grid.
  const east = (q: number) => {
    const c = q % n,
      lo = c > 0 ? q - 1 : q,
      hi = c < n - 1 ? q + 1 : q
    return (at(hi) - at(lo)) / ((hi - lo) * cell)
  }
  const south = (q: number) => {
    const lo = q >= n ? q - n : q,
      hi = q < n * (n - 1) ? q + n : q
    return (at(hi) - at(lo)) / (((hi - lo) / n) * cell)
  }
  const sx = read(east),
    sz = read(south)
  const slope = Math.sqrt(sx * sx + sz * sz)
  const kelvin = temperature(g, p, height, sx, sz)
  let level = -Infinity
  for (const q of [p, p + 1, p + n, p + n + 1]) level = Math.max(level, g.pool[q])
  const pool = Math.max(0, level - height)
  // Liquid in the ground: what falls, what gathers, what the pool lifts.
  let falls = 0
  for (const s of g.regime.states) falls += s.falls_m_y * phase(s, kelvin + 4).liquid
  // What the light and warmth take back out of the ground.
  let dries = 0
  for (const s of g.regime.states)
    dries = Math.max(
      dries,
      0.6 * (world.light.flux_w_m2 / 1000) * exp2(Math.min(6, (kelvin - s.freezes_k - 14) / 9)),
    )
  falls *= read((q) => g.rain[q])
  const gathers = read((q) => 1.6 * log2(1 + g.drain[q] / 12000)) - 2.2 * log2(0.04 + slope)
  const moist = clamp(
    (falls / (falls + dries + 1e-9)) * (0.72 + 0.06 * gathers) +
      0.7 * read((q) => (g.pool[q] > -Infinity ? exp(-Math.max(0, height - g.pool[q]) / 2.5) : 0)),
  )
  const l = Math.sqrt(1 + slope * slope),
    [lx, ly, lz] = world.light.sun
  const light = clamp((0.35 + 0.65 * Math.max(0, (-sx * lx + ly - sz * lz) / l)) * 1.25)
  // Weather keeps making a thin soil wherever the slope can hold it.
  const loose = Math.max(
    read((q) => g.loose[q]),
    0.6 * (1 - exp(-g.regime.weathers / 40)) * (1 - rise(slope, 0.5, 0.95)),
  )
  let frozen = 0
  for (const s of g.regime.states) {
    if (s.falls_m_y <= 0) continue
    const cold = phase(s, kelvin).frozen
    // Steep faces shed it, hollows and lee sides keep it.
    const ice = read((q) => g.ice[q])
    const clings = 1 - rise(slope, 0.75 - 0.2 * fractal(child(g.key, 31), x / 40, 0, z / 40, 4), 1.35)
    frozen = Math.max(frozen, cold * clings * rise(s.falls_m_y, 0.0005, 0.02), rise(ice, 1, 12) * cold)
  }
  return {
    height,
    slope,
    sx,
    sz,
    kelvin,
    moist,
    soil: loose,
    light,
    frozen,
    pool,
    sand: read((q) => g.sand[q]),
    fresh: read((q) => g.fresh[q]),
  }
}

/** Colour of bare ground at a place: rock, its skin, loose ground, sand. */
export function mineral(g: Ground, at: Place, x: number, z: number, detail: Key): Tone {
  const { world } = g
  const b = bed(g, x, z, at.height - at.soil, at.slope * g.cell)
  const old = g.regime.skin * (1 - 0.75 * at.fresh)
  const mottle = fractal(detail, x / 61, at.height / 61, z / 61, 5)
  const band = b.rock.bedded * 0.35 * clamp(log2(b.hard) / 2.2, -1, 1)
  const bare = (k: number) =>
    mix(b.rock.tone[k], b.rock.skin[k], clamp(old + 0.5 * mottle)) * (1 + band + 0.5 * mottle)
  // Broken fine, rock gets paler; space and age darken it again.
  const air = world.air.pressure_pa > 10
  const fines = (k: number) => {
    const t = mix(b.rock.tone[k], b.rock.skin[k], air ? 0.65 : 0.85 * (1 - at.fresh))
    return t * (1.05 + 0.35 * mottle)
  }
  const dusty = rise(at.soil, 0.05, 0.9) * (1 - rise(at.slope, 0.62, 0.95))
  const sorted = rise(at.sand * at.soil, 0.3, 2.5)
  const damp = 1 - 0.45 * at.moist * (world.air.pressure_pa > 0 ? 1 : 0)
  const tone = [0, 1, 2].map((k) => {
    let c = mix(bare(k), fines(k), dusty)
    if (world.sand_tone) c = mix(c, world.sand_tone[k] * (1 + 0.25 * mottle), sorted)
    // Fine dust settles on what is level, wherever air carries it.
    c = mix(
      c,
      world.sand_tone ? mix(world.crust[0].rock.skin[k], c, 0.4) : c,
      g.regime.haze * 0.5 * (1 - rise(at.slope, 0.2, 0.8)) * (1 - sorted),
    )
    return Math.max(0.004, c * damp)
  })
  return tone as unknown as Tone
}
export function condensed(g: Ground, at: Place): Tone {
  let best = g.regime.states[0],
    most = -1
  for (const s of g.regime.states) {
    const f = phase(s, at.kelvin).frozen * Math.min(1, s.falls_m_y * 50) * (s.solid_tone[1] + 0.1)
    if (f > most) {
      most = f
      best = s
    }
  }
  return best.solid_tone
}

/** What grows at a place, from warmth, liquid, soil and slope. The two shares
 * are continuous, so grass thins out into desert and forest into snow. */
export function plants(g: Ground, at: Place, x: number, z: number, detail: Key) {
  if (!g.world.life) return { grass: 0, wood: 0 }
  const patchy = 0.6 * fractal(detail, x / 420, 7, z / 420, 6, 0.6)
  const stands =
    rise(at.kelvin + 1.5 * patchy, 273, 280) *
    (1 - rise(at.slope, 0.8, 1.5)) *
    (1 - at.frozen) *
    (at.pool > 0 ? 0 : 1)
  const grass = stands * rise(at.moist + 0.12 * patchy, 0.05, 0.3) * rise(at.soil, 0.02, 0.4)
  const wood =
    stands *
    rise(at.kelvin + 1.5 * patchy, 275.5, 280.5) *
    rise(at.moist + 0.28 * patchy, 0.2, 0.46) *
    rise(at.soil, 0.15, 0.8)
  return { grass, wood }
}
/** The colour of a place with everything that lies or grows on it. */
export function cover(g: Ground, at: Place, x: number, z: number, detail: Key): Tone {
  let c: Tone = mineral(g, at, x, z, detail)
  const { grass, wood } = plants(g, at, x, z, detail)
  const dry = 1 - rise(at.moist, 0.12, 0.5)
  const over = (t: Tone, s: number) =>
    (c = [mix(c[0], t[0], s), mix(c[1], t[1], s), mix(c[2], t[2], s)])
  if (grass > 0) over([mix(0.07, 0.24, dry), mix(0.105, 0.19, dry), mix(0.03, 0.08, dry)], grass * 0.92)
  if (wood > 0) over([0.022, 0.036, 0.014], wood * 0.92)
  if (at.frozen > 0)
    over(condensed(g, at), rise(at.frozen + 0.35 * fractal(detail, x / 23, 1, z / 23, 4), 0.3, 0.62))
  return c
}
/** Ripples on sand, in metres of height: steep on the lee side, wandering, and
 * forked where two trains meet. They follow the wind near the ground. */
export function ripples(g: Ground, at: Place, x: number, z: number, detail: Key) {
  const wave = g.regime.ripple_m
  const cover =
    rise(at.sand * at.soil, 0.05, 0.5) * (1 - rise(at.slope, 0.35, 0.6)) * rise(g.regime.wind, 0, 0.3)
  if (cover <= 0 || wave < g.cell * 4 || at.pool > 0) return 0
  const c = cos(g.world.climate.wind_from),
    s = sin(g.world.climate.wind_from)
  const u = (c * x + s * z) / wave,
    v = (c * z - s * x) / wave
  const bend = 1.5 * noise(detail, u / 9, 3.3, v / 14) + 0.5 * noise(detail, u / 3.1, 6.1, v / 4.3)
  const t = u + bend - Math.floor(u + bend)
  const form = t < 0.68 ? smooth(t / 0.68) : 1 - smooth((t - 0.68) / 0.32)
  return (
    wave *
    0.085 *
    cover *
    (form - 0.5) *
    (0.55 + 0.9 * rise(noise(detail, u / 6, 8.8, v / 3.4), -0.4, 0.4))
  )
}
/** Stones that lie about, as the share of the ground they cover, the size of
 * the largest and how far liquid carried them. Slow weather leaves stones where fast
 * weather leaves soil. Cliffs drop them, impacts throw them out, and streams
 * carry and round them. On a body so light that dust escapes, they are all
 * there is. */
export function litter(g: Ground, at: Place, x: number, z: number, detail: Key) {
  const { regime: r, world: w } = g
  const b = bed(g, x, z, at.height - at.soil, at.slope * g.cell)
  const flow = r.runoff * Math.max(0, ...r.states.map((s) => s.runs))
  const wet =
    flow > 0
      ? rise(log2(between(g, (p) => g.drain[p], x, z)), 15, 21) * (1 - rise(at.slope, 0.1, 0.4))
      : 0
  const slow = 1 / (1 + r.weathers / 4)
  const steep = rise(at.slope, 0.3, 0.62)
  const patch = 0.07 + 3.6 * rise(fractal(detail, x / 31, 2.2, z / 31, 6, 0.72), 0, 0.65)
  // Streams wash the sand away and leave what is too heavy.
  const buried = 1 - 0.97 * rise(at.sand * at.soil, 0.3, 1.6) * (1 - wet)
  const share =
    (0.09 * slow +
      0.3 * steep * (0.3 + 0.7 * slow) +
      0.35 * at.fresh +
      0.2 * wet +
      0.6 * (1 - r.fines)) *
    patch *
    buried *
    (1 - at.frozen)
  return {
    share: clamp(share, 0, 0.75),
    largest: b.rock.cracks_m * mix(0.8, 1.6, steep + (1 - r.fines)),
    travel: 0.05 + 6 * wet + (w.air.density_kg_m3 > 0 ? 0.1 : 0),
    rock: b.rock,
  }
}
export { noise }
