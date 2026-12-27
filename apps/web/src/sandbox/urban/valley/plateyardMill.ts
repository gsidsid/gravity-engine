import { tile } from '../../port/kit'
import { label } from '../../port/legends'
import { metal } from '../../port/metalwork'
import { type V, X, Y, Z } from '../../vessel/geometry'
import { both, type Site } from './frame'
import { plate } from './rigging'
import { shed } from './plateyard'

const millScale = metal.carbon(0x332e2c)
const heat = metal.turned(0x96624b)
const iron = metal.satin(0x4e5559)
const ceramic = metal.ceramic(0x8e8474)

// Three separate process ducts over the rolling mill. Strip, soak and
// straighten share a bearing grid. Above it, the extraction circuit is
// selected by climate. The exhaust line and roof access stay at 74 m.
export function extraction(b: Site) {
  const { t, p, dry, ice, fine, mid } = b
  const axes: [V, V, V] = [Y, X, Z]
  const front = dry ? 8 : ice ? 10 : 12
  const rear = dry ? -50 : -55
  const width = dry ? 11.48 : ice ? 14.3 : 12.77
  for (const [index, x] of [-56, -18, 20].entries()) {
    const head = ice ? 72.6 : dry ? 69.8 : 70.58
    const lip = ice ? 1.84 : dry ? 1.64 : 1.23
    shed(b, [x - width, x + width, rear, front], 58.5, lip, [
      [60.83, p.dark],
      [head - 1.13, dry ? iron : ice ? p.shell : p.frame, tile.vent, tile.vent, ice ? 0 : tile.grating],
      [head, dry ? b.brick : p.rib],
    ], b.zinc, !dry, 17)

    if (dry) {
      // A sand trap splits the cross-draft before it reaches the suction
      // mouths. The outer stacks stand clear of the lintel between them.
      for (const s of both) {
        const a = x + s * 8.43
        t.loft(b.retaining, [[69.8, 2.12, 28.11, 0.58], [74, 2.12, 28.11, 0.58]],
          [a, 0, -21], axes)
        if (!mid) continue
        t.box(millScale, [a, 73.03, -21], [4.65, 0.87, 52.2], fine ? 0.11 : 0)
        for (let z = -40; z <= 2; z += 10) {
          t.box(p.flank, [a, 70.31, z], [4.96, 1.29, 2.87], fine ? 0.25 : 0)
          if (fine) t.box(iron, [a, 71.22, z], [4.634, 2.65, 0.57], 0.063)
        }
      }
      if (mid) {
        const n = fine ? 15 : 7, pitch = 51 / n
        for (let j = 0; j < n; j++) {
          const z = -46.5 + pitch * (j + 0.5)
          t.box(ceramic, [x, 71.348, z], [13.16, 1.167, pitch * 0.424], fine ? 0.114 : 0)
          if (fine) t.box(iron, [x, 71.969, z - 0.162], [13.14, 0.19, pitch * 0.19])
        }
      }
    } else if (ice) {
      // Insulated shadow joints protect the two snow fences beside the
      // ridge. The heating cables run inside their inboard channels.
      for (const s of both) {
        const a = x + s * (width - 1.65)
        t.box(p.frame, [a, 73.3, -22.5], [1.712, 1.4, 61.4])
        if (mid) {
          t.box(p.shell, [a + s * 0.651, 73.49, -22.5], [0.77, 0.815, 61.14])
          t.box(heat, [a - s * 0.81, 73.69, -22.5], [0.29, 0.19, 59.83])
        }
      }
      if (mid) {
        const step = 2 * (width - 3.3) / 4
        for (let k = 0; k < 5; k++) {
          const a = x - 2 * step + k * step
          t.box(p.rib, [a, 67.4, front + 1.453], [step - 0.48, 10.112, 1.376], fine ? 0.27 : 0)
          t.box(p.frame, [a, 71.483, front + 0.55], [step - 1.03, 1.831, 3.191])
          if (!fine) continue
          t.box(iron, [a, 63.011, front + 2.092], [step - 1.23, 0.35, 0.155])
          t.box(b.lamp, [a, 63.043, front + 2.159], [step - 1.57, 0.107, 0.083])
        }
      }
    } else {
      // Alpine has a roof walk over the rain gutters. Two leaders descend
      // beside the mouth and turn into the wet collection plinth.
      for (const s of both) {
        const a = x + s * 10.8
        t.box(p.frame, [a, 71.09, -21.5], [2.51, 1.12, 62.41])
        t.box(p.rib, [a, 72.8, -21.5], [0.877, 2.4, 58.83])
        if (!mid) continue
        t.box(b.zinc, [a, 73.32, -21.5], [1.198, 0.741, 58.63])
        t.box(iron, [a, 68.613, front + 0.34], [2.63, 3.69, 1.79], fine ? 0.26 : 0)
        t.box(p.frame, [a, 59.624, front + 0.37], [2.45, 2.09, 1.86])
        t.pipe(b.rail, [a, 60.22, front + 0.733], [a, 67.61, front + 0.733], 0.546, fine ? 14 : 8)
        if (fine) for (const y of [61.313, 65.54]) {
          t.pipe(b.zinc, [a, y, front + 0.733], [a, y + 0.414, front + 0.733], 0.633, 14)
          t.box(iron, [a, y + 0.162, front + 0.773], [1.74, 0.153, 0.663])
        }
      }
      if (mid) for (const z of [-45, -21, 3]) {
        t.box(iron, [x, 71.613, z], [22.142, 0.472, 1.34])
        if (fine) {
          t.box(b.rail, [x, 71.866, z], [21.676, 0.253, 0.71])
          t.box(b.zinc, [x, 72.069, z], [18.289, 0.24, 0.173])
        }
      }
    }
    if (!mid) continue
    const u = x - width + 1.2
    t.box(p.dark, [u, 63.2, front + 0.17], [2.72, 4.63, 0.863])
    for (let k = 0; k <= index; k++)
      t.box(b.signal, [u, 64.12 - k * 0.891, front + 0.603], [1.774, 0.357, 0.089])
    if (fine) plate(b, label.pressure, [u, 61.426, front + 0.61], 2.45, 0.583, 0.4)
  }
}

