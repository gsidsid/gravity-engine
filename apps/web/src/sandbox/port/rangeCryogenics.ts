import { type V, add, tau, along } from '../vessel/geometry'
import { type Works, up, tile, carbon, steel, cream, oxide, blue, safety, coat, aluminium } from './kit'
import { arc, armour, dawn, running, zinc, facade, slab, handrail, conduit } from './fabrication'

// The supported manifolds line up across different pieces of plant. All
// connections stay within the maintenance passage around a 20 m tank bay.
export function valveRack(g: Works, near: boolean, p: V, span: number) {
  const q = (x: number, y: number, z: number) => add(p, [x, y, z])
  g.box(steel, q(0, 0.164, 0), [1.981, 0.332, span])
  for (const s of [-1, 1]) {
    const z = s * (span * 0.5 - 0.191)
    g.box(blue, q(0, 1.33, z), [1.57, 2.317, 0.347])
    g.box(zinc, q(0, 2.43, z), [1.91, 0.471, 0.537])
    g.pipe(
      s === 1 ? aluminium : oxide,
      q(0.14, 1.334 + 0.529 * s, z),
      q(0.14, 1.334 + 0.529 * s, -z),
      0.213,
      near ? 13 : 6,
    )
  }
  g.box(armour, q(0, 2.68, 0), [1.913, 0.284, span])
  g.face(tile.orange, p[0] - 0.967, p[1] + 2.684, p[2], span * 0.627, 0.098, -1)
  if (!near) return
  for (let j = -2; j <= 2; j++) {
    const z = j * span * 0.172
    const h = j % 2 === 0 ? 0.813 : 1.849
    g.pipe(blue, q(0.123, h, z), q(-1.112, h, z), 0.154, 12)
    g.g.band(coat(j === 0 ? oxide : safety), q(-1.111, h, z), -0.09, 0.019, 0.291, 0.233, 0.01, 16)
    for (let k = 0; k < 3; k++) {
      const a = (tau * k) / 3
      g.beam(steel, q(-1.139, h, z), q(-1.139, h + 0.272 * Math.cos(a), z + 0.272 * Math.sin(a)), 0.039)
    }
    for (const s of [-1, 1])
      g.pipe(armour, q(0.14, h, z + 0.214 * s), q(0.14, h, z + 0.309 * s), 0.299, 12)
    const c = q(-0.612, h + 0.357, z)
    g.pipe(zinc, q(-0.612, h, z), c, 0.038, 8)
    g.g.band(coat(cream), c, -0.06, 0.017, 0.119, 0, 0.021, 15)
    g.g.band(coat(carbon), c, -0.074, 0.031, 0.139, 0.113, 0.008, 17)
    g.beam(carbon, add(c, [-0.061, 0, 0]), add(c, [-0.061, 0.084, 0.023 * j]), 0.012)
  }
}

export function receiver(g: Works, near: boolean) {
  const o: V = [0, 0, 0],
    n = near ? 40 : 19
  g.g.turn(
    coat(0x97998f),
    o,
    [
      [2, 0.17],
      [2.71, 4.16],
      [4.548, 5.279],
      [7.4, 5.77],
      [12.815, 5.77],
      [14.76, 5.164],
      [16.29, 3.21],
      [17.141, 0],
    ],
    n,
    up,
  )
  g.g.turn(
    coat(blue),
    o,
    [
      [8.118, 5.811],
      [10.913, 5.811],
    ],
    n,
    up,
  )
  for (const h of [7.5, 11.44, 12.361])
    g.g.band(coat(zinc), o, h, h + 0.184, 5.963, 5.647, 0.037, n, up)
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      g.box(armour, [s * 3.27, 1.632, t * 3.114], [2.265, 3.411, 2.476], 0.173)
      g.beam(steel, [s * 4.311, 2.93, t * 3.716], [s * 3.419, 6.228, t * 3.061], 0.983)
    }
    g.pipe(blue, [s * 3.317, 16.34, 0], [s * 3.317, 18.59, 0], 0.532, 10)
    g.lamp([s * 3.376, 18.772, 0], running, 2.7)
  }
  g.box(steel, [0, 18.012, 0], [11.721, 0.641, 3.916])
  g.roof(tile.grating, 0, 18.351, 0, 11.617, 3.793)
  for (const s of [-1, 1]) handrail(g, [-5.712, 18.303, 1.791 * s], [5.712, 18.303, 1.791 * s], 6)
  conduit(
    g,
    [
      [0, 17, 0],
      [0, 20, 0],
      [6.971, 20, 0],
      [6.971, 2, 0],
      [13.862, 2, 0],
    ],
    0.388,
    oxide,
  )
  g.face(tile.equipment, -5.86, 9.59, 0, 3.291, 2.544, -1)
  valveRack(g, near, [-6.892, 0, 0], 6.417)
  g.lamp([-6.1, 3.32, -1.164], arc, 2.61)
  if (!near) return
  for (const s of [-1, 1]) {
    const z = 2.779 * s
    g.pipe(armour, [-5.721, 0.14, z], [-5.721, 14.181, z], 0.121, 10)
    g.pipe(cream, [-5.721, 14.181, z], [-4.173, 14.181, z], 0.137, 10)
    for (const h of [3.4, 5.8, 8.2, 10.6, 13]) g.beam(steel, [-5.714, h, z], [-3.671, h, z], 0.171)
  }
}

