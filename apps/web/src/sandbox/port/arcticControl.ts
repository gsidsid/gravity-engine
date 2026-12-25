import type { Inspection } from './arcticSchedule'
import type { Yard, Pose } from './fabrication'
import { slab, facade } from './fabrication'
import { type Works, tile } from './kit'
import { alloy as c, sides } from './arcticSkin'

/** Freight seal reader and thermal scan at each cold-chain transfer.
 * Keep all vertical equipment on the dock side of the camera shoulder.
 * The edge strips are flush with the sensor slab. */
function scanner(g: Works, near: boolean) {
  slab(g, c.shale, [0, 0.541, 0], [1.358, 0.932, 3.274], 0.21)
  slab(g, c.blue, [0, 1.113, 0], [1.239, 0.324, 2.882], 0.27)
  g.box(c.slate, [0.31, 2.598, 0], [0.522, 3.712, 2.24], 0.121)
  for (const q of sides) {
    g.pipe(c.armour, [0.09, 0.712, q * 1.14], [0.09, 4.411, q * 1.14], 0.168, near ? 16 : 7)
    g.box(c.copper, [0.067, 1.44, q * 1.38], [0.778, 1.78, 0.243], 0.061)
    g.face(tile.checker, -0.43, 0.957, q * 1.3, 0.431, 0.396, -1)
    facade(g, tile.ice, [0.082, 3.883, q * 1.23], 0.438, 0.497, 'z', q)
    g.box(c.shale, [-0.292, 2.016, q * 0.717], [0.418, 1.416, 0.609], 0.041)
    g.face(tile.vent, -0.526, 2.016, q * 0.717, 0.488, 1.278, -1)
  }
  slab(g, c.linen, [-0.04, 4.28, 0], [1.231, 0.791, 2.688], 0.23)
  g.face(tile.grid, -0.66, 4.34, 0, 2.38, 0.41, -1)
  g.face(tile.orange, -0.66, 4.082, 0, 2.09, 0.113, -1)
  g.face(tile.workshop, -0.311, 3.293, 0, 2.048, 0.526, -1, 0xffffff, 0)
  g.lamp([-0.69, 4.101, 0.821], c.lamp, 1.563)
  g.lamp([-0.69, 4.101, -0.821], c.lamp, 1.563)
  if (!near) return
  for (let j = 0; j < 3; j++) {
    const h = 1.493 + j * 0.533
    g.pipe(c.shadow, [-0.158, h, 0], [-0.593, h, 0], 0.205, 18)
    g.pipe(c.zinc, [-0.596, h, 0], [-0.653, h, 0], 0.178, 18)
    g.pipe(c.glazing, [-0.66, h, 0], [-0.688, h, 0], 0.141, 18)
  }
  for (const q of sides) {
    for (let j = 0; j < 8; j++) {
      const h = 1.416 + j * 0.315
      g.pipe(j === 3 ? c.red : c.zinc, [0.09, h, q * 1.14], [0.09, h + 0.046, q * 1.14], 0.196, 14)
    }
    for (const p of sides)
      g.pipe(c.zinc, [0.44 * p, 0.312, q * 1.311], [0.44 * p, 1.112, q * 1.311], 0.053, 9)
  }
}
function slide(g: Works) {
  for (const s of sides) {
    g.roof(tile.ice, s * 5.481, 0, 0, 0.781, 0.251)
    g.roof(tile.orange, s * 5.472, 0, -0.391, 0.467, 0.353)
    g.lamp([s * 5.431, 0.061, -0.06], c.remote, 1.327)
  }
}
function stroke(g: Works) {
  g.box(c.shadow, [0, 0, 0], [0.244, 0.376, 0.886], 0.067)
  g.face(tile.ice, -0.129, 0.05, 0, 0.763, 0.166, -1)
  g.lamp([-0.171, 0.036, 0], c.remote, 1.32)
}
function easing(time: number) {
  const t = Math.max(0, Math.min(1, time))
  return t * t * (3 - 2 * t)
}
export function inspections(y: Yard, calls: Inspection[]) {
  const sensors: Pose[] = [],
    tracks = [],
    lenses = []
  for (const { side, z, delta, dwell } of calls) {
    const x = 157.57 * side,
      turn = side < 0 ? 2 : 0
    sensors.push([x, 0.04, z + 6.28, turn])
    y.imprints.push([x, 0.074, z + 6.28, turn, 1.25, 2.919])
    // The sensor sweep completes while the wheels stand still. Reset only
    // after departure, leaving the stop stripe lit in the gap between cabs.
    const progress = (t: number) => {
      const phase = delta(t)
      return easing(0.5 + phase / dwell) - easing((phase - 1.67) / 1.219)
    }
    tracks.push((t: number): Pose => [136 * side, 0.144, z - 5.92 + 11.84 * progress(t)])
    lenses.push((t: number): Pose => [x - 0.516 * side, 3.47, z + (5.72 + 1.12 * progress(t)), turn])
  }
  const label = 'Frost • seal readers'
  y.order(label, (g) => scanner(g, false), ...sensors)
  y.detail(label, (g) => scanner(g, true), 132)
  y.motion('Frost • seal inspection', slide, ...tracks)
  y.motion('Frost • reader carriage', stroke, ...lenses)
}
