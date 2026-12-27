import type { Eye } from '../../../metropolis/intercity'
import type { Section } from '../section'

const berth = 0.54
const inset = 3 + 6.4 + berth

// Resolve the whole twin track, not the individual 64 m pieces. Only
// the first and last 3 m of the passage are occupied by shuttered lifts.
export function within(p: Section, eye: Eye, range: number) {
  const dx = eye.x - p.x,
    dz = eye.z - p.z
  const x = Math.max(0, Math.abs(dx * p.c - dz * p.s) - (p.u - inset))
  const z = Math.max(0, Math.abs(dx * p.s + dz * p.c) - 2.92)
  const y = eye.y - (p.level - 3.12)
  return p.u > inset && x * x + y * y + z * z <= range * range
}

export function lane(p: Section, side: 1 | -1) {
  // One reversible skid per track. Reconstruct the same independent
  // timetables when this part of the city streams back in.
  const key = Math.imul(Math.round(p.x * 13), 73856093) ^ Math.imul(Math.round(p.z * 13), 19349663)
  const kind = ((((key >>> 0) % 3) + (side === 1 ? 0 : 1 + (key >>> 31))) % 3) as 0 | 1 | 2
  const n = Math.imul(key ^ (side * 83492791), 0x85ebca6b)
  const seed = Math.imul(n ^ (n >>> 16), 0xc2b2ae35) >>> 0
  const half = p.u - inset
  const acceleration = [2.8, 1.96, 2.47][kind] + (seed & 7) * 0.072
  // Smoothstep velocity has peak acceleration 1.5*v/ramp. Preserve
  // that limit on the shortest halls even if there is no cruise leg.
  const speed = Math.min(10 + ((seed >>> 3) & 31) * 0.236, Math.sqrt((2 * half * acceleration) / 1.5))
  const ramp = (1.5 * speed) / acceleration
  const trip = (2 * half) / speed + ramp
  const unload = 4.2 + ((seed >>> 8) & 63) * 0.081
  const load = 5.4 + ((seed >>> 14) & 63) * 0.135
  const period = trip * 2 + unload + load
  return {
    kind,
    half,
    speed,
    ramp,
    trip,
    unload,
    period,
    offset: (period * (seed >>> 20)) / 4096,
    ox: p.x + side * 2.92 * p.s,
    oz: p.z + side * 2.92 * p.c,
    c: p.c * side,
    s: p.s * side,
    x: 0,
    y: p.level - 4.83,
    z: 0,
    range: 0,
    direction: 1,
    brake: 0,
    clearance: 0,
  }
}

export type Shuttle = ReturnType<typeof lane>

export function advance(p: Shuttle, seconds: number, eye: Eye) {
  const { half, speed, trip, ramp, unload, period } = p
  const phase = (seconds + p.offset) % period
  const t = phase < 0 ? phase + period : phase
  const reverse = t >= trip + unload
  const elapsed = reverse ? t - trip - unload : t
  const remaining = trip - elapsed
  const next = reverse ? period : trip + unload
  const sign = reverse ? -1 : 1
  // Integrate the speed ramp analytically. Both speed and acceleration
  // vanish at the stops, independent of the simulation update interval.
  const u = Math.max(0, Math.min(remaining, elapsed)) / ramp
  const delta = u < 1 ? speed * ramp * u * u * u * (1 - 0.5 * u) : 0
  const x =
    sign *
    (elapsed < ramp ? delta - half : remaining < ramp ? half - delta : (elapsed - 0.5 * trip) * speed)
  p.x = p.ox + p.c * x
  p.z = p.oz - p.s * x
  p.direction = next - t < 0.82 ? -sign : sign
  p.clearance = half + berth - p.direction * x
  p.brake = remaining >= ramp ? 0 : 1 - u * u * (3 - 2 * u)
  const dx = p.x - eye.x,
    dy = p.y + 1.71 - eye.y,
    dz = p.z - eye.z
  p.range = dx * dx + dy * dy + dz * dz
}
