/** The ships and pieces in a view, and where each one is at a given time. */
import type { Projection } from '../../../host/sdk/flight.js'
import type { Debris, HitMark } from '../../../host/sdk/generated/operations_pb.js'
import type { Triple } from './design.ts'

export interface Motion {
  atUs: bigint
  place: Triple
  velocity: Triple
  /** From the design to the frame of the view: x, y, z and w. */
  turn: number[]
  spin: Triple
}
export interface Body {
  key: string
  design: number
  motion: Motion
  /** Missing: all of them. */
  parts?: Set<number>
  center?: number[]
  /** Four bytes for each part of the body, or none. */
  levels: Uint8Array
  /** The levels are those of the parts it has, not of all parts of the design. */
  packed: boolean
  marks: HitMark[]
  /** When it broke off, for a piece. */
  bornUs?: bigint
  /** Temperatures of the skin, only known of the own ship. */
  skinK?: number[]
}
type Vector = { x?: number; y?: number; z?: number }
const triple = (v?: Vector): Triple => [v?.x ?? 0, v?.y ?? 0, v?.z ?? 0]
const list = (v: number[]): Triple => [v[0] ?? 0, v[1] ?? 0, v[2] ?? 0]
function unit(q: number[]) {
  const size = Math.hypot(...q)
  return size > 0 ? q.map((x) => x / size) : [0, 0, 0, 1]
}
/** Pairs of how many to skip and how many to take. */
export function runs(pairs: number[]): Set<number> {
  const all = new Set<number>()
  let at = 0
  for (let i = 0; i + 1 < pairs.length; i += 2) {
    at += pairs[i]
    for (let k = 0; k < pairs[i + 1]; k++) all.add(at++)
  }
  return all
}
const none = new Uint8Array()

export function bodies(view: Projection, atUs: bigint, count: (design: number) => number): Body[] {
  const all: Body[] = []
  const ship = (key: string, design: number, motion: Motion, worn = view.damage, skinK?: number[]) => {
    let parts: Set<number> | undefined
    if (worn?.away.length) {
      const away = runs(worn.away)
      parts = new Set([...Array(count(design)).keys()].filter((i) => !away.has(i)))
    }
    all.push({
      key,
      design,
      motion,
      parts,
      center: worn?.centerM.length ? worn.centerM : undefined,
      levels: worn?.levels ?? none,
      packed: false,
      marks: worn?.marks ?? [],
      skinK,
    })
  }
  const { systems } = view
  if (systems)
    ship(
      'own',
      Number(systems.design),
      {
        atUs: view.ship.observedUs,
        place: triple(view.ship.positionM),
        velocity: triple(view.ship.velocityMS),
        turn: unit(systems.orientationXyzw),
        spin: triple(systems.spinRadS),
      },
      view.damage,
      systems.skinK,
    )
  for (const [handle, m] of view.sensors) {
    if (!m.design) continue
    const motion = {
      atUs: m.observedUs,
      place: triple(m.positionM),
      velocity: triple(m.velocityMS),
      turn: unit(m.orientationE6),
      spin: list(m.spinE5.map((x) => x / 1e5)),
    }
    // Never the damage of the own ship.
    const worn = view.damages.get(handle)
    ship(`ship.${handle}`, Number(m.design), motion, worn ?? undamaged)
  }
  for (const [handle, w] of view.wrecks) {
    const hull = view.hulls.get(handle)
    if (!hull?.piece || !w.drift) continue
    all.push({
      key: `wreck.${handle}`,
      design: Number(hull.piece.design),
      motion: {
        atUs,
        place: triple(w.drift.positionM),
        velocity: triple(w.drift.velocityMS),
        turn: unit(w.drift.orientationXyzw),
        spin: list(w.drift.spinRadS),
      },
      parts: runs(hull.piece.parts),
      center: hull.piece.centerM,
      levels: hull.levels,
      packed: true,
      marks: hull.marks,
      bornUs: hull.bornUs || undefined,
    })
  }
  return all
}
const undamaged = {
  away: [],
  centerM: [],
  levels: none,
  marks: [],
} as unknown as NonNullable<Projection['damage']>

export function debrisMotion(d: Debris): Motion {
  return {
    atUs: d.atUs,
    place: triple(d.drift?.positionM),
    velocity: triple(d.drift?.velocityMS),
    turn: unit(d.drift?.orientationXyzw ?? []),
    spin: list(d.drift?.spinRadS ?? []),
  }
}
function times([a, b, c, d]: number[], [x, y, z, w]: number[]) {
  return [
    d * x + a * w + b * z - c * y,
    d * y - a * z + b * w + c * x,
    d * z + a * y - b * x + c * w,
    d * w - a * x - b * y - c * z,
  ]
}
/** Straight on and turning evenly, which is close enough between two frames. */
export function moved(m: Motion, atUs: bigint) {
  const t = Number(atUs - m.atUs) / 1e6
  const rate = Math.hypot(...m.spin)
  const half = (rate * t) / 2
  const s = rate > 1e-9 ? Math.sin(half) / rate : 0
  const step = [m.spin[0] * s, m.spin[1] * s, m.spin[2] * s, Math.cos(half)]
  return {
    place: m.place.map((p, i) => p + m.velocity[i] * t) as Triple,
    turn: rate > 1e-9 ? unit(times(step, m.turn)) : m.turn,
  }
}
