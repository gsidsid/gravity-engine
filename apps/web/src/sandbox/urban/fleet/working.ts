import { label, legend } from '../../port/legends'
import { formedTube, metal } from '../../port/metalwork'
import { type V, X, Y, Z } from '../../vessel/geometry'
import { scan } from '../../motorpool/shop'
import { type Car, sides, iron, alloy, steel, seal } from './schedule'
import { cabin } from './cabin'

// Cab-over sweeper with demountable refuse cassette. Both brooms are
// between the wheels, inside the outer edge of the wheel envelope.
// The near side is open to the operator for checking the suction shoe.
export function sweeper(b: Car) {
  const { t, rig, belt: y, fine } = b
  cabin(b, {
    base: y - 0.05,
    half: 0.894,
    rail: 0.792,
    offset: 0,
    top: 2.239,
    posts: [
      [0.053, 0.172],
      [0.542, 0.551],
      [1.928, 1.61],
    ],
  })
  rig.pod(
    b.ink[0],
    [
      [-1.968, 0, 1.335, 0.723, 0.321],
      [-1.873, 0, 1.39, 0.844, 0.457],
      [-1.632, 0, 1.508, 0.931, 0.588],
      [-0.29, 0, 1.526, 0.913, 0.61],
      [0.055, 0, 1.508, 0.871, 0.606],
    ],
    0.54,
  )
  t.box(iron, [0, 2.225, 0.922], [0.938, 0.161, 0.251])
  rig.strip([-0.415, 2.331, 0.93], [0.415, 2.331, 0.93], Z, 0.098, scan)
  t.box(metal.amber(), [0, 2.3, 0.848], [0.877, 0.16, 0.15], fine ? 0.031 : 0)
  for (const s of sides) {
    const x = s * 0.824
    t.beam(steel, [s * 0.525, 0.963, -0.277], [x, 0.302, -0.018], 0.102, 0.1)
    t.turn(
      seal,
      [x, 0, 0],
      [
        [0.012, 0],
        [0.012, 0.237],
        [0.202, 0.173],
        [0.202, 0],
      ],
      fine ? 24 : 8,
      [Y, Z, X],
    )
    t.pipe(b.accent, [x, 0.162, 0], [x, 0.266, 0], 0.196, fine ? 20 : 8)
    t.pipe(alloy, [x, 0.259, 0], [x, 0.407, 0], 0.087, fine ? 12 : 6)
    t.box(iron, [s * 0.902, 1.48, -0.711], [0.088, 0.655, 1.109])
    if (!fine) continue
    for (let i = 0; i < 20; i++) {
      const a = i * Math.PI * 0.1
      const at = (r: number, h: number): V => [x + Math.cos(a) * r, h, Math.sin(a) * r]
      t.beam(iron, at(0.229, 0.024), at(0.169, 0.19), 0.024, 0.032)
    }
    t.pipe(steel, [x, 0.24, 0], [x, 0.414, 0], 0.115, 12)
    for (let j = 0; j < 7; j++)
      t.box(steel, [s * 0.95, 1.261 + j * 0.076, -0.711], [0.041, 0.041, 0.928], 0.009)
    t.box(b.accent, [s * 0.939, 1.891, -0.693], [0.081, 0.169, 1.446], 0.026)
    for (const z of [-1.352, -0.315]) {
      t.beam(iron, [s * 0.813, 1.739, z], [s * 0.608, 2.137, z], 0.083, 0.114, 0.018)
      if (s > 0) t.beam(steel, [0.663, 2.134, z], [-0.663, 2.134, z], 0.043, 0.056)
    }
    formedTube(
      t,
      seal,
      [
        [s * 0.82, 1.193, -1.452],
        [s * 0.999, 1.193, -1.452],
        [s * 0.999, 0.903, -1.452],
        [s * 0.999, 0.842, -0.128],
        [s * 0.843, 0.495, -0.022],
      ],
      0.038,
      0.088,
      9,
    )
    t.box(b.livery, [s * 0.889, 1.366, 0.392], [0.064, 0.32, 0.267], 0.019)
    t.box(iron, [s * 0.819, 1.31, 1.613], [0.091, 0.174, 0.353], 0.018)
    t.beam(steel, [s * 0.82, 1.033, 0.389], [s * 0.956, 0.952, 0.472], 0.059, 0.046)
  }
  if (!fine) return
  t.box(iron, [0, 1.311, -1.955], [1.239, 0.438, 0.142], 0.056)
  t.box(b.livery, [0, 1.299, -2.014], [0.926, 0.27, 0.081], 0.019)
  legend(t, label.warning, [0, 1.298, -2.06], 0.847, 0.214, 0.32, [-1, 0, 0], Y)
  t.box(steel, [0, 0.26, 1.978], [1.81, 0.121, 0.174], 0.042)
}

