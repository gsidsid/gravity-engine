import { metal } from '../../port/metalwork'
import { X, Y, Z } from '../../vessel/geometry'
import type { Cab } from './cabin'
import { type Car, sides, steel, alloy, pane, seal, iron } from './schedule'

// The forward header belongs to the roof, never to the glass. All kits fit
// beneath the existing height restriction, including the offset tow cab.
export function header(b: Car, c: Cab) {
  const { t, fine } = b
  const { offset: x, rail: r, top } = c
  const z = c.posts.at(-1)![1]
  const y = top - 0.056

  if (b.theme === 'badlands') {
    // Replaceable sun shield with a stiff rolled lip, dark undersurface
    // and split service louvers for the dust separator.
    t.loft(
      b.accent,
      [
        [-0.126, r - 0.021, 0.046, 0.027],
        [0.037, r + 0.033, 0.043, 0.026],
        [0.243, r - 0.088, 0.021, 0.012, 0, -0.018],
      ],
      [x, y, z],
      [Z, X, Y],
    )
    t.box(iron, [x, y - 0.039, z + 0.171], [1.55 * r, 0.029, 0.174])
    if (!fine) return
    for (const s of sides) {
      const u = x + s * r * 0.434
      t.box(seal, [u, y + 0.027, z + 0.11], [0.658 * r, 0.018, 0.114], 0.005)
      for (const k of [-1, 0, 1])
        t.box(steel, [u, y + 0.035, z + 0.111 + k * 0.03], [r * 0.6, 0.011, 0.016])
      t.beam(alloy, [x + s * 0.854 * r, y + 0.028, z - 0.147],
        [x + s * 0.79 * r, y - 0.002, z + 0.246], 0.024, 0.029, 0.006)
    }
  } else if (b.theme === 'ice') {
    // Twin heated glass wash rails. The central black boot leaves the
    // service union accessible between independently removable halves.
    t.box(iron, [x, y - 0.027, z + 0.046], [r * 1.82, 0.109, 0.189], fine ? 0.023 : 0)
    for (const s of sides) {
      const u = x + s * r * 0.477
      t.box(b.livery, [u, y - 0.023, z + 0.108], [r * 0.764, 0.088, 0.112], fine ? 0.014 : 0)
      t.box(metal.amber(0xe0a252), [u, y - 0.011, z + 0.163], [r * 0.58, 0.027, 0.026])
      if (!fine) continue
      t.pipe(steel, [u - r * 0.341, y - 0.078, z + 0.123],
        [u + r * 0.341, y - 0.078, z + 0.123], 0.019, 12)
      for (const k of sides) {
        const nozzle = u + k * 0.218 * r
        t.pipe(alloy, [nozzle, y - 0.074, z + 0.125], [nozzle, y - 0.115, z + 0.098], 0.013, 10)
      }
    }
  } else {
    // In the mountains the outboard gutters end in two recessed terrain
    // cameras. Their lenses sit behind a steel return on the leading edge.
    for (const s of sides) {
      const u = x + s * (r - 0.061)
      t.box(b.accent, [u, y - 0.024, z - 0.164], [0.123, 0.12, 0.558], fine ? 0.027 : 0)
      t.box(pane, [u, y - 0.029, z + 0.111], [0.094, 0.079, 0.027], fine ? 0.011 : 0)
      if (!fine) continue
      t.box(iron, [u, y + 0.024, z + 0.051], [0.139, 0.029, 0.202], 0.008)
      t.turn(steel, [u, y - 0.029, z + 0.121],
        [[0, 0.034], [0.014, 0.034], [0.018, 0.03], [0.018, 0.024], [0.003, 0.024]],
        16, [Z, X, Y])
      t.pipe(seal, [u, y - 0.029, z + 0.121], [u, y - 0.029, z + 0.132], 0.0245, 16)
      t.pipe(pane, [u, y - 0.029, z + 0.131], [u, y - 0.029, z + 0.134], 0.018, 16)
      t.box(steel, [u + s * 0.058, y - 0.031, z - 0.19], [0.023, 0.029, 0.407], 0.006)
    }
  }
}
