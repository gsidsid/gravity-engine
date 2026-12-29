import type { Car } from '../../../urban/fleet/schedule'
import { Y, type Axes, type Coating, type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'

// All workshop drawings are measured from the spindle in metres, with
// positive displacement toward the street face. Keep the axis right
// handed so the same section can be turned on either side of the car.
export function jig(b: Car, s: number, z: number) {
  const { t, r, track, fine, mid } = b
  const centre: V = [s * track, r, z]
  const axis: Axes = [[s, 0, 0], Y, [0, 0, s]]
  const count = fine ? 48 : 24
  const at = (x: number, radius: number, a: number): V =>
    [centre[0] + s * x, r + radius * Math.cos(a), z + s * radius * Math.sin(a)]
  const turn = (m: Coating, rows: [number, number][], n = count, p = centre, faceted = false) =>
    t.turn(m, p, rows, n, axis, 0, 2 * Math.PI, faceted)
  return { b, s, z, t, r, fine, mid, centre, axis, count, at, turn }
}
export type Jig = ReturnType<typeof jig>

export const lightCut = metal.turned(0xc2bfb3)
export const darkCut = metal.turned(0x6a665c)
export const satin = metal.satin(0x7a7770)
export const smoked = metal.satin(0x393937)
export const graphite = metal.carbon(0x23272a)
export const voidCoat = metal.carbon(0x101417)
export const hardAnodised = metal.turned(0xad7c43)
