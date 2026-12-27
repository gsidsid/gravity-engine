import { type V, Y } from '../../vessel/geometry'
import { label, legend } from '../../port/legends'
import { metal } from '../../port/metalwork'
import { type Car, sides, iron, alloy, steel, seal, pane } from './schedule'
import { cabin } from './cabin'

// A four-seat fastback. The two wedges on the deck fold back over the
// belt rail. A swept canopy places the hail light forward of the rear
// roof glass. The two wheel housings are part of the sill pressing.
export function taxi(b: Car) {
  const { t, belt: y, half: w, rig, fine } = b
  cabin(b, {
    base: y - 0.03,
    half: 0.845,
    rail: 0.688,
    offset: 0,
    top: 1.414,
    posts: [
      [-2.112, -1.15],
      [-0.67, -0.631],
      [0.062, 0.011],
      [1.454, 0.535],
    ],
  })
  rig.pod(
    b.ink[0],
    [
      [1.023, 0, y - 0.009, 0.712, 0.062],
      [1.371, 0, y + 0.003, 0.821, 0.085],
      [1.76, 0, y - 0.006, 0.836, 0.069],
      [2.145, 0, y - 0.013, 0.802, 0.055],
      [2.297, 0, y - 0.014, 0.743, 0.031],
      [2.351, 0, y - 0.023, 0.667, 0.019],
    ],
    0.67,
  )
  rig.pod(
    b.accent[0],
    [
      [-2.417, 0, y - 0.014, 0.584, 0.053],
      [-2.315, 0, y + 0.013, 0.782, 0.091],
      [-2.14, 0, y + 0.013, 0.842, 0.103],
      [-1.77, 0, y + 0.013, 0.791, 0.067],
    ],
    0.58,
  )
  // Illuminated hail flag, behind the rain splitter.
  rig.pod(
    iron[0],
    [
      [-0.443, 0, 1.441, 0.256, 0.033],
      [-0.312, 0, 1.441, 0.281, 0.069],
      [-0.163, 0, 1.441, 0.225, 0.036],
    ],
    0.39,
    2,
  )
  t.box(metal.optic(0xffd98a), [0, 1.466, -0.184], [0.396, 0.046, 0.094])
  for (const s of sides) {
    t.box(b.accent, [s * (w - 0.022), 0.315, -0.027], [0.034, 0.103, 1.73])
    rig.cheek(
      b.livery[0],
      s,
      s * (w - 0.003),
      [
        [-0.77, 0.627],
        [-0.33, 0.624],
        [-0.416, 0.458],
        [-0.852, 0.461],
      ],
      0.034,
      0.006,
    )
    legend(t, label.transit, [s * (w - 0.001), 0.548, -0.583], 0.346, 0.087, 0.29, [0, 0, -s], Y)
    if (!fine) continue
    // Side cameras with recessed blue-black lenses and nickel stalks.
    t.beam(steel, [s * 0.761, y + 0.157, 0.981], [s * 0.914, y + 0.184, 0.926], 0.043, 0.056, 0.011)
    rig.pod(
      b.ink[0],
      [
        [0.829, s * 0.906, y + 0.184, 0.021, 0.018],
        [0.876, s * 0.906, y + 0.184, 0.049, 0.046],
        [0.943, s * 0.906, y + 0.184, 0.054, 0.051],
        [1.035, s * 0.906, y + 0.184, 0.043, 0.033],
      ],
      0.82,
    )
    t.pipe(pane, [s * 0.906, y + 0.184, 0.812], [s * 0.906, y + 0.184, 0.841], 0.018, 10)
    for (const z of [-0.866, 0.068, 0.838])
      t.box(seal, [s * (w - 0.017), 0.547, z], [0.012, 0.423, 0.009])
    for (const z of [-0.57, 0.27]) {
      t.box(iron, [s * (w - 0.016), 0.692, z], [0.021, 0.043, 0.229], 0.008)
      t.box(alloy, [s * (w - 0.007), 0.698, z], [0.009, 0.014, 0.178])
    }
    for (let i = 0; i < 4; i++)
      t.beam(
        iron,
        [s * 0.493, y + 0.056 - 0.005 * i, 1.71 + 0.085 * i],
        [s * 0.694, y + 0.031 - 0.006 * i, 1.79 + 0.085 * i],
        0.018,
        0.031,
      )
    t.box(b.ink, [s * 0.924, 0.413, 2.218], [0.083, 0.137, 0.209], 0.027)
  }
  if (!fine) return
  t.box(pane, [0, 1.414, -0.726], [1.076, 0.021, 0.389], 0.008)
  t.box(iron, [0, 0.875, -2.127], [1.559, 0.073, 0.19], 0.025)
  t.box(b.livery, [0, 0.905, -2.163], [1.427, 0.041, 0.179], 0.012)
  t.box(iron, [0, 0.387, 2.405], [1.124, 0.18, 0.076], 0.024)
  for (const y of [0.333, 0.364, 0.395, 0.426]) t.box(steel, [0, y, 2.441], [1.018, 0.012, 0.014])
  const back: V = [-1, 0, 0]
  legend(t, label.transit, [0, 1.447, -0.448], 0.384, 0.087, 0.6, back, Y)
}

