import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Mark, Triple } from '../simulation/schema'
import type { createEffects } from './index'

// What a blow throws off the ship: sparks and splinters at once, then smoke
// that thins out over a minute and a half. Marks are in the axes of the ship.
const SMOKE_S = 90

export function createWreckage(effects: ReturnType<typeof createEffects>, ship: TransformNode) {
  let struck = false,
    age = 0,
    owed = 0,
    turn = 0
  const at = new Vector3(),
    way = new Vector3()
  /** A mark goes with the part that it is on. */
  function find(mark: Mark, carrier?: (part: number) => TransformNode) {
    const world = (carrier?.(mark.part) ?? ship).getWorldMatrix()
    Vector3.TransformCoordinatesFromFloatsToRef(...mark.at_m, world, at)
    Vector3.TransformNormalFromFloatsToRef(...mark.way, world, way)
  }
  return {
    restart() {
      struck = false
      turn = 0
    },
    /** `dt` runs on when the flight has ended. `speed_m_s` is that of the blow. */
    update(dt: number, marks: readonly Mark[] = [], speed_m_s: number, carrier?: (part: number) => TransformNode) {
      if (!marks.length) {
        struck = false
        return
      }
      if (!struck) {
        struck = true
        age = owed = 0
        const force = Math.min(1, speed_m_s / 60)
        for (const mark of marks) {
          find(mark)
          const from = at.asArray() as Triple,
            off = way.scale(2 + 7 * force).asArray() as Triple
          const share = 1 / Math.sqrt(marks.length)
          effects.sparks(from, off, Math.round((20 + 90 * force) * share), { spread: 4 + 14 * force })
          effects.sparks(from, off, Math.round((8 + 50 * force) * share), {
            spread: 3 + 10 * force,
            hot_k: 0,
            size_m: 0.05,
          })
          for (let i = 0; i < 3; i++) effects.smoke(from, off, { size_m: mark.size_m * 0.7, life_s: 6 })
        }
      }
      age += dt
      owed += dt * 5 * Math.max(0, 1 - age / SMOKE_S)
      for (; owed >= 1; owed--) {
        const mark = marks[turn++ % marks.length]
        find(mark, carrier)
        effects.smoke(at.asArray() as Triple, [0, 1.2, 0], { size_m: mark.size_m * 0.45, life_s: 7 })
      }
    },
  }
}
