import type { Stand } from '../berths/operations'
import type { Yard, Motion } from '../port/fabrication'
import { tile, type Works } from '../port/kit'
import { captive, metal, milled, press } from '../port/metalwork'
import { legend, label } from '../port/legends'
import { Z, type Shell } from '../vessel/geometry'
import { layout } from './layout'

const sides = [-1, 1]
const rail = metal.satin(0x777f7f)
const gasket = metal.elastic(0x222324)
const mesh = metal.carbon(0x161c1f)

// The strainers withdraw vertically in two halves. Each has a dark mesh
// underneath canted stainless blades. A thick leading edge carries shoes
// and wheels, while the thinner tail leaves an open slot behind it.
function strainer(g: Shell, x: number) {
  const polished = metal.turned(0x969d9e)
  const anodized = metal.satin(0x59676a)
  for (const q of sides) {
    for (let i = 0; i < 20; i++) {
      const a = x - 0.72 + 0.0695 * i
      const b = a + 0.116,
        z = 0.0086 + q * 0.0009
      g.face(
        [
          [a - 0.004, 0.441 * q, z],
          [a + 0.004, 0.441 * q, z],
          [b + 0.004, -0.441 * q, z],
          [b - 0.004, -0.441 * q, z],
        ],
        mesh,
        Z,
      )
    }
  }
  for (let i = 0; i < 14; i++) {
    const y = 0.402 - 0.062 * i
    const a = x - 0.732,
      b = x + 0.732
    g.face(
      [
        [a, y + 0.024, 0.012],
        [b, y + 0.024, 0.012],
        [b, y - 0.006, 0.052],
        [a, y - 0.006, 0.052],
      ],
      anodized,
      [0, 1, 1],
    )
    g.face(
      [
        [a, y - 0.006, 0.052],
        [b, y - 0.006, 0.052],
        [b, y - 0.011, 0.055],
        [a, y - 0.011, 0.055],
      ],
      polished,
      [0, 1, 1],
    )
    g.face(
      [
        [a, y - 0.011, 0.055],
        [b, y - 0.011, 0.055],
        [b, y - 0.024, 0.055],
        [a, y - 0.024, 0.055],
      ],
      rail,
      Z,
    )
    g.face(
      [
        [a, y - 0.024, 0.055],
        [b, y - 0.024, 0.055],
        [b, y - 0.021, 0.014],
        [a, y - 0.021, 0.014],
      ],
      mesh,
      [0, -1, 0],
    )
  }
  for (let i = -2; i <= 2; i++) {
    const axis = x + i * 0.362
    milled(g, anodized, [axis, 0, 0.034], 0.032, 0.894, 0.06, 0.012, 0.005, 2)
  }
}

// One lockout hatch over the link between the automatic isolation
// shutters. The pilot light sits under a guard and a quartz window.
function lock(g: Shell) {
  milled(g, mesh, [0, 0, 0.033], 0.562, 1.004, 0.064, 0.057, 0.012)
  milled(g, rail, [0, 0, 0.058], 0.516, 0.96, 0.025, 0.042, 0.008)
  milled(g, gasket, [0, 0.25, 0.067], 0.432, 0.138, 0.012, 0.011, 0.003, 2)
  legend(g, label.isolation, [0, 0.25, 0.0735], 0.409, 0.103)
  milled(g, mesh, [0, -0.119, 0.069], 0.311, 0.338, 0.019, 0.066, 0.007)
  milled(g, metal.satin(), [0, -0.119, 0.077], 0.255, 0.292, 0.009, 0.042, 0.003)
  milled(g, metal.amber(), [0, -0.119, 0.081], 0.172, 0.231, 0.011, 0.035, 0.004)
  milled(g, mesh, [0, -0.119, 0.086], 0.046, 0.157, 0.008, 0.017, 0.003)
  for (const s of sides) {
    for (const t of sides) captive(g, [0.19 * s, t * 0.392, 0.07], 0.056)
    captive(g, [0.198 * s, -0.122, 0.07], 0.053)
  }
  milled(g, mesh, [0, -0.39, 0.071], 0.184, 0.065, 0.009, 0.029, 0.003)
  milled(g, metal.optic(0xefa95a), [0, -0.39, 0.075], 0.131, 0.028, 0.006, 0.012, 0.002)
}

