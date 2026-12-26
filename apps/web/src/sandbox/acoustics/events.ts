import { limit, type Listening } from './flight.ts'

export type Shot =
  | 'touchdown'
  | 'crash'
  | 'splash'
  | 'clank'
  | 'creak'
  | 'bay'
  | 'skid'
  | 'thunder'
  | 'latch'
  | 'suspension'
  | 'thermal'
  | 'chain'
export type Excitation = 'plate' | 'glass'
export type Strike = {
  sound: Shot | Excitation
  at: number
  gain: number
  rate: number
  pan: number
  delay: number
  // Point sources are relative to the listener (x right, y up, z back).
  // The large stereo field recordings keep their original stereo image.
  point?: [number, number, number]
}

export function sameFlight(a: Listening, b: Listening) {
  return b.time >= a.time && a.mission === b.mission && a.seed === b.seed && a.pod === b.pod
}

// Deterministic, sparse strike times in simulation seconds. Crossing a slot
// at a lower frame rate still strikes once, and seeking does not restart a
// random stream. A large warp or a gap never produces a burst of catch-up.
function noise(index: number, salt: number) {
  let n = Math.imul(index ^ salt, 0x7feb352d)
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}

function* pulses(a: Listening, b: Listening, period: number, salt: number, chance: number) {
  if (chance <= 0 || b.time <= a.time || b.time - a.time > 1) return
  const index = Math.floor(b.time / period)
  for (let i = Math.max(index - 2, Math.floor(a.time / period)); i <= index; i++) {
    const at = (i + 0.08 + noise(i, salt ^ b.seed) * 0.84) * period
    if (at > a.time && at <= b.time && noise(i, salt + 1) < chance)
      yield { at, value: noise(i, salt + 2) }
  }
}

/** Scheduling is side-effect free. A stopped flight can still operate its
 * lift, so bay edges depend on positions, never on the physics clock. */