// Twin-ended electric shuttle. Wheel stations, crash beams and end masks
// are identical. One power pack and a pair of low-profile air intakes sit
// in the roof. Gap between the facing bench seats is the boarding zone.
export function shuttle(b: Car) {
  const { t, fine, half: w, belt: y } = b
  cabin(b, {
    base: y - 0.031,
    half: 1.019,
    rail: 0.936,
    offset: 0,
    top: 2.397,
    posts: [
      [-2.748, -2.394],
      [-1.544, -1.532],
      [-0.741, -0.741],
      [0, 0],
      [0.741, 0.741],
      [1.544, 1.532],
      [2.748, 2.394],
    ],
  })
  b.rig.pod(
    b.livery[0],
    [
      [-1.761, 0, 2.391, 0.47, 0.041],
      [-1.59, 0, 2.421, 0.617, 0.082],
      [-1.326, 0, 2.483, 0.739, 0.117],
      [1.326, 0, 2.483, 0.739, 0.117],
      [1.59, 0, 2.421, 0.617, 0.082],
      [1.761, 0, 2.391, 0.47, 0.041],
    ],
    0.41,
  )
  for (const s of sides) {
    t.box(b.accent, [s * (w - 0.024), 0.548, 0], [0.041, 0.642, 1.47])
    for (const q of sides) {
      t.box(steel, [s * 1.011, 1.227, 0.73 * q], [0.084, 1.899, 0.086])
      t.box(b.livery, [q * 0.846, 1.019, s * 2.694], [0.136, 0.196, 0.194])
    }
    t.box(iron, [0, 2.255, s * 2.434], [1.497, 0.173, 0.172])
    legend(t, label.transit, [0, 2.248, s * 2.527], 0.624, 0.153, 0.83, [s, 0, 0], Y)
    if (!fine) continue
    const x = s * (w - 0.011)
    t.box(steel, [x - s * 0.005, 0.231, 0], [0.021, 0.077, 1.68])
    t.box(seal, [x, 0.547, 0], [0.017, 0.643, 0.051])
    for (const q of sides) {
      const z = q * 0.359
      t.box(b.ink, [s * (w - 0.02), 0.579, z], [0.029, 0.463, 0.591], 0.008)
      t.pipe(iron, [s * 0.99, 1.083, 0.099 * q], [s * 0.99, 1.761, 0.099 * q], 0.028, 9)
      for (const y of [1.101, 1.734]) t.box(steel, [s * 0.984, y, q * 0.103], [0.11, 0.034, 0.062])
      t.pipe(iron, [s * (w - 0.047), 0.73, q * 0.622], [s * (w - 0.001), 0.73, q * 0.622], 0.061, 16)
      t.pipe(metal.amber(), [s * (w - 0.024), 0.73, q * 0.622], [s * w, 0.73, q * 0.622], 0.04, 16)
    }
    for (let j = 0; j < 8; j++) {
      t.box(iron, [s * 0.451, 2.592, -0.79 + j * 0.219], [0.341, 0.014, 0.102])
      t.box(steel, [s * 0.451, 2.598, -0.79 + j * 0.219], [0.266, 0.004, 0.044])
    }
    t.beam(b.accent, [s * 0.831, 2.379, -2.13], [s * 0.831, 2.379, 2.13], 0.084, 0.084, 0.021)
  }
}
