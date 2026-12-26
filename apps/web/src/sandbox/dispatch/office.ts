import { transferQuays } from '../port/layout'
import { type Yard, type Pose } from '../port/fabrication'
import { label, legend } from '../port/legends'
import { type Works, tile } from '../port/kit'
import { letters } from '../frontage/sign'
import {
  Rig,
  metal,
  glass,
  carbon,
  steel,
  iron,
  graphite,
  gasket,
  chrome,
  alloy,
  amber,
  ivory,
  brass,
  signs,
} from '../motorpool/shop'
import type { V } from '../vessel/geometry'

const street: V = [-1, 0, 0]
const right: V = [0, 0, 1]
const enamel = 0x9a5133,
  jade = 0x32494e

/** The quay face is the vertical part of the retaining course. Local
 * -X points into a 3.6%-of-width recess. Nothing enters the swept road,
 * even on the narrow west quay. Catwalk and pipes share a hard datum. */
function scalesOffice(g: Works, near: boolean) {
  const r = new Rig(g, 'cargo', { paint: enamel, detail: near ? 'near' : 'road' })
  // Folded balcony on a pair of continuous stringers.
  r.cover(
    iron,
    0.219,
    [
      [-0.019, -15.87],
      [-1.539, -15.87],
      [-2.231, -15.089],
      [-2.231, 14.69],
      [-1.607, 15.77],
      [-0.019, 15.77],
    ],
    0.224,
    0.042,
    metal,
    0.129,
  )
  r.box(graphite, -1.91, -0.104, 0, 0.566, 0.21, 29.72, 0.031)
  r.box(alloy, -2.197, 0.048, 0, 0.098, 0.216, 29.694, 0.018)
  r.box(jade, -1.148, 3.911, 0.35, 2.17, 0.262, 25.46, 0.071)
  r.box(iron, -0.911, 3.65, 0.34, 1.81, 0.269, 25.39, 0.053)
  for (let i = -4; i <= 4; i++) {
    const z = i * 3.61
    r.beam(steel, [-0.22, -1.417, z], [-1.831, -0.186, z], 0.197, 0.246)
    if (Math.abs(i) < 4) r.beam(steel, [-0.092, 3.142, z], [-1.856, 3.813, z], 0.148, 0.163)
    if (!near) continue
    g.roof(tile.grating, -1.318, 0.222, z, 1.405, 3.578)
    r.cheek(
      alloy,
      -1,
      -2.258,
      [
        [z - 0.151, -0.126],
        [z + 0.124, -0.126],
        [z + 0.186, 0.139],
        [z - 0.191, 0.139],
      ],
      0.073,
      0.009,
      metal,
    )
    for (const s of signs) r.screw([-2.26, 0.039, z + 0.086 * s], street, 0.032)
  }
  // Guard rails have closed returns. Access is from two separate
  // pressure doors; no ladder or step is projected into the road.
  for (let j = 0; j < 16; j++) {
    const z = -14.48 + 1.928 * j
    r.pipe(steel, [-2.119, 0.21, z], [-2.119, 1.313, z], 0.042, 9)
    if (near) r.pipe(alloy, [-2.119, 0.222, z], [-2.119, 0.34, z], 0.084, 10)
  }
  for (const y of [0.722, 1.316]) {
    r.pipe(y > 1 ? brass : steel, [-2.119, y, -14.525], [-2.119, y, 14.485], 0.044, 9)
    for (const s of signs) r.pipe(steel, [-2.119, y, 14.46 * s], [-0.027, y, 14.46 * s], 0.044, 9)
  }

  // Raked mullions stand off real recessed glass. The deep hood and
  // sill shield the cabin's work lights from approaching drivers.
  const bay = 2.31
  r.box(graphite, -0.412, 1.939, 0, 0.871, 3.401, 6 * bay + 0.34, 0.08)
  for (let i = 0; i < 6; i++) {
    const z = (i - 2.5) * bay
    const a = z - bay * 0.5 + 0.059,
      b = z + bay * 0.5 - 0.059
    r.panel(
      0x324c56,
      [
        [-0.954, 1.321, a],
        [-1.106, 3.17, a],
        [-1.106, 3.17, b],
        [-0.954, 1.321, b],
      ],
      [-0.996, -0.082, 0],
      0.068,
      0.014,
      glass,
      0.065,
    )
    r.beam(iron, [-0.979, 1.259, a - 0.059], [-1.173, 3.334, a - 0.059], 0.176, 0.167)
    if (i === 5) r.beam(iron, [-0.979, 1.259, b + 0.059], [-1.173, 3.334, b + 0.059], 0.176, 0.167)
    r.cheek(
      i === 3 ? enamel : jade,
      -1,
      -1.018,
      [
        [a, 0.394],
        [a, 1.167],
        [b, 1.167],
        [b, 0.542],
        [b - 0.119, 0.394],
      ],
      0.218,
      0.024,
      metal,
      0.036,
    )
    if (i === 3 || i === 1 || i === 5) {
      r.strip([-1.824, 3.629, a + 0.12], [-1.824, 3.629, b - 0.12], street, 0.062)
      g.lamp([-1.855, 3.632, z], 0xffdd9c, 1.38)
      g.lamp([-1.55, 3.419, z], 0xffdd9c, 4.96, -0.83)
    }
    if (near) {
      r.beam(alloy, [-1.04, 1.312, a - 0.059], [-1.246, 3.231, a - 0.059], 0.065, 0.048)
      for (const t of signs) {
        r.screw([-1.026, 1.032, z + t * 0.934], street, 0.02)
        r.screw([-1.026, 0.533, z + t * 0.934], street, 0.02)
      }
      r.box(gasket, -1.117, 3.156, z, 0.059, 0.078, b - a)
      r.box(gasket, -0.98, 1.341, z, 0.072, 0.069, b - a)
      if (i < 2 || i === 5) {
        for (let j = 0; j < 8; j++)
          r.box(steel, -1.078, 0.465 + j * 0.081, z, 0.105, 0.032, 1.291, 0.011)
      }
    }
  }
  r.box(steel, -0.783, 1.241, 0, 0.728, 0.154, 14.171, 0.028)
  r.box(iron, -0.993, 3.352, 0, 0.701, 0.305, 14.103, 0.031)
  r.box(alloy, -2.233, 3.858, 0.349, 0.061, 0.123, 25.42)
  for (const s of signs) {
    const z = s * 8.599
    r.box(iron, -0.204, 1.692, z, 0.433, 2.972, 2.47, 0.121)
    for (const t of signs) {
      const a = z + t * 0.504
      r.cheek(
        steel,
        -1,
        -0.493,
        [
          [a - 0.489, 0.229],
          [a - 0.489, 2.659],
          [a - 0.327, 2.81],
          [a + 0.307, 2.81],
          [a + 0.487, 2.66],
          [a + 0.487, 0.229],
        ],
        0.162,
        0.019,
        metal,
        0.077,
      )
      r.cheek(
        graphite,
        -1,
        -0.523,
        [
          [a - 0.298, 1.51],
          [a - 0.298, 2.231],
          [a + 0.299, 2.231],
          [a + 0.299, 1.51],
        ],
        0.037,
        0.018,
        carbon,
        0.126,
      )
      r.cheek(
        0x4f6462,
        -1,
        -0.579,
        [
          [a - 0.258, 1.558],
          [a - 0.258, 2.187],
          [a + 0.261, 2.187],
          [a + 0.261, 1.558],
        ],
        0.06,
        0.006,
        glass,
        0.109,
      )
      if (near) {
        r.pipe(alloy, [-0.577, 1.062, z + 0.162 * t], [-0.577, 1.475, z + 0.162 * t], 0.022, 10)
        for (const y of [1.069, 1.467])
          r.pipe(steel, [-0.482, y, z + 0.162 * t], [-0.59, y, z + 0.162 * t], 0.024, 9)
      }
    }
    // The diffuser sits inside a bezel. Give it a real cavity so a
    // backing triangle cannot cover part of a label from a long lens.
    r.box(graphite, -0.438, 3.078, z, 0.467, 0.532, 2.164, 0.06)
    for (const b of signs) {
      r.box(steel, -0.759, 3.078 + b * 0.236, z, 0.211, 0.053, 1.98, 0.008)
      r.box(iron, -0.751, 3.078, z + b * 0.947, 0.214, 0.426, 0.089, 0.01)
    }
    legend(g.g, s > 0 ? label.cargo : label.stairs, [-0.842, 3.078, z], 1.825, 0.429, 0.43, right)
    for (const t of signs) {
      const a = s * 12.91 + t * 0.223
      r.pipe(t > 0 ? steel : alloy, [-0.996, 0.227, a], [-0.996, 3.697, a], 0.167, 17)
      if (!near) continue
      for (const y of [0.362, 1.669, 2.875, 3.432])
        r.pipe(t > 0 ? amber : iron, [-0.996, y, a], [-0.996, y + 0.078, a], 0.196, 16)
    }
    r.box(iron, -0.488, 1.27, 11.227 * s, 0.927, 2.011, 1.821, 0.123)
    g.face(tile.vent, -0.958, 1.32, 11.227 * s, 1.498, 1.641, -1, 0x9ca09a)
    r.box(enamel, -0.759, 2.876, 11.227 * s, 0.782, 1.003, 1.621, 0.091)
    letters(g, s > 0 ? 'B2' : 'A1', [-1.209, 2.862, 11.227 * s], right, [0, -1, 0], 0.697, ivory)
    if (!near) continue
    r.box(iron, -0.486, 1.684, z + 1.085, 0.281, 0.527, 0.256, 0.048)
    r.strip([-0.647, 1.741, z + 1.024], [-0.647, 1.741, z + 1.152], street, 0.043)
    r.hose(
      brass,
      [
        [-0.651, 0.802, s * 12.596],
        [-0.839, 0.802, s * 12.466],
        [-0.839, 0.802, s * 12.251],
        [-0.763, 0.802, s * 12.102],
      ],
      0.049,
      10,
    )
    legend(g.g, label.warning, [-0.53, 0.999, z - 0.557], 0.438, 0.113, 0, right)
  }
}

