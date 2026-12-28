import { type V, type Axes, Y } from '../../vessel/geometry'
import { type Car, iron, tyre, seal, steel, alloy } from '../../urban/fleet/schedule'
import { metal } from '../../port/metalwork'

const drum = metal.carbon(0x292f34)
const passivate = metal.satin(0x9c8461)

// One piece is turned from the bead to the sidewall, another from the
// rim to the brake bell. Hub, drive keys and retaining nuts all turn
// around the same hard point, independent of the steering angle.
export function wheelFace(b: Car, s: number, z: number) {
  const { t, track, r, halfTyre: d, model } = b
  const x = track * s
  const at: V = [x, r, z]
  const axis: Axes = [[s, 0, 0], Y, [0, 0, s]]
  const n = 40
  const heavy = model === 1 || model === 2 || model === 5
  const land = b.theme === 'badlands' ? 0.66 : b.theme === 'ice' ? 0.59 : 0.61
  const seat = heavy ? 0.576 : model === 3 ? 0.632 : 0.664
  const rim = model === 4 ? alloy : model === 3 ? b.livery : steel
  t.turn(tyre, at, [
    [-d, 0], [-d, r * 0.81], [-d * 0.87, r * 0.952],
    [-d * land, r], [d * land, r], [d * 0.784, r * 0.972],
    [d * 0.945, r * 0.902], [d, r * 0.823], [d, r * (seat + 0.042)],
    [d * 0.926, r * seat],
  ], n, axis)
  // A raised cord follows the sidewall. The little returns step back
  // into the carcass to keep the ring attached at every spin phase.
  t.turn(seal, at, [
    [d * 0.979, r * 0.814], [d * 1.026, r * 0.801],
    [d * 1.026, r * 0.785], [d * 0.984, r * 0.769],
  ], n, axis)
  t.turn(rim, at, [
    [d * 0.926, r * seat], [d * 1.032, r * (seat + 0.017)],
    [d * 1.076, r * seat], [d * 1.076, r * (seat - 0.034)],
    [d * 0.978, r * (seat - 0.067)], [d * 0.367, r * (seat - 0.067)],
  ], n, axis)
  const key = heavy ? 0.298 : model === 3 ? 0.327 : 0.232
  t.turn(drum, at, [
    [d * 0.367, r * (seat - 0.067)], [d * 0.367, r * (seat - 0.107)],
    [d * 0.429, r * (seat - 0.132)], [d * 0.429, r * (key - 0.012)],
  ], n, axis)
  t.turn(steel, at, [
    [d * 0.427, r * (key - 0.015)], [d * 0.703, r * key],
    [d * 0.952, r * (key - 0.026)], [d * 0.952, 0],
  ], 20, axis)
  t.turn(heavy ? iron : b.accent, at, [
    [d * 0.931, r * key * 0.556], [d * 1.069, r * key * 0.556],
    [d * 1.115, r * key * 0.481], [d * 1.115, 0],
  ], heavy ? 10 : 16, axis)
  const keys = [7, 6, 10, 8, 5, 8][model]
  const span = heavy ? 0.052 : 0.041
  for (let j = 0; j < keys; j++) {
    const a = 2 * Math.PI * (j + 0.5) / keys
    const u = Math.cos(a), v = Math.sin(a)
    const radial: V = [0, u, s * v], tangent: V = [0, -v, s * u]
    const pt = (depth: number, radius: number, h = 0): V =>
      [x + s * depth * d, r + radius * r * Math.cos(a + h), z + s * radius * r * Math.sin(a + h)]
    const foot = r * (key - 0.039), head = r * (seat - 0.044)
    const offset = heavy || model === 3 ? 0 : 0.026
    const finish = model === 0 ? steel : model === 4 ? iron : rim
    // Convex forged ribs flatten toward the seat. The estate has paired
    // return webs and the coach a wide, closed reduction drum.
    t.loft(finish, [
      [foot, span * 0.58, d * 0.096, 0.005, 0, d * 0.75],
      [foot + 0.024, span * 0.49, d * 0.133, 0.008, 0, d * 0.872],
      [head - 0.019, span * 0.54, d * 0.121, 0.006, offset, d * 0.913],
      [head, span * 0.73, d * 0.143, 0.006, offset, d * 0.907],
    ], at, [radial, tangent, axis[0]])
    if (model === 4)
      t.beam(alloy, pt(0.814, key - 0.024, -0.127), pt(0.905, seat - 0.044, -0.202), 0.019, 0.023)
    const centre = key * 0.715
    t.pipe(seal, pt(0.893, centre), pt(0.979, centre), heavy ? 0.017 : 0.012, 8)
    t.pipe(heavy ? passivate : alloy, pt(0.951, centre), pt(1.065, centre), heavy ? 0.012 : 0.008, 6)
  }
  // Replaceable tread blocks follow the shoulder exactly. No outer
  // corner is beyond the nominal contact circle or the steering stop.
  const tread = b.theme === 'ice' ? 48 : b.theme === 'badlands' ? 32 : 40
  for (let j = 0; j < tread; j++) {
    const a = j * 2 * Math.PI / tread
    const pitch = 2 * Math.PI / tread
    const at = (d0: number, k: number, f: number): V =>
      [x + s * d * d0, r + r * k * Math.cos(a + pitch * f), z + s * r * k * Math.sin(a + pitch * f)]
    const h = b.theme === 'ice' && j % 2 ? -0.23 : 0.25
    const a0 = at(land - 0.015, 0.995, 0), a1 = at(land - 0.015, 0.995, 0.42)
    const c0 = at(0.81, 0.974, h), c1 = at(0.81, 0.974, h + 0.42)
    const d0 = at(0.943, 0.893, h), d1 = at(0.943, 0.893, h + 0.42)
    t.face([a0, c0, c1, a1], seal, axis[0])
    t.face([c0, d0, d1, c1], seal, axis[0])
  }
}
