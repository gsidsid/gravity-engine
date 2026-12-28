import { type V, type Axes, Y } from '../../../vessel/geometry'
import { type Car, sides, iron, tyre, steel } from '../../../urban/fleet/schedule'
import { roadDish, beadLock } from './pressworkWheels'
import { wheelFace } from '../roadWheel'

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
      if (fine && b.model !== 4) wheelFace(b, s, z)
      else roadDish(b, s, z)
      if (fine) beadLock(b, s, z)
    },
    r * 0.25,
  )
}

export function wheels(b: Car) {
  for (const s of sides) for (const z of b.axles) wheel(b, s, z)
}