// Crane lands on two full-height piers. Taper is confined to the bevel
// on each replaceable foot. The oil returns and shoes use the same rise.
export function bearing(b: Site, x: number) {
  const { t, p, mid, fine } = b
  const axes: [V, V, V] = [Y, X, Z]
  t.loft(b.retaining, [[0, 7.2, 8.85, 1.04], [3.67, 7.2, 8.85, 1.04]], [x, 0, 52.15], axes)
  t.loft(p.frame, [[3.67, 4.41, 5.25, 0.837], [31.92, 4.41, 5.25, 0.837]], [x, 0, 52.15], axes)
  t.loft(p.rib, [[31.92, 5.56, 6.11, 0.913], [33.319, 5.56, 6.11, 0.913]], [x, 0, 52.15], axes)
  if (!mid) return
  t.box(p.dark, [x, 17.51, 57.511], [5.63, 27.948, 0.61])
  t.box(iron, [x, 28.61, 58.11], [4.89, 5.98, 2.64], fine ? 0.34 : 0)
  t.box(p.trim, [x, 30.26, 59.404], [3.85, 0.69, 0.463])
  for (const s of both) {
    const a = x + s * 2.791
    t.box(p.rib, [a, 17.607, 57.315], [0.81, 28.917, 1.882])
    const q = x + s * 1.069
    t.pipe(iron, [q, 3.33, 58.376], [q, 26.851, 58.376], 0.514, fine ? 14 : 8)
    if (!fine) continue
    for (const y of [6.41, 13.41, 20.41]) {
      t.box(p.frame, [q, y, 58.098], [1.76, 0.392, 1.447], 0.083)
      t.pipe(b.zinc, [q, y - 0.27, 58.376], [q, y + 0.27, 58.376], 0.647, 12)
    }
    t.box(p.dark, [a, 4.22, 58.063], [1.71, 3.63, 1.627], 0.156)
    t.box(b.lamp, [a, 5.446, 58.844], [1.38, 0.471, 0.17])
  }
}

// The strip passes over transverse rolls between two stops. A second
// plate hangs from the travelling magnet, above the roller bed.
export function coolingBed(b: Site) {
  const { t, p, mid, fine, dry, ice } = b
  const z = 55.5
  const ends = [29, 84] as const
  for (const s of both) {
    const q = z + s * 4.919
    t.box(p.frame, [56.5, 1.352, q], [55, 2.681, 1.124])
    t.box(millScale, [56.5, 2.733, q], [54.414, 0.322, 1.278])
    for (const x of mid ? [30.54, 41.05, 54.4, 62.81, 74.17, 82.78] : [30.54, 82.78]) {
      // Keep the rear pedestal toe on the mill side of the door sill.
      // Its edge must clear the apron at z = 49.89 on the finished floor.
      const foot = s < 0 ? q + 0.336 : q
      t.box(b.retaining, [x, 0.626, foot], [2.131, 1.252, 1.646])
      if (fine) t.box(iron, [x, 1.594, q + s * 0.56], [0.785, 2.38, 0.373])
    }
  }
  for (const x of ends) t.box(p.flank, [x, 1.693, z], [0.836, 1.74, 10.314])
  const n = fine ? 32 : mid ? 20 : 9
  for (let j = 0; j < n; j++) {
    const x = 30.41 + 52.18 * j / (n - 1)
    if (fine) {
      t.pipe(j < 13 ? heat : b.rail, [x, 2.319, z - 4.876], [x, 2.319, z + 4.876], 0.746, 12)
      t.pipe(iron, [x, 2.319, z + 5.24], [x, 2.319, z + 5.903], 0.348, 10)
    } else t.box(heat, [x, 2.339, z], [1.32, 1.445, 9.761])
  }
  t.box(heat, [40.88, 3.243, z], [18.422, 0.39, 7.132], fine ? 0.067 : 0)
  if (mid) {
    // Only a line at the freshly cut edge is incandescent.
    t.box(b.fire, [40.88, 3.244, z + 3.546], [18.148, 0.087, 0.076])
    t.box(p.frame, [79.34, 2.23, z + 6.209], [4.011, 3.93, 2.175], fine ? 0.303 : 0)
    t.box(p.flank, [79.34, 3.768, z + 6.213], [4.283, 1.231, 2.394], fine ? 0.14 : 0)
    t.box(p.dark, [79.34, 2.369, z + 7.287], [3.128, 1.03, 0.111])
    t.box(ice ? b.lamp : b.signal, [78.43, 2.38, z + 7.342], [0.92, 0.272, 0.053])
    if (dry) for (const q of [-1, 1]) t.box(iron, [79.34, 3.183 + q * 0.353, z + 7.681],
      [4.012, 0.113, 1.181])
  }
  const car = 58
  t.box(millScale, [car, 20.608, 53], [18.61, 0.286, 7.51], fine ? 0.075 : 0)
  t.box(iron, [car, 20.989, 53], [8.457, 0.683, 3.492], fine ? 0.142 : 0)
  for (const s of both) {
    t.box(p.frame, [car + s * 3.78, 21.342, 53], [0.714, 0.462, 3.117])
    if (fine) t.box(b.brick, [car + s * 3.78, 21.383, 54.573], [0.611, 0.338, 0.137])
  }
}