/** Four helium cylinders, their service cage and side-mounted condenser. */
export function bank(g: Works, near: boolean) {
  slab(g, steel, [0, 0.332, 0], [14.191, 0.713, 13.177], 0.591)
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      const a: V = [s * 2.513, 0, t * 2.693]
      g.g.turn(
        coat(t === 1 ? steel : 0xb6ad98),
        a,
        [
          [0.661, 0],
          [0.661, 1.641],
          [2.12, 2.286],
          [18.74, 2.269],
          [19.913, 1.93],
          [20.621, 1.147],
          [20.777, 0.474],
        ],
        near ? 32 : 13,
        up,
      )
      g.g.turn(
        coat(t === 1 ? cream : oxide),
        a,
        [
          [14.812, 2.29],
          [16.517, 2.29],
        ],
        near ? 32 : 13,
        up,
      )
      for (const y of [3.842, 10.967, 18.127])
        g.g.band(coat(zinc), a, y, y + 0.271, 2.362, 2.211, 0, near ? 24 : 13, up)
      g.pipe(steel, add(a, [0, 20.55, 0]), add(a, [0, 22.67, 0]), 0.317, 10)
      g.box(armour, [s * 5.473, 10.714, t * 5.334], [0.616, 20.357, 0.679])
    }
    g.pipe(blue, [2.513 * s, 22.37, 2.71], [2.513 * s, 22.37, -2.71], 0.407, 9)
    for (const y of [1.16, 9.413, 20.429]) {
      g.beam(steel, [s * 5.431, y, -5.59], [s * 5.431, y, 5.59], 0.711, 0.631)
      g.beam(zinc, [-5.693, y, 5.413 * s], [5.693, y, 5.413 * s], 0.741, 0.693)
    }
    g.beam(armour, [-5.413, 1.288, s * 5.311], [5.412, 9.623, s * 5.311], 0.471, 0.331)
    g.beam(armour, [5.413, 9.223, s * 5.311], [-5.412, 20.612, s * 5.311], 0.471, 0.331)
    facade(g, tile.ice, [0, 20.442, s * 5.89], 7.311, 0.192, 'z', s)
  }
  g.box(blue, [-5.491, 15.011, 0], [1.313, 10.7, 10.318])
  g.face(tile.vent, -6.18, 15, 0, 9.471, 9.862, -1)
  if (near) {
    for (let j = 0; j < 12; j++)
      g.box(zinc, [-6.334, 10.53 + j * 0.804, 0], [0.429, 0.252, 9.741], 0.069)
    g.face(tile.checker, -6.538, 9.453, 0, 9.642, 0.343, -1)
  }
  valveRack(g, near, [-6.617, 0.739, 0], 7.134)
  conduit(
    g,
    [
      [-2.513, 22.371, 0],
      [6.9, 22.371, 0],
      [6.9, 2, 0],
      [13.862, 2, 0],
    ],
    0.422,
    aluminium,
  )
  g.lamp([-5.89, 20.667, -5.574], dawn, 3.216)
  g.lamp([-6.48, 9.183, 4.412], arc, 3.431)
}

// Uncapped rail feet descend to the segmented service balcony. The cage
// rings only encircle the exposed half of the inspection ladder.
export function ladder(g: Works) {
  const center: V = [-5.794, 0, -2.676]
  for (const s of [-1, 1]) {
    g.pipe(steel, add(center, [0, 0, s * 0.411]), add(center, [0, 25, s * 0.411]), 0.072, 9)
    for (let i = 0; i < 7; i++)
      g.beam(
        armour,
        add(center, [0, 2.2 + 3.412 * i, s * 0.411]),
        add(center, [2, 2.2 + 3.412 * i, s * 0.411]),
        0.12,
      )
  }
  for (let i = 0; i < 75; i++) {
    const a = add(center, [0, 0.291 + 0.316 * i, 0])
    g.beam(i % 5 ? safety : zinc, add(a, [0, 0, -0.434]), add(a, [0, 0, 0.434]), 0.07, 0.117)
    if (i > 8 && i % 5 === 2)
      g.g.turn(
        coat(zinc),
        a,
        [
          [0, 0.593],
          [0, 0.661],
          [0.081, 0.661],
          [0.081, 0.593],
        ],
        13,
        along([0, 0, 0], [0, 1, 0]),
        Math.PI,
        tau,
      )
  }
}
