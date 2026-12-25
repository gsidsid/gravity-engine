import type { Pose } from './fabrication'
import type { Odometer } from '../motorpool/traction'

export type Circuit = { x: number; z: number; width: number; depth: number; radius: number; y: number }
const tau = 2 * Math.PI
const bend = Math.PI * 0.5
export const length = (c: Circuit) => 4 * (c.width + c.depth - 2 * c.radius) + tau * c.radius

// Tangent-continuous service roads. Position is a function of metres
// travelled, so a full replay can scrub a turn in either direction.
export function position(c: Circuit, distance: number): Pose {
  const { x, z, y, width: a, depth: b, radius: r } = c
  let d = ((distance % length(c)) + length(c)) % length(c)
  for (let i = 0; i < 4; i++) {
    const u = (i === 0 || i === 3 ? 1 : -1) * (a - r),
      v = (i <= 1 ? 1 : -1) * (b - r)
    const straight = 2 * ((i % 2 ? a : b) - r)
    const arc = i * bend
    if (d < straight) {
      const f = d - straight
      return [
        x + u + r * Math.cos(arc) - f * Math.sin(arc),
        y,
        z + v + r * Math.sin(arc) + f * Math.cos(arc),
        -i,
      ]
    }
    d -= straight
    if (d <= bend * r) {
      const turn = arc + d / r
      return [x + u + r * Math.cos(turn), y, z + v + r * Math.sin(turn), -turn / bend]
    }
    d -= bend * r
  }
  return [x + a, y, z - b + r, 0]
}

export type Checkpoint = {
  /** 0 is the +X lane running toward +Z, then count around the circuit. */
  leg: 0 | 1 | 2 | 3
  /** Metres along the straight, prior to the entry tangent of its bend. */
  at: number
  speed: number
  /** Optional speed cap on the section ending at this checkpoint. */
  cruise?: number
  /** Seconds spent fully at rest. */
  dwell?: number
}

// All motion follows section time, including axle rotations on both
// sides of a stop. Resolve the profile once, so reversal does not have
// to replay a queue of brake, dwell and departure events.
export function timetable(c: Circuit, speed: number, checkpoints: readonly Checkpoint[] = []) {
  if (!Number.isFinite(speed) || speed <= 0 || !(c.radius > 0) || Math.min(c.depth, c.width) < c.radius)
    throw new RangeError('Invalid service circuit')
  const lateral = 2.37,
    acceleration = 2.26
  const turn = Math.min(speed, Math.sqrt(c.radius * lateral))
  const arc = c.radius * bend
  let d = 0,
    period = 0
  const pieces: { end: number; until: number; v: number; a: number }[] = []
  const visits: { checkpoint: Checkpoint; arrival: number; departure: number; metres: number }[] = []
  const sorted = [...checkpoints].sort((a, b) => a.leg - b.leg || a.at - b.at)
  function piece(duration: number, v: number, a: number) {
    if (duration <= 0) return
    period += duration
    d += duration * (v + a * duration * 0.5)
    pieces.push({ end: d, until: period, v: v + a * duration, a })
  }
  function cruise(length: number, v0: number, v1: number, cap: number) {
    // Triangular if the requested cruise speed cannot be reached. A
    // short section must still have room to reach its prescribed exit.
    const max = Math.sqrt(0.5 * (v0 * v0 + v1 * v1) + acceleration * length)
    const peak = Math.min(cap, max)
    if (
      !Number.isFinite(peak) ||
      length < 0 ||
      peak <= 0 ||
      v1 < 0 ||
      peak + 1e-10 < Math.max(v0, v1) ||
      cap > speed
    )
      throw new RangeError('Insufficient room for a service speed change')
    const up = (peak - v0) / acceleration,
      down = (peak - v1) / acceleration
    piece(up, v0, acceleration)
    const carry = length - 0.5 * (up * (peak + v0) + down * (peak + v1))
    if (carry > 1e-9) piece(carry / peak, peak, 0)
    piece(down, peak, -acceleration)
  }
  let next = 0
  for (let i = 0; i < 4; i++) {
    const straight = 2 * ((i % 2 === 0 ? c.depth : c.width) - c.radius)
    let entry = turn,
      start = 0
    while (next < sorted.length && sorted[next].leg === i) {
      const stop = sorted[next++]
      const dwell = stop.dwell ?? 0
      if (
        stop.at <= start ||
        stop.at >= straight ||
        !Number.isFinite(dwell) ||
        dwell < 0 ||
        (dwell > 0 && stop.speed !== 0)
      )
        throw new RangeError('Invalid stop on a service road')
      cruise(stop.at - start, entry, stop.speed, stop.cruise ?? speed)
      const arrival = period
      if (dwell) piece(dwell, 0, 0)
      visits.push({ checkpoint: stop, arrival, departure: period, metres: d })
      entry = stop.speed
      start = stop.at
    }
    if (straight > 0) cruise(straight - start, entry, turn, speed)
    piece(arc / turn, turn, 0)
  }
  if (next < sorted.length) throw new RangeError('Invalid service leg')
  // Split signed time once. At a large integral number of laps,
  // floor(t/period) and t % period can disagree by one whole revolution.
  // Use the same remainder for the transform and its wheel odometer.
  const localTime = (seconds: number) => {
    const dt = seconds - period * Math.round(seconds / period)
    if (Math.abs(dt) <= Number.EPSILON * 8 * Math.max(period, Math.abs(seconds))) return 0
    return dt < 0 ? period + dt : dt
  }
  const forward = (t: number) => {
    if (t === 0) return 0
    for (const span of pieces) {
      const dt = t - span.until
      if (dt < 0) return span.end + dt * (span.v + 0.5 * dt * span.a)
    }
    return 0
  }
  return {
    period,
    visits,
    at(seconds: number) {
      return position(c, forward(localTime(seconds)))
    },
    wheels(direction: number, offset: number): Odometer {
      return (seconds, pose) => {
        const t = direction * seconds + offset
        const local = localTime(t),
          laps = Math.round((t - local) / period)
        return [
          direction * (laps * d + forward(local)),
          bend * ((pose[3] ?? 0) - (direction < 0 ? 2 : 0)) - tau * laps,
        ]
      }
    },
  }
}