// Short-haul heavy hauler. The operator pod is offset away from the
// hitch inspection walkway. A slotted fifth wheel takes trailers from
// the rear. The exposed pressure lines feed a pair of quick couplings.
export function tractor(b: Car) {
  const { t, belt: y, fine } = b
  cabin(b, {
    base: y - 0.031,
    half: 0.731,
    rail: 0.606,
    offset: -0.284,
    top: 2.12,
    posts: [
      [0.373, 0.535],
      [1.627, 1.503],
      [2.975, 2.331],
    ],
  })
  t.loft(
    b.accent,
    [
      [0.119, 0.142, 0.116, 0.042],
      [0.539, 0.312, 0.328, 0.076],
      [2.343, 0.312, 0.328, 0.103],
      [2.869, 0.136, 0.159, 0.041],
    ],
    [0.759, 1.358, 0],
    [Z, X, Y],
  )
  t.box(iron, [0, y + 0.043, -1.363], [1.621, 0.149, 2.93])
  for (const s of sides) {
    t.box(b.accent, [s * 0.841, y + 0.117, -1.454], [0.184, 0.189, 2.946])
    t.box(steel, [s * 0.327, 1.24, -1.552], [0.277, 0.193, 1.83])
  }
  const up = [Y, Z, X] as [V, V, V]
  const n = fine ? 32 : 10
  t.turn(
    steel,
    [0, 0, -1.466],
    [
      [1.304, 0.138],
      [1.304, 0.659],
      [1.389, 0.669],
      [1.425, 0.624],
      [1.425, 0.138],
    ],
    n,
    up,
    -2.89,
    2.89,
    true,
  )
  const throat = (i: number, y: number): V => [
    0.138 * Math.sin(-2.89 + (5.78 * i) / n),
    y,
    -1.466 + 0.138 * Math.cos(-2.89 + (5.78 * i) / n),
  ]
  for (let i = 0; i < n; i++) {
    const q = throat(i, 1.304)
    t.face([q, throat(i + 1, 1.304), throat(i + 1, 1.425), throat(i, 1.425)], iron, [
      -q[0],
      0,
      -1.466 - q[2],
    ])
  }
  if (!fine) return
  for (const s of sides) {
    const x = s * 0.287
    t.beam(alloy, [x * 0.5, 1.376, -1.741], [s * 0.383, 1.376, -2.341], 0.118, 0.169, 0.019)
    t.pipe(iron, [x, 1.197, -1.539], [s * 0.634, 1.197, -1.539], 0.114, 14)
    t.pipe(alloy, [s * 0.579, 1.197, -1.539], [s * 0.689, 1.197, -1.539], 0.078, 14)
    t.box(steel, [s * 0.901, 1.127, -2.727], [0.279, 0.21, 0.469], 0.036)
    t.box(iron, [s * 1.029, 0.76, -3.008], [0.184, 0.478, 0.384], 0.036)
    t.box(b.livery, [s * 1.029, 0.747, -3.195], [0.132, 0.281, 0.044])
    for (let j = 0; j < 6; j++)
      t.box(steel, [s * 0.843, y + 0.217, -2.562 + 0.428 * j], [0.17, 0.029, 0.091])
    t.box(iron, [s * 0.881, 1.15, 0.388], [0.349, 0.181, 0.142], 0.029)
    const point = (z: number, h: number): V => [x, h, z]
    formedTube(
      t,
      s === 1 ? metal.amber() : seal,
      [
        point(0.66, 1.563),
        point(0.126, 1.563),
        point(-0.138, 1.855),
        point(-0.52, 1.855),
        point(-0.52, 1.227),
      ],
      0.042,
      0.119,
      10,
    )
    t.pipe(steel, point(-0.52, 1.187), point(-0.52, 1.341), 0.087, 12)
  }
  t.box(iron, [0, 1.224, -0.48], [0.927, 0.186, 0.412], 0.051)
  t.box(iron, [1.068, 1.358, 1.491], [0.132, 0.396, 1.426], 0.031)
  for (let j = 0; j < 9; j++)
    t.box(steel, [1.139, 1.36, 0.909 + 0.146 * j], [0.066, 0.331, 0.067], 0.014)
  t.beam(steel, [0.987, 1.68, 0.723], [0.987, 1.93, 0.723], 0.047)
  t.beam(steel, [0.987, 1.63, 2.289], [0.987, 1.93, 2.289], 0.047)
  t.beam(alloy, [0.987, 1.912, 0.69], [0.987, 1.912, 2.32], 0.046)
}
