import { metal } from '../../port/metalwork'
import { type V } from '../../vessel/geometry'
import type { Cab } from './cabin'
import { type Car, sides, alloy, steel, fibre, seal, iron, pane } from './schedule'

const screen = metal.optic(0x94c4c1)
const datum = metal.optic(0xffbb70)

// Fit against the actual sloping rear and forward panes rather than a
// fixed recess. The rack and its wiring must stay behind the front seal.
export function footwell(b: Car, c: Cab) {
  const { t, id } = b
  const { offset: x, base: y, rail: r, posts } = c
  const [a, rearTop] = posts[0]
  const [d, frontTop] = posts.at(-1)!
  const rise = c.top - 0.103 - y
  const front = (d - frontTop) / rise
  const rear = (rearTop - a) / rise
  const aft = a + 0.058 + 0.118 * rear
  const fore = d - 0.058 - 0.118 * front
  t.box(fibre, [x, y + 0.062, (fore + aft) * 0.5], [r * 1.82, 0.11, fore - aft], 0.037)

  // The double-ended shuttle has facing benches, a wide wheelchair
  // position, suspended hand grips, and two illuminated route repeaters.
  if (id === 3) {
    for (const q of sides) {
      const v = x + q * 0.432
      const h = c.top - 0.209
      t.pipe(steel, [v, h, -1.53], [v, h, 1.53], 0.022, 12)
      for (const z of [-1.46, -0.427, 0.427, 1.46]) {
        t.pipe(iron, [v, h - 0.016, z], [v, h + 0.117, z], 0.028, 10)
        for (const s of sides)
          t.beam(fibre, [v, h, z + 0.012 * s], [v, h - 0.185, z + 0.063 * s], 0.02, 0.027)
        t.pipe(b.accent, [v, h - 0.173, z - 0.071], [v, h - 0.173, z + 0.071], 0.019, 10)
      }
      t.box(iron, [x, h + 0.037, q * 2.151], [1.322, 0.201, 0.092], 0.019)
      t.box(pane, [x, h + 0.035, q * 2.106], [1.282, 0.161, 0.019], 0.007)
      t.box(steel, [x, h + 0.03, q * 2.096], [1.065, 0.013, 0.009])
      for (let j = 0; j < 7; j++) {
        const u = x - 0.51 + j * 0.17
        t.pipe(j === 2 ? datum : screen, [u, h + 0.03, q * 2.104], [u, h + 0.03, q * 2.087], 0.022, 12)
      }
      t.box(iron, [x + q * 0.173, h + 0.082, 0], [0.097, 0.063, 3.964], 0.018)
      t.box(screen, [x + q * 0.173, h + 0.05, 0], [0.063, 0.016, 3.837])
    }
    return
  }

  const z = d - 0.224 - 0.213 * front
  const driver = x - (id === 0 ? 0.337 : r * 0.19)
  const face = z - 0.193
  t.box(iron, [x, y + 0.124, z], [r * 1.77, 0.174, 0.315], 0.055)
  t.box(steel, [driver, y + 0.195, z - 0.143], [0.391, 0.166, 0.087], 0.024)
  t.box(pane, [driver, y + 0.201, face], [0.342, 0.128, 0.018], 0.006)
  for (let j = 0; j < 8; j++) {
    const h = [18, 21, 25, 29, 28, 32, 27, 23][j] * 0.001
    t.box(j > 5 ? datum : screen,
      [driver - 0.121 + 0.032 * j, y + 0.193 + h / 2, face - 0.009], [0.019, h, 0.008])
  }
  // Short column with an open top for an unobstructed instrument sight line.
  const hub: V = [driver, y + 0.227, z - 0.371]
  t.pipe(steel, [driver, y + 0.12, z - 0.101], hub, 0.036, 12)
  t.box(seal, hub, [0.123, 0.079, 0.067], 0.017)
  for (const q of sides) {
    const grip: V = [driver + q * 0.137, y + 0.219, z - 0.384]
    t.beam(alloy, hub, grip, 0.027, 0.032)
    t.beam(fibre,
      [grip[0], grip[1] - 0.068, grip[2] - 0.023],
      [grip[0], grip[1] + 0.082, grip[2] + 0.019], 0.035, 0.043, 0.01)
    const u = x + q * r * 0.651
    t.box(seal, [u, y + 0.212, z + 0.039], [r * 0.28, 0.014, 0.083])
    for (const k of [-1, 0, 1])
      t.box(steel, [u, y + 0.22, z + 0.039 + 0.022 * k], [r * 0.234, 0.009, 0.008])
  }
}
