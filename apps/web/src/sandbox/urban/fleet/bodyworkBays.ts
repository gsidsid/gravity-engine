import { type Car, sides, steel, alloy, iron, seal } from './schedule'
import { type Axes, Y } from '../../vessel/geometry'

// Quick disconnect, recessed under a protective ring. X is measured
// inward from the legal body width, including the outermost casting.
function socket(b: Car, s: number, y: number, z: number, r: number) {
  const { t, half } = b
  const axis: Axes = [[s, 0, 0], Y, [0, 0, s]]
  const point = (d: number): [number, number, number] => [s * (half - d), y, z]
  t.turn(steel, point(0), [
    [-0.018, 0],
    [-0.018, r],
    [-0.005, r],
    [-0.001, r * 0.919],
    [-0.001, r * 0.731],
    [-0.008, r * 0.70],
  ], 20, axis)
  t.turn(seal, point(0), [[-0.008, r * 0.70], [-0.008, 0]], 20, axis)
  t.pipe(alloy, point(0.01), point(0.003), r * 0.424, 8)
  t.box(b.accent, point(0.003), [0.004, 0.16 * r, 0.62 * r])
}

function pump(b: Car, s: number) {
  const { rig, half, t } = b
  const x = (d: number) => s * (half - d)
  // Wash-water regulator next to the relief vanes. The bottom edge
  // clears the moving suction head under the midpoint of the chassis.
  rig.cheek(iron[0], s, x(0.012), [
    [-0.544, 0.838], [-0.449, 0.933], [0.572, 0.933],
    [0.572, 0.448], [0.493, 0.369], [-0.544, 0.369],
  ], 0.027, 0.005)
  t.box(b.accent, [x(0.013), 0.643, -0.288], [0.016, 0.409, 0.376])
  if (!b.fine) return
  socket(b, s, 0.683, -0.288, 0.121)
  for (const d of sides)
    t.pipe(steel, [x(0.011), 0.497, -0.288 + d * 0.086], [x(0.001), 0.497, -0.288 + d * 0.086], 0.027, 8)
  for (let j = 0; j < 6; j++) {
    const y = 0.477 + 0.065 * j
    t.beam(steel, [x(0.01), y, -0.032], [x(0.01), y + 0.058, 0.487], 0.024, 0.015)
  }
}

function steps(b: Car, s: number) {
  const { rig, half, t } = b
  const x = (d: number) => s * (half - d)
  // The offset cab only boards from the operator's side. The opposite
  // side carries the three traction battery latches below the power pack.
  if (s < 0) {
    rig.cheek(seal[0], s, x(0.012), [
      [0.124, 0.913], [0.23, 1.019], [1.369, 1.019],
      [1.369, 0.472], [1.274, 0.377], [0.124, 0.377],
    ], 0.038, 0.008, 2)
    for (const y of [0.456, 0.722]) {
      t.box(steel, [x(0.012), y, 0.736], [0.019, 0.079, 1.063], b.fine ? 0.005 : 0)
      if (!b.fine) continue
      for (let j = 0; j < 11; j++)
        t.box(seal, [x(0.003), y + 0.006, 0.287 + 0.09 * j], [0.004, 0.037, 0.048])
    }
    if (b.fine) {
      t.box(b.livery, [x(0.011), 0.945, 0.609], [0.014, 0.046, 0.63])
      t.box(alloy, [x(0.009), 0.937, 1.118], [0.015, 0.071, 0.17], 0.004)
    }
  } else {
    rig.cheek(iron[0], s, x(0.012), [
      [-0.316, 0.926], [-0.229, 1.013], [1.273, 1.013], [1.273, 0.386], [-0.316, 0.386],
    ], 0.036, 0.008)
    for (let i = 0; i < 3; i++) {
      const z = -0.011 + 0.497 * i
      t.box(b.accent, [x(0.013), 0.696, z], [0.015, 0.481, 0.446], b.fine ? 0.005 : 0)
      if (!b.fine) continue
      t.box(alloy, [x(0.006), 0.858, z], [0.01, 0.064, 0.283])
      t.box(seal, [x(0.003), 0.86, z], [0.005, 0.032, 0.181])
      for (const y of [0.547, 0.611, 0.675])
        t.box(iron, [x(0.006), y, z], [0.008, 0.023, 0.329])
    }
  }
}

function chiller(b: Car, s: number) {
  const { rig, half, t } = b
  const x = (d: number) => s * (half - d)
  rig.cheek(b.accent[0], s, x(0.013), [
    [-0.342, 0.959], [-0.29, 1.011], [1.283, 1.011], [1.36, 0.934], [1.36, 0.415], [-0.342, 0.415],
  ], 0.031, 0.006)
  t.box(iron, [x(0.012), 0.721, 0.182], [0.013, 0.457, 0.898])
  if (!b.fine) return
  for (let j = 0; j < 10; j++)
    t.box(steel, [x(0.006), 0.719, -0.207 + 0.086 * j], [0.009, 0.367, 0.031])
  socket(b, s, 0.752, 1.011, 0.149)
  t.box(b.livery, [x(0.011), 0.524, 1.017], [0.014, 0.058, 0.433])
}

// The rocker and all opening lids stay between adjacent wheel wells.
export function serviceDoors(b: Car) {
  if (!b.mid) return
  for (const s of sides) {
    if (b.model === 1) pump(b, s)
    else if (b.model === 2) steps(b, s)
    else if (b.model === 5) chiller(b, s)
  }
}
