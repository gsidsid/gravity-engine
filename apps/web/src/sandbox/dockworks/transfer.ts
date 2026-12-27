import { type Works } from '../port/kit'
import { legend, label } from '../port/legends'
import { metal, milled, captive, formedTube, press } from '../port/metalwork'
import { type Coating, type Shell, type V, X, Y, Z } from '../vessel/geometry'
import {
  rail,
  lamp,
  casing,
  both,
  black,
  iron,
  steel,
  trim,
  rubber,
  brass,
  tread,
  type Stock,
} from './stock'

export const risePerStep = 0.176
const steps = 14
const run = 0.305
const first = -19.81
const gap = 1.66
export const landing = steps * 2 * risePerStep
const last = first - 2 * steps * run - gap

// Two short flights, each one attached to a landing at both ends. Keep
// both handrails one metre above the nosing, including across the rest.
export function stair(w: Works, p: Stock, fine: boolean) {
  const g = w.g
  const z = 2.275,
    depth = 1.99
  const z0 = z - depth * 0.5,
    z1 = z + depth * 0.5
  const finish = p.frost ? steel : p.shell
  const flight = steps * run,
    climb = steps * risePerStep
  for (let k = 0; k < 2; k++) {
    const x = first - k * (flight + gap),
      y = k * climb
    for (const side of [z0, z1]) {
      if (fine) g.beam(black, [x, y - 0.08, side], [x - flight, y + climb - 0.08, side], 0.309, 0.177)
      g.beam(finish, [x, y + 0.017, side], [x - flight, y + climb + 0.017, side], 0.165, 0.187)
      rail(g, [x, y + 0.05, side], [x - flight, y + climb + 0.05, side], fine, p.safety)
    }
    if (fine)
      for (let i = 0; i < steps; i++) {
        const a = x - run * (i + 0.5),
          b = y + risePerStep * (i + 1)
        w.heatedFloor(() => {
          g.box(tread, [a, b - 0.037, z], [run + 0.014, 0.074, depth], 0.012)
          g.box(
            i % steps === 0 || i === steps - 1 ? p.safety : steel,
            [a + run * 0.49, b - 0.03, z],
            [0.03, 0.059, depth - 0.14],
          )
          for (let q = 0; q < 3; q++)
            g.box(iron, [a + run * 0.18 - 0.029 * q, b + 0.002, z], [0.013, 0.005, depth - 0.161])
        })
        if (i % 4 === 0) {
          g.box(metal.optic(p.wash), [a, b + 0.045, z1 + 0.096], [0.114, 0.035, 0.022])
          g.box(black, [a, b + 0.057, z1 + 0.097], [0.12, 0.022, 0.024])
        }
      }
    else w.heatedFloor(() => g.beam(tread, [x, y, z], [x - flight, y + climb, z], 0.21, depth))
  }
  const mid = first - flight - gap * 0.5
  g.box(iron, [mid, climb - 0.173, z], [gap, 0.339, depth + 0.17])
  w.heatedFloor(() => g.box(tread, [mid, climb - 0.027, z], [gap, 0.054, depth]))
  for (const side of [z0, z1])
    rail(
      g,
      [mid - gap * 0.5, climb + 0.05, side],
      [mid + gap * 0.5, climb + 0.05, side],
      fine,
      p.safety,
    )
  for (const x of [mid - 0.54, mid + 0.54]) {
    g.beam(steel, [x, 0.283, 0.334], [x, climb - 0.323, z1 - 0.153], 0.214, 0.269)
    g.box(black, [x, climb - 0.345, z1 / 2], [0.289, 0.248, z1])
  }
  const left = -44.11
  const span = last - left
  g.box(black, [(last + left) * 0.5, landing - 0.244, 1.797], [span, 0.487, 3.691])
  w.heatedFloor(() =>
    g.box(tread, [(last + left) * 0.5, landing - 0.048, 1.779], [span, 0.096, 3.641]),
  )
  g.box(steel, [(last + left) * 0.5, landing - 0.125, 3.65], [span, 0.16, 0.048])
  rail(g, [left + 0.12, landing, 3.44], [last - 0.11, landing, 3.44], fine, p.safety)
  rail(g, [left + 0.12, landing, 0.47], [left + 0.12, landing, 3.44], fine, p.safety)
  rail(g, [last - 0.11, landing, 0.47], [last - 0.11, landing, z0], fine, p.safety)
  for (const x of [left + 0.96, -38.66, last - 1.32]) {
    g.box(iron, [x, landing - 1.588, 0.371], [0.56, 2.91, 0.77])
    g.beam(iron, [x, landing - 2.769, 0.41], [x, landing - 0.53, 3.043], 0.297, 0.318)
    g.box(iron, [x, landing - 0.537, 1.781], [0.42, 0.214, 3.43])
    if (fine) {
      g.beam(trim, [x, landing - 2.601, 0.71], [x, landing - 0.57, 3.118], 0.156, 0.35)
      for (const y of [1.317, 2.41])
        for (const s of both) captive(g, [x + s * 0.187, landing - y, 0.757], 0.061, false)
    }
  }
  lamp(w, [-34.044, landing - 0.733, 2.442], 3.689, p.wash, 2.323, fine)
  const center = (left + last) * 0.5
  casing(g, p.coat, [center, landing + 4.15, 1.522], span + 0.12, 0.664, 3.71, 0.234, fine)
  lamp(w, [center, landing + 3.733, 2.21], 4.62, p.wash, 2.129, fine)
  casing(g, black, [center + 3.588, landing + 3.851, 3.31], 4.36, 1.284, 0.396, 0.108, fine)
  legend(g, label.stairs, [center + 3.588, landing + 3.851, 3.513], 4.12, 1.03, 0.233)
}

