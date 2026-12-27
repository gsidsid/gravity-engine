import { Z, add, type V } from '../../../vessel/geometry'
import { sides } from '../form.ts'
import { gun, ink, oil, screw, tin } from '../household/hardware.ts'
import { block, type Bench } from './trim.ts'

export const bell: V = [-1.16, 1.36, 0.42]
export const rack: V = [1.19, 0.89, 0.33]

/** Bolt datum for the landing's tenant fixtures. Captive screws sit
 * outside the tool body. The entire pocket in front of each pad stays open. */
export function sockets(b: Bench, left: number, right: number) {
  const { g, theme, m } = b
  for (const side of sides) {
    const p = side < 0 ? bell : rack
    const d = side < 0 ? left : right,
      w = side < 0 ? 0.469 : 0.824,
      h = side < 0 ? 0.267 : 0.188
    const [x, y, f] = p
    block(b, ink, x, y, d - 0.011, f - 0.029, w - 0.046, h + 0.027, 0.027)
    block(
      b,
      theme === 'alpine' ? gun : theme === 'ice' ? m.inlay : m.trim,
      x,
      y,
      f - 0.039,
      f - 0.007,
      w,
      h,
      0.019,
    )
    g.box(oil, add(p, [0, 0, -0.004]), [w - 0.116, h - 0.027, 0.008], 0.001)
    for (const s of sides) {
      screw(b, add(p, [s * (0.5 * w - 0.028), 0, -0.007]), Z, 0.0125, tin)
      if (b.fine)
        for (const t of sides)
          g.box(gun, add(p, [s * (0.5 * w - 0.028), t * 0.052, -0.007]), [0.006, 0.024, 0.0018])
    }
  }
}
