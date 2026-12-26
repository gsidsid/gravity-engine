import { clamp, child, exp, fractal, log2, mix, noise, rise, type Key } from './exact.ts'
import { phase, type Tone } from './world.ts'
import { bed, temperature, type Ground } from './processes.ts'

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
  const u = Math.min(n - 1.001, Math.max(0, x / cell)),
    v = Math.min(n - 1.001, Math.max(0, z / cell))
  const i = Math.floor(u),
    j = Math.floor(v),
    a = u - i,
    b = v - j
  const p = j * n + i
  const read = (f: (p: number) => number) =>
    mix(mix(f(p), f(p + 1), a), mix(f(p + n), f(p + n + 1), a), b)
  const height = read((q) => g.rock[q] + g.loose[q])
  const at = (q: number) => g.rock[q] + g.loose[q]
  const sx = mix(at(p + 1) - at(p), at(p + n + 1) - at(p + n), b) / cell,
    sz = mix(at(p + n) - at(p), at(p + n + 1) - at(p + 1), a) / cell
  const slope = Math.sqrt(sx * sx + sz * sz)
  const kelvin = temperature(g, p, height, sx, sz)
  let level = -Infinity
  for (const q of [p, p + 1, p + n, p + n + 1]) level = Math.max(level, g.pool[q])
  const pool = Math.max(0, level - height)
  // Liquid in the ground: what falls, what gathers, what the pool lifts.
  let falls = 0
  for (const s of g.regime.states) falls += s.falls_m_y * phase(s, kelvin + 4).liquid
  const gathers = read((q) => log2(g.drain[q] / (cell * cell))) - 2.2 * log2(0.04 + slope)
  const moist = clamp(0.62 * rise(falls, 0.02, 1.1) * (0.55 + 0.07 * gathers) + (level > -Infinity ? 0.7 * exp(-(height - level) / 2.5) : 0))
  const l = Math.sqrt(1 + slope * slope),
    [lx, ly, lz] = world.light.sun
  const light = clamp((0.35 + 0.65 * Math.max(0, (-sx * lx + ly - sz * lz) / l)) * 1.25)
  const loose = read((q) => g.loose[q])
  let frozen = 0
  for (const s of g.regime.states) {
    if (s.falls_m_y <= 0) continue
    const cold = phase(s, kelvin).frozen
    // Steep faces shed it, hollows and lee sides keep it.
    const ice = read((q) => g.ice[q])
    const clings = 1 - rise(slope, 0.75 - 0.2 * fractal(child(g.key, 31), x / 40, 0, z / 40, 4), 1.35)
    frozen = Math.max(frozen, cold * clings * rise(s.falls_m_y, 0.0005, 0.02), rise(ice, 1, 12) * cold)
  }
  return { height, slope, sx, sz, kelvin, moist, soil: loose, light, frozen, pool, sand: read((q) => g.sand[q]), fresh: read((q) => g.fresh[q]) }
}

/** Colour of bare ground at a place: rock, its skin, loose ground, sand. */
export function mineral(g: Ground, at: Place, x: number, z: number, detail: Key): Tone {
  const { n, cell, world } = g
  const p = Math.min(n - 1, Math.round(z / cell)) * n + Math.min(n - 1, Math.round(x / cell))
  const b = bed(g, p, at.height - at.soil)
  const old = g.regime.skin * (1 - 0.75 * at.fresh)
  const mottle = fractal(detail, x / 61, at.height / 61, z / 61, 5)
  const band = b.rock.bedded * 0.35 * clamp(log2(b.hard) / 2.2, -1, 1)
  const bare = (k: number) => mix(b.rock.tone[k], b.rock.skin[k], clamp(old + 0.5 * mottle)) * (1 + band + 0.5 * mottle)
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
    c = mix(c, world.sand_tone ? mix(world.crust[0].rock.skin[k], c, 0.4) : c, g.regime.haze * 0.5 * (1 - rise(at.slope, 0.2, 0.8)) * (1 - sorted))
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
export { noise }