function leaf(g: Shell, p: Stock, s: number, fine: boolean) {
  // Tongue and groove closure. A second skin carries the guide shoes
  // and sight panels. The vertical landing seal is squeezed between leaves.
  const coat = p.frost ? p.neutral : p.walls
  const x = 4.813 * s
  casing(g, coat, [x, 4.23, 0.321], 9.626, 8.433, 0.54, 0.302, fine)
  g.box(rubber, [s * 0.136, 4.21, 0.616], [0.261, 8.25, 0.18])
  g.box(steel, [s * 0.32, 4.211, 0.666], [0.108, 8.23, 0.164])
  if (!fine) {
    g.box(p.shell, [x, 6.946, 0.625], [8.896, 1.28, 0.116])
    g.box(iron, [x, 0.642, 0.615], [9.21, 1.031, 0.162])
    for (let j = -1; j <= 1; j++)
      g.box(metal.glass(), [x + j * 2.782, 6.948, 0.694], [2.432, 0.678, 0.054])
    for (const y of [2.192, 5.361]) g.box(steel, [x, y, 0.633], [8.9, 0.17, 0.092])
  } else {
    for (const y of [1.09, 6.946]) {
      const h = y < 2 ? 0.421 : 1.28
      g.box(p.shell, [x, y, 0.625], [8.896, h, 0.116])
      g.box(steel, [x, y - h / 2, 0.673], [8.93, 0.078, 0.083])
    }
    // Three real glazing gaskets set into a continuous belt of darker metal.
    for (let j = -1; j <= 1; j++) {
      const c: V = [x + j * 2.782, 6.948, 0.681]
      if (fine)
        press(
          g,
          iron,
          c,
          [
            [-0.136, 2.534, 0.821, 0.217],
            [0.143, 2.534, 0.821, 0.217],
            [0.166, 2.478, 0.78, 0.2, steel],
            [0.166, 2.341, 0.659, 0.153, trim],
            [0.13, 2.297, 0.596, 0.133, rubber],
            [0.045, 2.297, 0.596, 0.133, rubber],
          ],
          fine ? 4 : 1,
        )
      else g.box(steel, [c[0], c[1], 0.713], [2.471, 0.747, 0.049])
      g.box(metal.glass(), [c[0], c[1], 0.718], [2.36, 0.64, 0.054])
    }
    // Recessed lower carriage. Load restraint hooks are keyed to welded
    // sockets at both ends of the slide, not distributed over the door face.
    g.box(iron, [x, 0.352, 0.596], [9.213, 0.532, 0.197])
    for (const y of [2.192, 5.361]) {
      g.box(steel, [x, y, 0.633], [8.9, 0.17, 0.092])
      g.box(black, [x, y - 0.108, 0.638], [8.924, 0.06, 0.056])
      for (const a of [s * 0.747, x + s * 3.909]) {
        g.box(iron, [a, y, 0.731], [0.426, 0.553, 0.289], 0.047)
        if (fine) for (const d of both) captive(g, [a, y + d * 0.15, 0.88], 0.095, false)
      }
    }
  }
  // Stiffeners trend toward three central locks. The amber operating
  // direction is printed directly on the protected centre of each leaf.
  for (const j of [-1, 1]) {
    const u = x + s * j * 3.11
    g.box(iron, [u, 3.802, 0.639], [0.496, 3.083, 0.163])
    if (fine) g.box(steel, [u, 3.789, 0.711], [0.238, 2.991, 0.097])
    if (fine)
      for (const v of [2.617, 4.933]) {
        g.box(p.shell, [u, v, 0.728], [0.649, 0.427, 0.168])
        if (fine) for (const a of both) captive(g, [u + a * 0.186, v, 0.819], 0.076, false)
      }
  }
  casing(g, p.shell, [x, 3.849, 0.638], 5.503, 2.737, 0.224, 0.273, fine)
  if (fine) for (const v of [2.77, 4.892]) g.box(iron, [x, v, 0.741], [4.916, 0.105, 0.098])
  for (let k = -1; k <= 1; k++) {
    const a = x + s * k * 1.269
    for (const t of both)
      g.face(
        [
          [a - 0.608 * s, 3.831 + t * 0.673, 0.754],
          [a - 0.056 * s, 3.831 + t * 0.673, 0.754],
          [a + 0.607 * s, 3.831, 0.754],
          [a + 0.058 * s, 3.831, 0.754],
        ],
        k === 1 ? p.accent : p.neutral,
        Z,
      )
  }
  for (const v of [1.961, 5.579, 7.412]) {
    g.box(black, [s * 0.795, v, 0.816], [1.192, 0.712, 0.269])
    if (fine) g.box(p.shell, [s * 0.788, v, 0.984], [1.091, 0.574, 0.205])
    if (fine) g.pipe(steel, [s * 0.148, v, 0.948], [s * 1.008, v, 0.948], 0.094, 8)
    g.box(p.safety, [s * 0.371, v, fine ? 1.093 : 0.956], [0.213, 0.495, 0.029])
    if (fine) for (const t of both) captive(g, [s * 1.093, v + t * 0.143, 1.09], 0.072, false)
  }
  if (fine) {
    for (const h of [2.891, 3.382, 3.862, 4.344, 4.791]) {
      g.box(steel, [x + s * 4.031, h, 0.663], [0.479, 0.121, 0.183])
      g.box(iron, [x + s * 4.043, h, 0.75], [0.284, 0.062, 0.048])
    }
    for (const v of [0.893, 7.711]) {
      for (let i = 0; i < 8; i++) captive(g, [s * (1.42 + i * 0.979), v, 0.597], 0.051, false)
    }
  }
  if (!fine) return
  for (const v of [1.237, 7.83])
    for (const dx of [-3.421, 3.421]) captive(g, [x + dx, v, v > 2 ? 0.595 : 0.693], 0.074, false)
  const z = 0.679
  // Painted datum falls exactly on the crash belt and splits at the seal.
  for (let i = 0; i < 8; i++) {
    const u = s * (0.917 + i * 0.377)
    g.face(
      [
        [u, 1.269, z + 0.012],
        [u + s * 0.224, 1.269, z + 0.012],
        [u - 0.136 * s, 0.938, z + 0.012],
        [u - 0.364 * s, 0.938, z + 0.012],
      ],
      p.safety,
      Z,
    )
  }
}

