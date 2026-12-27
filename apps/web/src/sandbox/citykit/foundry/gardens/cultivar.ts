// Fruiting twig with woody internodes and an age gradient along the
// leaf pairs. The bloom scar and the calyx terminate the same pedicel.
import { add, type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { type Bed, shade, blade, polar, up, out, sides, between, gold, bark } from './botany.ts'
import { socketHead, tau } from '../form.ts'
import { brass, dull, gasket, iron, zinc } from './marsh.ts'

export const burl = metal.grit(0x725239)
export function spur(b: Bed, base: V, yaw: number, k: number, gain = 1) {
  const { g, fine, leaves, fruit, ice, dust } = b
  const size = gain * (1 + 0.29 * Math.sin(k * 2.1))
  const rise = (ice ? 0.239 : dust ? 0.213 : 0.21) * size + 0.121 * gain * Math.cos(k * 3.55)
  const offset = (dust ? 0.198 : 0.277) * size
  const tip = add(base, polar(yaw, offset, rise))
  g.pipe(burl, base, tip, 0.014, fine ? 5 : 4, 0.005)
  const spread = dust ? 0.211 : ice ? 0.237 : 0.238
  // Follow the same laterals at street range. Simplify the individual leaves.
  const count = ice && !fine ? 5 : (ice ? 11 : 10) + (k % 3)
  for (let j = 0; j < count; j++) {
    const angle = yaw + 2.39996 * j + k * 0.361
    const q = (j + 0.7) / count
    const at = between(base, tip, q)
    const age = gain * (1.16 - q * 0.35) * (1 + 0.23 * Math.cos(k * 4.7 + j * 3.6))
    const col = leaves[(j + k) % 6 < 2 ? 1 : q > 0.65 ? 3 : 2]
    blade(
      b,
      col,
      leaves[0],
      at,
      angle,
      spread * age,
      age * (-0.088 + 0.269 * q + 0.091 * Math.cos(k + j)),
      (ice ? 0.062 : 0.103) * age,
      (dust ? 0.079 : ice ? 0.041 : 0.062) * age,
      dust ? 0.62 : 0.43,
      fine,
      !ice && !dust && age > 0.92,
    )
  }
  if (Math.sin(k * 2.771) > 0.21) return
  // Pendulous fruit on drooping pedicels. Winter berries grow in pairs
  // while the desert scion carries a single, elongated seed pod.
  for (let j = 0; j < (ice && fine ? 2 : 1); j++) {
    const at = between(base, tip, j ? 0.9 : 0.479 + 0.198 * Math.sin(k * 6.19))
    const a = yaw + 0.742 + j * 2.12
    const p = add(at, polar(a, j ? 0.051 : 0.077, gain * (-0.121 - 0.051 * Math.sin(k))))
    const r =
      Math.sqrt(gain) * (ice ? 0.045 : dust ? 0.047 : 0.069) * (0.881 + 0.215 * Math.sin(k * 5.41 + j))
    const h = r * (dust ? 1.83 : ice ? 1.04 : 0.95)
    g.pipe(bark, at, add(p, [0, -h * 0.24, 0]), 0.006, fine ? 5 : 3)
    g.turn(
      shade(k % 7 === 0 ? gold : fruit, 0.89 + 0.186 * Math.sin(a)),
      p,
      fine
        ? [
            [-1.75 * h, 0],
            [-1.867 * h, 0.207 * r],
            [-1.854 * h, 0.414 * r],
            [-1.747 * h, 0.621 * r],
            [-1.54 * h, 0.823 * r],
            [-1.218 * h, 0.927 * r],
            [-0.91 * h, 0.987 * r],
            [-0.723 * h, r],
            [-0.453 * h, 0.963 * r],
            [-0.262 * h, 0.868 * r],
            [-0.124 * h, 0.693 * r],
            [-0.039 * h, 0.415 * r],
            [-0.068 * h, 0.285 * r],
            [-0.168 * h, 0.121 * r],
            [-0.18 * h, 0],
          ]
        : [
            [-1.81 * h, 0],
            [-1.34 * h, 0.887 * r],
            [-0.511 * h, 0.935 * r],
            [-0.1 * h, 0],
          ],
      fine ? (ice ? 10 : 14) : 5,
      up,
    )
    if (fine) {
      g.pipe(bark, add(p, [0, -1.68 * h, 0]), add(p, [0, -1.898 * h, 0]), r * 0.125, 6)
      for (let j = 0; j < 5; j++) {
        const peduncle = add(p, [0, -1.83 * h, 0])
        blade(
          b,
          bark,
          burl,
          peduncle,
          a + j * 1.257,
          r * 0.293,
          -0.045 * h,
          0.033 * r,
          0.058 * r,
          0.41,
          false,
        )
      }
    }
  }
}

/** Couplers retained across the buried feed schedule. Actual hoses turn
 * through the rear of the curb, touching the valve seat at the socket. */
export function feedPair(b: Bed, end: number) {
  const { g, fine } = b
  for (const s of sides) {
    const p: V = [s * 2.019, 0.301, -0.957]
    g.pipe(iron, p, add(p, [0, 0, end + 0.957]), 0.093, fine ? 21 : 9)
    g.band(gasket, p, 0.033, 0.096, 0.138, 0.089, 0.009, fine ? 17 : 8, out)
    g.band(s === 1 ? brass : zinc, p, 0.061, 0.125, 0.147, 0.092, 0.007, fine ? 17 : 8, out)
    g.band(dull, p, 0.114, 0.154, 0.116, 0.084, 0.007, 8, out)
    if (!fine) continue
    for (let j = 0; j < 6; j++) {
      const a = (j * tau) / 6
      socketHead(g, add(p, [0.119 * Math.cos(a), 0.119 * Math.sin(a), 0.033]), [0, 0, -1], 0.013)
    }
  }
}
