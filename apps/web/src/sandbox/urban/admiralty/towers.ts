import { metal } from '../../port/metalwork'
import { type Coating, type V, unit, sub, mul } from '../../vessel/geometry'
import { type Yard, ink, zinc, shift, mix, distance } from './works'
import { commandSpine } from '../../citykit/spine/spine'
import type { Program, Rise } from '../../citykit/spine/plan'

export type { Rise } from '../../citykit/spine/plan'

/** Public station coordinates remain in survey metres. Openings,
 * service risers and transfer slabs share each bearing line. */
export function tower(d: Yard, rows: Rise[], use: Program, seed: number) {
  commandSpine(d, rows, use, seed)
}

// Exposed process or lift bank, with joints and guards at each landing.
export function flue(d: Yard, a: V, b: V, r: number, m: Coating = metal.satin(0x73675a)) {
  const { t, mid, fine, feature } = d
  const n = r >= 7 ? (fine ? 32 : mid ? 24 : 16) : fine ? 24 : mid ? 16 : 12
  t.pipe(m, a, b, r, n)
  if (!mid) return
  const cuts = Math.ceil(distance(a, b) / 38)
  const axis = unit(sub(b, a))
  for (let i = 0; i < cuts; i++) {
    const at = mix(a, b, (i + 0.5) / cuts)
    t.pipe(i % 3 === 0 ? feature : ink, shift(at, axis, -0.64), shift(at, axis, 0.64), r * 1.17, n)
    if (fine) {
      const offset = mul(axis, 0.881)
      t.pipe(zinc, sub(at, offset), shift(at, axis, -0.59), r * 1.114, n)
      t.pipe(zinc, shift(at, axis, 0.59), shift(at, axis, 0.9), r * 1.114, n)
    }
  }
}
