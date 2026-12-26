import type { HullShape } from '../vessel/shape.ts'
import { partsOf, skinParts } from './airframe.ts'
import type { Triple } from './schema.ts'

/** Where the hull struck something, in body axes. `way` points into the hull. */
export type Mark = { at_m: Triple; way: Triple; size_m: number; time_s: number }
/** What a flight leaves on the outside of the ship, besides the condition of its
 * parts: soot from 0 to 1 for each name in `skinNames`, and marks of contact. */
export type Scars = { time_s: number; soot: number[]; marks: Mark[] }

export const markLimit = 8
// Paint browns above this temperature. 600 K more blacken it in 20 s.
const CHAR_K = 700
// Mean push of the ground on a hull that crumples, in m/s².
const CRUSH = 200

type Contact = {
  time_s: number
  /** Of each patch of the skin. */
  temp_k: number[]
  hull?: HullShape
  /** Set once the ship has crashed: how fast, and up in body axes. */
  strike?: { speed_m_s: number; up: Triple; support_m?: number }
}

/** Scars after a step of the flight, or undefined while there are none. */
export function scarred(prior: Scars | undefined, now: Contact): Scars | undefined {
  const dt = prior ? Math.max(0, now.time_s - prior.time_s) : 0
  const old = prior?.soot ?? skinParts.map(() => 0)
  const soot = old.map((v, i) => {
    const heat = Math.min(3, Math.max(0, (now.temp_k[i] - CHAR_K) / 600))
    return Math.min(1, v + (dt * heat * heat) / 20)
  })
  const marks = prior?.marks.length || !now.strike ? (prior?.marks ?? []) : contact(now, now.strike)
  const hot = now.temp_k.some((v) => v > CHAR_K)
  if (!hot && !marks.length && !soot.some((v) => v > 0)) return
  return { time_s: now.time_s, soot, marks }
}

// The lowest points of the hull take the blow, as deep as its speed crumples it.
// Legs hold the hull off the ground until they are pushed in.
function contact(now: Contact, { speed_m_s, up, support_m }: NonNullable<Contact['strike']>): Mark[] {
  const points = partsOf(now.hull)
    .flatMap((part) => part.points_m)
    .map((at) => ({ at, low: -(at[0] * up[0] + at[1] * up[1] + at[2] * up[2]) }))
    .sort((a, b) => b.low - a.low)
  const reach = points[0].low
  const depth = speed_m_s ** 2 / (2 * CRUSH) - Math.max(0, (support_m ?? 0) - reach)
  if (!(depth > 0)) return []
  const size_m = Math.min(2.4, 0.5 + 1.2 * depth)
  const marks: Mark[] = []
  for (const { at, low } of points) {
    if (low < reach - depth || marks.length === markLimit) break
    if (marks.every((m) => Math.hypot(...m.at_m.map((v, i) => v - at[i])) > 1.1 * size_m))
      marks.push({ at_m: [...at], way: [...up], size_m, time_s: now.time_s })
  }
  return marks
}

/** Whether a checkpoint holds scars that a flight can leave. */
export function validScars(s: Scars, time_s: number) {
  const within = (v: number, top: number) => Number.isFinite(v) && v >= 0 && v <= top
  const place = (v: unknown, top: number) =>
    Array.isArray(v) && v.length === 3 && v.every(Number.isFinite) && Math.hypot(...v) <= top
  return (
    !!s &&
    within(s.time_s, time_s) &&
    Array.isArray(s.soot) &&
    s.soot.length === skinParts.length &&
    s.soot.every((v) => within(v, 1)) &&
    Array.isArray(s.marks) &&
    s.marks.length <= markLimit &&
    s.marks.every(
      (m) =>
        !!m &&
        place(m.at_m, 100) &&
        place(m.way, 1.001) &&
        within(m.size_m, 3) &&
        within(m.time_s, time_s),
    )
  )
}
