import type { Works } from '../../../port/kit'

// Signed crossfall station on street asphalt only. Keep the floor flag,
// material, roughness and every marking or recess intact. This is the
// same coordinate on both hands, even when the road is a rotated lease.
export function millCourse(g: Works, first: number) {
  const last = g.g.pos.length / 3
  const previous = g.chartStock
  g.chartStock = (p, face) => {
    previous?.(p, face)
    for (let i = first; i < last; ++i) {
      const f = 4 * i
      // Undoing Works.fit on a broad street can leave a sub-nanometre
      // residual at the zero deck. Preserve every actual step and inset.
      if (face[f] !== -1 || face[f + 1] !== 0 || face[f + 2] !== 76 || Math.abs(p[i * 3 + 1]) > 1e-10) continue
      face[f + 1] = -272 - p[i * 3 + 2]
    }
  }
}