export function lockFace(w: Works, p: Stock, fine: boolean) {
  const g = w.g
  // Pressure jamb and return, 18 m wide. The tall helmeted upper frame
  // ties into the dispatch balcony. Deep shoulders house the leaf motors.
  g.box(black, [0, 4.811, 0.213], [22.86, 9.591, 0.499])
  for (const s of both) {
    leaf(g, p, s, fine)
    const x = s * 10.428
    g.loft(
      p.coat,
      [
        [0, 1.219, 1.43, 0.29],
        [1.668, 1.219, 1.411, 0.29],
        [2.74, 1.011, 0.994, 0.284, 0, 0.417],
        [7.426, 1.011, 0.994, 0.284, 0, 0.417],
        [9.915, 1.526, 1.411, 0.376, -s * 0.515],
      ],
      [x, 0, 1.371],
      [Y, X, [0, 0, -1]],
    )
    g.box(iron, [s * 9.335, 4.36, 1.215], [0.26, 8.693, 1.11])
    g.box(p.accent, [x, 5.087, 1.988], [0.498, 4.854, 0.079])
    g.box(black, [x, 3.153, 2.027], [0.689, 1.362, 0.214], 0.041)
    // Paired red stop bars stay lit while the vehicle shutters are closed.
    for (const a of [-0.13, 0.13])
      g.box(metal.optic(0xf36b39), [x + a, 3.152, 2.147], [0.104, 0.974, 0.036])
    g.box(black, [x, 0.816, 2.718], [2.082, 1.57, 0.417], fine ? 0.095 : 0)
    for (const h of [0.286, 1.39]) g.box(p.safety, [x, h, 2.935], [1.935, 0.167, 0.033])
    w.lamp([x, 3.138, 2.226], 0xff6338, 1.073, 2)
    if (fine) {
      for (const sign of both)
        for (let k = 0; k < 3; k++)
          captive(g, [x + sign * 0.846, 0.504 + k * 0.304, 2.93], 0.095, false)
      formedTube(
        g,
        trim,
        [
          [x, 2.431, 1.26],
          [x, 2.431, 2.18],
          [x, 2.686, 2.18],
          [x, 2.686, 1.14],
        ],
        0.051,
        0.111,
      )
      for (const a of [-0.89, -0.713, 0.713, 0.89])
        g.box(iron, [x + a, 5.558, 1.84], [0.051, 5.561, 0.189])
    }
  }
  g.box(iron, [0, 8.943, 1.212], [19.44, 1.224, 2.224], 0.13)
  g.box(steel, [0, 8.602, 2.346], [18.441, 0.143, 0.109])
  casing(g, p.shell, [0, 9.483, 2.586], 21.61, 1.437, 1.383, 0.446, fine)
  for (const s of both) lamp(w, [s * 5.486, 8.743, 2.951], 6.448, p.wash, 3.99, fine)
  casing(g, black, [0, 9.485, 3.231], 5.114, 1.448, 0.312, 0.136, fine)
  legend(g, label.cargo, [0, 9.49, 3.391], 4.88, 1.22, 0.393)
}