function inlet(works: Works, fine: boolean) {
  const g = works.g
  const first = g.pos.length
  // Use the port metal shop's common press. Press coordinates are on the
  // bench (XY, stock rising toward +Z), so turn the whole piece onto XZ
  // at the end. No face here spans the opening above the screen.
  if (fine) {
    press(
      g,
      rail,
      [0, 0, 0],
      [
        [-0.003, 3.84, 1.32, 0.143, gasket],
        [0.009, 3.83, 1.31, 0.138, gasket],
        [0.014, 3.777, 1.257, 0.124, gasket],
        [0.016, 3.74, 1.221, 0.114, mesh],
        [0.019, 3.726, 1.208, 0.107],
        [0.054, 3.653, 1.135, 0.085],
        [0.065, 3.621, 1.103, 0.076, metal.turned()],
        [0.068, 3.604, 1.086, 0.072],
        [0.068, 3.508, 0.982, 0.049],
        [0.062, 3.485, 0.959, 0.041, metal.turned()],
        [0.05, 3.46, 0.934, 0.035],
        [0.043, 3.46, 0.934, 0.035, gasket],
        [0.04, 3.442, 0.916, 0.031, gasket],
        [0.005, 3.442, 0.916, 0.031, mesh],
      ],
      5,
    )
    milled(g, mesh, [0, 0, 0.002], 3.448, 0.922, 0.009, 0.034, 0.002)
    for (const s of sides) {
      strainer(g, 0.999 * s)
      for (const t of sides) {
        captive(g, [1.77 * s, 0.377 * t, 0.067], 0.049)
        for (const x of [0.449, 1.126, 1.601]) captive(g, [s * x, 0.518 * t, 0.067], 0.044)
      }
      // Retaining key across the short side. A wear shoe protects it
      // from skids sliding transversely over the closed maintenance cover.
      milled(g, mesh, [s * 1.777, 0, 0.068], 0.075, 0.493, 0.009, 0.026, 0.003)
      milled(g, metal.amber(0xd08c41), [s * 1.777, 0, 0.073], 0.053, 0.404, 0.011, 0.012, 0.003)
    }
    lock(g)
  } else {
    press(
      g,
      rail,
      [0, 0, 0],
      [
        [-0.003, 3.84, 1.32, 0.143],
        [0.064, 3.62, 1.103, 0.076],
        [0.064, 3.46, 0.934, 0.035],
        [0.03, 3.46, 0.934, 0.035, mesh],
      ],
      1,
    )
    for (const s of sides) {
      const x = 0.994 * s
      works.sheet(
        tile.vent,
        0x959e9d,
        [
          [x - 0.744, 0.468, 0.032],
          [x + 0.744, 0.468, 0.032],
          [x + 0.744, -0.468, 0.032],
          [x - 0.744, -0.468, 0.032],
        ],
        Z,
      )
    }
    g.face(
      [
        [-0.271, 0.47, 0.069],
        [0.271, 0.47, 0.069],
        [0.271, -0.47, 0.069],
        [-0.271, -0.47, 0.069],
      ],
      rail,
      Z,
    )
    g.face(
      [
        [-0.086, 0.0, 0.081],
        [0.086, 0.0, 0.081],
        [0.086, -0.23, 0.081],
        [-0.086, -0.23, 0.081],
      ],
      metal.amber(),
      Z,
    )
    works.lamp([0, 0.092, 0.39], 0xefaf63, 0.267, 0)
  }
  for (const a of [g.pos, g.norm])
    for (let i = first; i < a.length; i += 3) {
      const y = a[i + 1]
      a[i + 1] = a[i + 2]
      a[i + 2] = -y
    }
}

export function extractorBanks(yard: Yard, stand: Stand, lift: Motion) {
  const { mouths, floor } = layout(stand)
  const tracks = mouths.map(({ x, z, turn }): Motion => (s) => {
    const [a, b, c] = lift(s)
    return [a + x, b + floor, c + z, turn]
  })
  const name = 'Flight deck • extractor cassettes'
  yard.motion(name, (g) => inlet(g, false), ...tracks)
  yard.detail(name, (g) => inlet(g, true), 24)
}