// Supply pairs enter and leave the retaining gallery in swept elbows;
// the terminal cap holds the non-return valve and isolation wheel.
function trunk(g: Works, near: boolean) {
  const r = new Rig(g, 'tanker', { detail: near ? 'near' : 'road' })
  for (let i = 0; i < 3; i++) {
    const y = 0.776 + i * 0.717
    const m = i === 2 ? jade : i === 1 ? alloy : steel
    const radius = i === 2 ? 0.176 : 0.291
    const path: V[] = [
      [0.063, y, -11.048],
      [-0.678, y, -11.048],
      [-1.097, y, -10.956],
      [-1.386, y, -10.744],
      [-1.54, y, -10.456],
      [-1.562, y, -10.049],
      [-1.562, y, 10.049],
      [-1.54, y, 10.456],
      [-1.386, y, 10.744],
      [-1.097, y, 10.956],
      [-0.678, y, 11.048],
      [0.063, y, 11.048],
    ]
    if (near) r.hose(m, path, radius, 18)
    else {
      r.pipe(m, path[5], path[6], radius, 7)
      for (const [a, b, c] of [
        [0, 2, 5],
        [11, 9, 6],
      ]) {
        r.pipe(m, path[a], path[b], radius, 7)
        r.pipe(m, path[b], path[c], radius, 7)
      }
    }
    for (const s of signs) {
      const z = s * 9.414
      r.pipe(iron, [-1.562, y, z - 0.139], [-1.562, y, z + 0.139], radius + 0.072, 17)
      if (!near) continue
      for (const t of signs)
        r.pipe(
          i === 0 ? enamel : brass,
          [-1.562, y, z + t * 0.088],
          [-1.562, y, z + t * 0.127],
          radius + 0.081,
          19,
        )
      r.disc(iron, [0, y, s * 11.048], street, [
        [0, radius + 0.159],
        [0.126, radius + 0.159],
        [0.167, radius + 0.107],
        [0.168, radius - 0.036],
      ])
    }
  }
  for (let i = -2; i <= 2; i++) {
    const z = i * 4.318
    r.box(iron, -0.394, 1.584, z, 0.811, 2.92, 0.294, 0.079)
    r.beam(steel, [-0.56, 0.172, z], [-1.974, 0.361, z], 0.202, 0.23)
    r.beam(steel, [-0.56, 2.866, z], [-1.974, 2.591, z], 0.172, 0.217)
    r.pipe(steel, [-1.968, 0.31, z], [-1.968, 2.661, z], 0.083, 12)
    if (!near) continue
    for (const y of [0.296, 2.618]) r.socket(chrome, [-2.012, y, z], street, 0.081, 0.062)
  }
  r.box(jade, -0.8, 3.399, 0, 1.616, 0.437, 22.859, 0.082)
  r.box(iron, -1.479, 3.141, 0, 0.321, 0.181, 22.674, 0.038)
  for (const z of [-4.3, 4.3]) {
    r.strip([-1.643, 3.16, z - 1.75], [-1.643, 3.16, z + 1.75], street, 0.047)
    g.lamp([-1.664, 3.159, z], 0xb5e1ed, 0.96)
    g.lamp([-1.779, 3.04, z], 0xb5e1ed, 4.12, -0.59)
  }
  if (!near) return
  g.face(tile.vent, -1.611, 3.401, 0, 7.34, 0.328, -1, 0x939b99)
  for (const z of [-6.873, 6.873]) {
    r.pipe(iron, [-1.56, 1.493, z], [-1.936, 1.493, z], 0.132, 16)
    r.socket(enamel, [-1.923, 1.493, z], street, 0.227, 0.106)
    r.box(jade, -1.951, 0.767, z, 0.097, 0.276, 0.667, 0.028)
    legend(g.g, label.return, [-2.043, 0.767, z], 0.614, 0.153, 0, right)
  }
}

export function transferGalleries(y: Yard, scales: readonly Pose[]) {
  const offices: Pose[] = [],
    runs: Pose[] = []
  for (const [x, z, w, d, h] of transferQuays) {
    const side = Math.sign(x),
      height = Math.min(12, h * 0.19)
    const add = (list: Pose[], u: number) =>
      list.push([x - side * w * 0.964, height * 0.398, z + side * u, side > 0 ? 0 : 2])
    if (scales.some(([a, , b]) => Math.sign(a) === side && Math.abs(b - z) < 0.5)) add(offices, 0)
    const reach = d * 0.82
    // Leave a full bay between the two long services for expansion.
    for (const t of signs)
      for (const centre of [32, 59, 112, 139]) {
        if (centre + 12 < reach) add(runs, t * centre)
      }
  }
  const name = 'Range • transfer gallery'
  y.order(name, (g) => scalesOffice(g, false), ...offices)
  y.detail(name, (g) => scalesOffice(g, true), 83)
  y.order('Range • coolant mains', (g) => trunk(g, false), ...runs)
  y.detail('Range • coolant mains', (g) => trunk(g, true), 62)
}
