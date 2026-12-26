import type { Plane } from '@babylonjs/core/Maths/math.plane'
import type { reconstruct } from './surface.ts'
import { stableFrustum } from '../visibility/frustum.ts'

export type Terrain = NonNullable<ReturnType<typeof reconstruct>>

// Reuse the previously uploaded index range while the guard band is whole.
// Even after a turn, upload again only if a page entered or left the draw.
export function selection({ bounds, starts, faces }: Terrain) {
  let max = 0
  for (let k = 0; k < bounds.length; k++)
    if (Number.isFinite(bounds[k])) max = Math.max(max, Math.abs(bounds[k]))
  const guard = stableFrustum(Math.sqrt(3) * max)
  const active = new Uint8Array(starts.length - 1)
  const compact = new Uint32Array(faces.length)
  let current = compact.subarray(0, 0)
  return function select(planes: Plane[]) {
    if (guard.unchanged(planes)) return current
    let changed = false
    for (let j = 0; j < active.length; j++) {
      if (starts[j] === starts[j + 1]) continue
      const b = j * 6
      let visible = 1
      for (let i = 0; i < 6; i++) {
        const { normal: n, d } = planes[i]
        const far =
          n.x * bounds[b + (n.x < 0 ? 0 : 3)] +
          n.y * bounds[b + (n.y < 0 ? 1 : 4)] +
          n.z * bounds[b + (n.z < 0 ? 2 : 5)] +
          d
        if (far < -guard.margin) {
          visible = 0
          break
        }
      }
      if (active[j] !== visible) {
        changed = true
        active[j] = visible
      }
    }
    if (changed) {
      let count = 0
      for (let j = 0; j < active.length;) {
        if (!active[j]) {
          j++
          continue
        }
        const start = starts[j]
        while (j < active.length && active[j]) j++
        compact.set(faces.subarray(start, starts[j]), count)
        count += starts[j] - start
      }
      current = compact.subarray(0, count)
    }
    return current
  }
}
