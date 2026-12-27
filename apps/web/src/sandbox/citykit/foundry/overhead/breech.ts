// Ash transfer datums. Both half-couplings have the same clear opening.
// A flat graphite gasket seats against the wall spindle. All bolt heads
// and the split retainer live inside the span, clear of the mating face.
import { add, type Shell, type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { lateral, seal, tau, vertical } from '../form.ts'
import { dog, down, heat, left, mill, nut, polar, tar, zinc } from './hardware.ts'

export const ashEnd = (s: number): V => [s * 3.84, 5.55, -0.066]
export const ashSeat = (s: number): V => [s * 2.78, 6.88, 0.019]
export const inward = (s: number) => (s === 1 ? left : lateral)

export function throat(g: Shell, s: number, fine: boolean) {
  const c = ashEnd(s)
  const n = fine ? 42 : 14,
    axis = inward(s)
  const ceramic = metal.ceramic(0x7a7165)
  g.band(tar, c, 0, 0.032, 0.298, 0.152, 0.003, n, axis)
  g.turn(
    mill,
    c,
    [
      [0.026, 0.154],
      [0.024, 0.284],
      [0.032, 0.329],
      [0.057, 0.344],
      [0.102, 0.344],
      [0.115, 0.337],
      [0.115, 0.252],
      [0.149, 0.228],
      [0.209, 0.22],
      [0.216, 0.153],
      [0.026, 0.154],
    ],
    n,
    axis,
  )
  g.turn(
    ceramic,
    c,
    [
      [0.174, 0.155],
      [0.187, 0.207],
      [0.479, 0.207],
      [0.507, 0.18],
      [0.51, 0.151],
      [0.174, 0.155],
    ],
    n,
    axis,
  )
  g.band(dog, c, 0.162, 0.189, 0.234, 0.21, 0.004, n, axis)
  g.band(seal, c, 0.186, 0.213, 0.229, 0.193, 0.006, n, axis)
  if (!fine) return
  for (let i = 0; i < 10; i++) {
    const angle = ((i + 0.172) * tau) / 10
    const p = polar(c, axis, 0.115, angle, 0.286)
    nut(g, p, axis, 0.022, true, i % 3 ? zinc : heat)
  }
}

export function ceilingDog(g: Shell, s: number, fine: boolean) {
  const c = ashSeat(s),
    n = fine ? 22 : 7
  g.box(zinc, add(c, [0, -0.045, 0]), [0.522, 0.09, 1.268], 0.013)
  for (const t of [-1, 1]) {
    const m = add(c, [0, -0.116, t * 0.39])
    g.box(dog, m, [0.371, 0.111, 0.241], 0.012)
    g.band(seal, m, -0.107, -0.039, 0.106, 0, 0.009, n, vertical)
    g.band(mill, m, -0.159, -0.093, 0.079, 0, 0.009, n, vertical)
    if (!fine) continue
    for (const q of [-1, 1]) nut(g, add(c, [q * 0.204, -0.09, t * 0.544]), down, 0.028, true)
  }
}