export function events(a: Listening | undefined, b: Listening, active: boolean) {
  const hits: Strike[] = []
  let moving = false
  if (!a || !sameFlight(a, b)) return { hits, moving }
  const { pitch, cockpit, strain, slip } = b
  function hit(
    sound: Strike['sound'],
    gain: number,
    rate: number,
    pan: number,
    delay = 0,
    point?: Strike['point'],
    at = b.time,
  ) {
    if (gain > 0.002)
      hits.push({
        sound,
        at,
        gain: limit(gain),
        rate: limit(rate, 0.4, 1.8),
        pan: limit(pan, -1, 1),
        delay,
        point,
      })
  }
  function hardware(
    sound: 'clank' | 'latch' | 'creak' | 'chain' | 'suspension',
    gain: number,
    rate: number,
    side: number,
    delay = 0,
    at = b.time,
  ) {
    hit(sound, gain * (cockpit ? 1 : 0.63), rate * pitch, side, delay, [1.1 * side, -0.54, 0.48], at)
  }

  // The primary impulse is on the recorded contact edge, even when the
  // UI has already paused flight. The solver reports deck-relative speed
  // including vertical wave velocity. Orbital ground speed is irrelevant.
  if (!a.ended && b.ended) {
    const energy = Math.sqrt(limit(b.impact / 55))
    const side = limit(slip + 0.1, -0.65, 0.65)
    if (b.crash || b.landed) {
      const load = 0.24 + 0.76 * energy
      hit(
        'plate',
        (0.27 + 0.41 * load) * (b.water ? 0.64 : 1),
        pitch * (1.06 - 0.27 * energy),
        side * 0.16,
      )
      if (b.water) {
        hit('splash', 0.42 + 0.53 * energy, 1.12 - 0.27 * energy, side * 0.43, 0.007)
        hardware('creak', 0.12 + 0.21 * energy, 0.74, -side, 0.19)
      } else {
        hit(
          b.crash ? 'crash' : 'touchdown',
          0.39 + 0.47 * energy,
          pitch * (b.hard ? 1.08 : 0.85) * (1 - 0.15 * energy),
          side * 0.51,
          0.005,
        )
        if (b.slide > 1.4)
          hit('skid', Math.min(0.43, b.slide * 0.058), b.hard ? 1.03 : 0.78, -side, 0.044)
        hardware(b.landed ? 'suspension' : 'chain', (b.hard ? 0.42 : 0.28) * load, 0.91, -0.78, 0.061)
        hardware('latch', 0.23 * load, 0.79, 0.69, 0.137)
        if (b.landed) hit('plate', 0.13 * load, 1.23 * pitch, 0.18, 0.19)
      }
      if (b.crash) {
        hardware('clank', 0.35 * load, 0.64, 0.78, 0.13)
        hit('plate', 0.33 * load, pitch * 0.66, -0.31, 0.092)
      }
    } else if (b.failed) {
      // A thermal failure aloft is a frame break, not ground contact.
      hardware('creak', 0.44, 0.68, -0.68)
      hit('plate', 0.46, pitch * 1.33, 0.13, 0.045)
      hardware('clank', 0.25, 0.82, 0.74, 0.12)
    }
  }
  if (a.berth===b.berth && (active || b.landed) && b.near > 0.003 && a.near > 0.003 && !b.crash) {
    const door = Math.abs(b.open - a.open) > 1e-6
    const lift = Math.abs(b.lift - a.lift) > 1e-6
    moving = door || lift
    if (moving) {
      if ((door && (a.open === 0 || a.open === 1)) || (lift && (a.lift === 0 || a.lift === 1)))
        hit('bay', 0.43 * b.near, lift ? 0.78 : 1.02, b.pan)
      if ((door && (b.open === 0 || b.open === 1)) || (lift && (b.lift === 0 || b.lift === 1))) {
        hit('latch', 0.53 * b.near, lift ? 0.72 : 0.96, b.pan, 0, [b.pan, door ? 1.2 : -1, -0.72])
        hit('plate', 0.24 * b.near, pitch * 0.8, b.pan * 0.3, 0.023)
      }
    }
  }
  if (!active || b.ended || b.time <= a.time) return { hits, moving }

  // Sudden changes in load ring the mount. Sustained buffet, differential
  // expansion and precipitation have independent, non-periodic onsets.
  const kick = Math.abs(strain - a.strain)
  if (kick > 0.18) hit('plate', 0.21 * kick, 1.2 * pitch, slip * 0.27)
  for (const { at, value: bolt } of pulses(a, b, 0.24, 31, strain * strain * 0.87))
    hardware(
      bolt < 0.4 ? 'chain' : 'clank',
      0.11 * strain,
      0.91 + 0.56 * bolt,
      bolt < 0.5 ? -0.91 : 0.83,
      0,
      at,
    )
  for (const { at, value: flex } of pulses(a, b, 1.67, 761, 0.56 * strain + 0.31 * b.hot))
    hardware('creak', 0.11 * b.hot + 0.17 * strain, 0.77 + 0.33 * flex, 2 * flex - 1, 0, at)
  for (const { at, value: cooling } of pulses(a, b, 0.73, 2811, b.hot * (1 - 0.77 * b.heat)))
    hit(
      'thermal',
      0.12 * b.hot * (cockpit ? 1 : 0.48),
      0.83 + 0.47 * cooling,
      0,
      0,
      [cooling < 0.5 ? 0.69 : -0.7, 0.9, 0.4],
      at,
    )
  if (cockpit) {
    const spray = limit(b.rain + 0.47 * b.snow + 0.35 * b.grit + 0.58 * b.wash * b.sea)
    for (const { at, value: drop } of pulses(a, b, 0.078, 1147, Math.sqrt(spray) * 0.68)) {
      const side = limit(1.85 * drop - 0.92 + b.windward * 0.34, -1, 1)
      hit(
        'glass',
        0.051 * Math.sqrt(spray),
        0.77 + drop * 0.75,
        side,
        0,
        [side, 0.18 + 0.6 * drop, -0.87],
        at,
      )
    }
  }
  for (const { at, value: storm } of pulses(a, b, 15.7, 7103, limit((b.rain - 0.48) * 2)))
    hit('thunder', cockpit ? 0.13 : 0.23, 0.87 + 0.19 * storm, storm - 0.5, 0, undefined, at)
  if (hits.length > 1) hits.sort((x, y) => x.at - y.at)
  return { hits, moving }
}
