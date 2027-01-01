import type { Profile } from './daylight/plan'
import type { Study } from './daylight/roofs'
import { faceColumns, faceRows, size } from './daylight/elevations'
import { count, heightOffset, margin, n, side } from './daylight/relief'
import { reach } from '../view/detail'
import { forms } from '../view/forms'
import { wallPhase, wallReach } from './wallDemand.ts'

/** Estimate the change in outline, in metres, once per design. Compare its
 * fitted terrace boxes to the same height atlas the roof shader samples.
 * Divide mismatched area by the span of the outline to measure a mean edge
 * shift from above and along both street axes. This is an estimate, not a
 * bound on the movement of every feature. */
export function profileError(paper: Uint8Array, study: Study, profile: Profile) {
  const { width, depth, height, slot } = study
  const dx = 2 * width / n, dz = 2 * depth / n
  const x0 = slot % count * side + margin, z0 = Math.floor(slot / count) * side + margin
  const front = new Float32Array(n), projected = new Float32Array(n)
  let missing = 0, lateral = 0, occupied = 0
  for (let j = 0; j < n; j++) {
    const z = (j + .5) * dz - depth
    let a = 0, b = 0
    for (let i = 0; i < n; i++) {
      const x = (i + .5) * dx - width
      const k = heightOffset + 4 * ((z0 + j) * size + x0 + i)
      const h = (paper[k] * 256 + paper[k + 1]) * .1
      let top = 0
      for (let t = 0; t < profile.length; t++) {
        const p = profile[t]
        if (Math.abs(p.x - x) <= p.u && Math.abs(p.z - z) <= p.v) top = Math.max(top, p.top)
      }
      if (h > 0) occupied++
      if ((h > 0) !== (top > 0)) missing++
      a = Math.max(a, h)
      b = Math.max(b, top)
      front[i] = Math.max(front[i], h)
      projected[i] = Math.max(projected[i], top)
    }
    lateral += Math.abs(a - b)
  }
  if (!occupied || !profile.length) return Infinity
  let forward = 0
  for (let i = 0; i < n; i++) forward += Math.abs(front[i] - projected[i])
  // Even a perfect box must resolve the texels of its baked elevations.
  return Math.max(
    2 * Math.max(width, depth) / faceColumns, height / faceRows,
    missing * dx * dz / (2 * width + 2 * depth),
    forward * dx / (2 * width + height), lateral * dz / (2 * depth + height),
  )
}

/** The same placement slot owns the far drawing and remembers which side
 * of the transition it is on. Scatter the handoffs through a band so a row
 * of identical houses never swaps as a single wall. A return journey needs
 * six percent more projected error before replacing a settled drawing. */
export function streetLens() {
  const focus = reach(1, 1), full = reach(1, forms.ward.forms[0].until) + 1
  return (size: number, error: number, address: number, surveyed: boolean, flyby = false) => {
    const phase = wallPhase(address)
    if (flyby) {
      // A fast pass still needs a stable handoff, particularly when a
      // narrow lens resolves setbacks. Keep its travel budget bounded.
      const zoom = Math.min(.4, Math.max(0, (focus-960)/3600))
      return Math.max(480,3*size)*(1+zoom)*(.965+.125*phase+(surveyed?0:.1))
    }
    const limit = Math.max(1640, size * full)
    // Well-fitted elevations already carry windows, paint and roof shadows.
    // Their mean outline can move by 1½ detail pixels. Preserve the earlier
    // limit for distinctive setbacks and every unmeasured design.
    const fitted = error <= .1 * size
    // The near builder measures from the closest point on the building.
    // Our distance is from its foot, so include the entire bounding radius.
    const close = wallReach(size) + 1.25 * size
    const start = fitted ? Math.max(close, size + focus * error / 1.5) : Math.max(1640, size + focus * error)
    return Math.min(limit, start * (1 + phase * .2 + (surveyed ? 0 : .06)))
  }
}