// Bolted operation pedestal under its own small canopy. Shared by the two
// crew thresholds at each end of the receiving gallery.
export function access(w: Works, p: Stock, fine: boolean) {
  const g = w.g
  if (!fine) {
    g.box(iron, [0, 1.579, 0.29], [2.962, 3.158, 0.577])
    g.box(p.neutral, [0, 1.553, 0.584], [2.389, 2.62, 0.124])
    g.box(rubber, [0, 1.551, 0.651], [0.103, 2.61, 0.064])
    for (const s of both) g.box(metal.glass(), [s * 0.568, 1.951, 0.651], [0.742, 0.507, 0.085])
    legend(g, label.pressure, [0, 2.459, 0.664], 0.812, 0.208, 0.281)
    lamp(w, [0, 3.092, 0.811], 1.433, 0xffdcaf, 1.493, false)
    return
  }
  const y = 1.57
  const plate: Coating = p.shell
  w.smallEquipment = true
  if (fine) w.relief = { width: 3.38, height: 3.33, top: 1.12, bottom: -0.06 }
  casing(g, iron, [0, y, 0.187], 2.962, 3.14, 0.402, 0.103, fine)
  press(
    g,
    plate,
    [0, y, 0.377],
    [
      [-0.185, 2.862, 3.081, 0.129],
      [0.187, 2.862, 3.081, 0.129],
      [0.236, 2.757, 2.978, 0.103, steel],
      [0.237, 2.514, 2.771, 0.091, plate],
      [0.211, 2.452, 2.712, 0.073, black],
      [0.153, 2.452, 2.712, 0.073, black],
    ],
    fine ? 6 : 2,
  )
  for (const s of both) {
    const x = 0.581 * s
    casing(g, p.neutral, [x, 1.575, 0.453], 1.147, 2.589, 0.249, 0.084, fine)
    g.box(rubber, [0.044 * s, 1.605, 0.61], [0.053, 2.51, 0.099])
    g.box(iron, [x, 0.473, 0.593], [0.975, 0.293, 0.036])
    for (const a of [0.186, 2.804]) g.box(brass, [x, a, 0.63], [1.036, 0.053, 0.025])
    const glass: V = [x, 1.95, 0.575]
    press(
      g,
      steel,
      glass,
      [
        [-0.02, 0.718, 0.49, 0.129],
        [0.046, 0.718, 0.49, 0.129],
        [0.07, 0.682, 0.458, 0.097],
        [0.07, 0.626, 0.405, 0.082, rubber],
        [0.025, 0.626, 0.405, 0.082, rubber],
      ],
      fine ? 6 : 2,
    )
    g.box(metal.glass(), [x, 1.95, 0.596], [0.677, 0.428, 0.026])
    if (fine) {
      for (const v of [0.41, 0.534, 2.633])
        for (const t of both) captive(g, [x + t * 0.403, v, v > 1 ? 0.581 : 0.613], 0.032)
      formedTube(
        g,
        trim,
        [
          [s * 0.402, 0.959, 0.572],
          [s * 0.402, 0.959, 0.699],
          [s * 0.402, 1.569, 0.699],
          [s * 0.402, 1.569, 0.572],
        ],
        0.017,
        0.054,
      )
      for (const v of [1.003, 1.52]) {
        milled(g, steel, [s * 0.402, v, 0.617], 0.132, 0.088, 0.08, 0.031, 0.012, 3)
        for (const t of both) captive(g, [s * 0.402 + t * 0.041, v, 0.659], 0.018, false)
      }
    }
  }
  milled(g, black, [0, 2.448, 0.638], 0.843, 0.256, 0.079, 0.046, 0.012)
  legend(g, label.pressure, [0, 2.448, 0.681], 0.773, 0.193, 0.359)
  milled(g, steel, [1.266, 1.366, 0.687], 0.239, 0.519, 0.211, 0.043, 0.014)
  milled(g, black, [1.266, 1.38, 0.792], 0.193, 0.442, 0.028, 0.034, 0.01)
  if (fine) {
    for (let i = 0; i < 3; i++) {
      const c: V = [1.266, 1.502 - i * 0.122, 0.801]
      g.turn(
        iron,
        c,
        [
          [0, 0.042],
          [0.013, 0.042],
          [0.024, 0.033],
          [0.024, 0],
        ],
        18,
        [Z, X, Y],
      )
      g.turn(
        metal.optic(i === 0 ? 0x77d5b3 : 0x9e4e2f),
        c,
        [
          [0.024, 0.026],
          [0.025, 0.026],
          [0.025, 0],
        ],
        18,
        [Z, X, Y],
      )
    }
    for (const s of both)
      for (const t of both) captive(g, [1.266 + s * 0.091, 1.366 + t * 0.223, 0.794], 0.016, false)
  }
  lamp(w, [0, 3.092, 0.811], 1.433, 0xffdcaf, 1.493, fine)
}
