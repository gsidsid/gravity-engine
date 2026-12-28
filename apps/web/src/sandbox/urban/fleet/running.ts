import { type V, type Axes, Y } from '../../vessel/geometry'
import { type Car, sides, iron, tyre, steel } from './schedule'
import { underframe } from '../../citykit/mobility/roadPress'
import { wheelFace } from '../../citykit/mobility/roadWheel'
import { serviceDoors } from './bodyworkBays'

// The steering pivot and contact patch both use the motion schedule.
// Only the tyre, rim and drive drum spin. Backplates belong to the axle.
function wheel(b: Car, s: number, z: number) {
  const { t, g, track, r, halfTyre: d, fine } = b
  const x = s * track
  const at: V = [x, r, z],
    axis: Axes = [[s, 0, 0], Y, [0, 0, s]]
  const n = b.mid ? 20 : 12
  t.pipe(
    iron,
    [x - s * (d + 0.53 * r + 0.04), r, z],
    [x - s * (d - 0.026), r, z],
    r * 0.372,
    fine ? 16 : 8,
  )
  if (!b.mid) {
    // Keep a true tread, metal wheel face and authored steering centre
    // on flyovers. The former side decals sat inside the rocker panel.
    g.articulated(
      -32 - z,
      () => {
        t.turn(tyre, at, [
          [-d, 0], [-d, 0.83 * r], [-0.72 * d, r],
          [0.72 * d, r], [d, r * 0.83], [d, r * 0.61],
        ], n, axis)
        t.turn(steel, at, [[d, r * 0.61], [d, 0]], n, axis)
      },
      r * 0.25,
    )
    return
  }
  g.articulated(
    -32 - z,
    () => {
      if (!fine) {
        t.turn(
          tyre,
          at,
          [
            [-d, 0],
            [-d, 0.88 * r],
            [-0.68 * d, r],
            [0.69 * d, r],
            [d, 0.82 * r],
            [d, 0.59 * r],
          ],
          n,
          axis,
        )
        t.turn(
          steel,
          at,
          [
            [d, 0.59 * r],
            [d * 0.71, 0.48 * r],
            [d * 0.71, 0.25 * r],
            [d, 0.19 * r],
          ],
          n,
          axis,
        )
        t.turn(
          b.accent,
          at,
          [[d, 0.19 * r], [d, 0]],
          n,
          axis,
        )
        return
      }
      wheelFace(b, s, z)
    },
    r * 0.25,
  )
}

export function chassis(b: Car) {
  underframe(b)
  for (const s of sides) for (const z of b.axles) wheel(b, s, z)
  serviceDoors(b)
}
