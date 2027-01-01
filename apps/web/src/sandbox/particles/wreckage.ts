import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Mark, Triple } from '../simulation/schema'
import type { createEffects } from './index'

type Event = { mark: Mark; age: number; smoke: number; terminal: boolean }
type Release = { at: Triple; velocity: Triple; size: number }
type Context = {
  restored: boolean
  ended: boolean
  velocity_m_s?: Triple
  density_kg_m3?: number
}
const samePoint = (a: Triple, b: Triple) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2]
const same = (a: Mark, b: Mark) =>
  a === b || (a.part === b.part && samePoint(a.at_m, b.at_m) && samePoint(a.way, b.way))

/** A hit can both leave a scar and tear off several pieces. Budget the
 * entire contact together, so the number of cuts cannot turn a grazing
 * collision into an explosion. The solver keeps at most eight marks. */
export function createWreckage(effects: ReturnType<typeof createEffects>, ship: TransformNode) {
  const events: Event[] = []
  const pieces: Release[] = []
  const at = Vector3.Zero(), way = Vector3.Zero()
  let seen = false
  return {
    restart() {
      seen = false
      events.length = pieces.length = 0
    },
    shed(at: Triple, velocity: Triple, size: number) {
      pieces.push({ at, velocity, size })
    },
    update(
      dt: number, marks: readonly Mark[] = [], speed_m_s: number,
      carrier?: (part: number) => TransformNode | undefined,
      { restored, ended, velocity_m_s, density_kg_m3 = 1 }: Context = { restored: false, ended: false },
    ) {
      // Restored marks are cold. Worker messages clone the arrays, and an
      // old mark can roll off the front as the next one arrives.
      const replay = restored || !seen
      seen = true
      if (replay || !marks.length) events.length = 0
      if (!marks.length && !pieces.length) return
      while (events.length && !same(events[0].mark, marks[0])) events.shift()
      let first = 0
      while (first < events.length && first < marks.length && same(events[first].mark, marks[first])) first++
      events.length = first
      for (let i = first; i < marks.length; i++)
        events.push({ mark: marks[i], age: replay ? Infinity : 0, smoke: 0, terminal: ended })
      if (replay) {
        pieces.length = 0
        return
      }

      // A separating joint sheds cold fragments that inherit its velocity.
      // Hot chips only come from the contacts themselves.
      let chips = ended ? 48 : 18
      for (let i = 0; i < pieces.length && chips > 0; i++) {
        const { at, velocity, size } = pieces[i]
        const n = Math.min(Math.ceil(chips / (pieces.length - i)), Math.ceil(2 + 5 * size))
        effects.sparks(at, velocity, n, { spread: 1.2 + 1.6 * size, hot_k: 0, size_m: .034 })
        chips -= n
      }
      pieces.length = 0

      const share = 1 / Math.max(1, marks.length - first)
      for (let i = 0; i < events.length; i++) {
        const event = events[i], { mark } = event
        const fresh = i >= first
        if (!fresh && (!event.terminal || event.age > 12)) continue
        // For old records speed_m_s is only an upper bound, since it
        // includes tangential motion along a wall or runway.
        const closing = mark.speed_m_s ?? Math.min(speed_m_s, 14)
        const strength = Math.min(1, closing / 55) * Math.min(1, mark.size_m)
        const dusty = ended && event.terminal && strength > .25 && density_kg_m3 > .02
        event.age += dt
        if (dusty) event.smoke += dt * 3 * strength * (1 - event.age / 12) / marks.length
        if (!fresh && event.smoke < 1) continue
        const node = carrier ? carrier(mark.part) : ship
        if (!node) continue // the part left the visible world
        const world = node.computeWorldMatrix(true)
        Vector3.TransformCoordinatesFromFloatsToRef(...mark.at_m, world, at)
        const from = at.asArray() as Triple
        if (fresh && closing > 0) {
          Vector3.TransformNormalFromFloatsToRef(...mark.way, world, way)
          way.scaleInPlace(.3 + 5 * strength)
          if (velocity_m_s && !ended) way.addInPlaceFromFloats(...velocity_m_s)
          const off = way.asArray() as Triple
          const grit = Math.ceil((1 + 13 * strength) * share)
          effects.sparks(from, off, grit, { spread: 1 + 6 * strength, hot_k: 0, size_m: .025 })
          const sparks = Math.round((ended ? 62 : 10) * strength * strength * share)
          if (sparks) effects.sparks(from, off, sparks, { spread: 3 + 7 * strength, hot_k: 1350 + 780 * strength })
        }
        if (dusty && (fresh || event.smoke >= 1)) {
          if (!fresh) event.smoke -= 1
          effects.smoke(from, [0, .8, 0], {
            size_m: Math.min(.59, mark.size_m * .31), life_s: 1 + 3 * strength, matter: .8 * strength,
          })
        }
      }
    },
  }
}
