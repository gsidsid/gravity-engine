import { stands } from '../berths/operations'
import type { PortTheme } from '../berths/reserve'
import type { Pose, Yard } from '../port/fabrication'
import { type Works, up } from '../port/kit'
import { metal, formedTube } from '../port/metalwork'
import { aperture, emitters } from './survey'

// A sealed collimator fitted to the same roof cap as the warning lantern.
// Height is the optical exit pupil above the cap. The cooling jacket and
// two guards live outside the clear aperture of the outermost lens.
function collimator(w: Works, theme: PortTheme, fine: boolean) {
  const g = w.g
  w.smallEquipment = true
  const body = metal.enamel(theme === 'ice' ? 0xb4bec4 : 0xb87945)
  const steel = metal.satin(),
    turn = metal.turned(),
    graphite = metal.carbon(),
    seal = metal.elastic()
  const n = fine ? 44 : 12
  g.turn(
    graphite,
    [0, 0, 0],
    [
      [-0.026, 0.819],
      [0.096, 0.819],
      [0.177, 0.727],
      [0.177, 0.557],
      [0.213, 0.534],
      [0.422, 0.453],
    ],
    n,
    up,
  )
  g.turn(
    body,
    [0, 0, 0],
    [
      [0.381, 0.482],
      [0.42, 0.556],
      [0.64, 0.614],
      [0.956, 0.614],
      [1.145, 0.49],
      [1.296, 0.49],
      [1.322, 0.454],
      [1.322, 0.369],
    ],
    n,
    up,
  )
  g.turn(
    steel,
    [0, 0, 0],
    [
      [0.892, 0.619],
      [0.988, 0.619],
      [1.072, 0.557],
    ],
    n,
    up,
  )
  g.turn(
    turn,
    [0, 0, 0],
    [
      [1.307, 0.454],
      [1.348, 0.417],
      [1.348, 0.341],
      [1.313, 0.319],
    ],
    n,
    up,
  )
  g.turn(
    metal.glass(),
    [0, 0, 0],
    [
      [1.302, 0.366],
      [1.335, 0.29],
      [1.347, 0.228],
    ],
    n,
    up,
  )
  g.turn(
    metal.optic(theme === 'ice' ? 0xffda94 : 0x86d8f2),
    [0, 0, 0],
    [
      [1.331, 0.256],
      [aperture - 0.017, 0.162],
      [aperture, 0],
    ],
    n,
    up,
  )
  if (!fine) return
  for (let k = 0; k < 6; k++) {
    const h = 0.534 + k * 0.071
    g.turn(
      k === 3 ? steel : graphite,
      [0, h, 0],
      [
        [0, 0.571],
        [0.014, 0.66],
        [0.038, 0.66],
        [0.046, 0.59],
      ],
      n,
      up,
    )
  }
  for (let k = 0; k < 12; k++) {
    const t = (k * Math.PI) / 6
    const x = Math.sin(t),
      z = Math.cos(t)
    g.turn(
      steel,
      [x * 0.654, 0.177, z * 0.654],
      [
        [0, 0.059],
        [0.016, 0.059],
        [0.023, 0.048],
        [0.023, 0],
      ],
      12,
      up,
    )
    g.turn(
      graphite,
      [x * 0.654, 0.198, z * 0.654],
      [
        [0, 0.04],
        [0.047, 0.04],
        [0.047, 0],
      ],
      6,
      up,
      0,
      2 * Math.PI,
      true,
    )
    g.pipe(seal, [0.376 * x, 1.346, 0.376 * z], [0.376 * x, 1.354, 0.376 * z], 0.017, 8)
  }
  for (const s of [-1, 1])
    formedTube(
      g,
      turn,
      [
        [s * 0.499, 0.564, -0.22],
        [s * 0.71, 0.564, -0.22],
        [s * 0.71, 1.013, -0.22],
        [s * 0.488, 1.013, -0.22],
      ],
      0.035,
      0.092,
      12,
    )
  formedTube(
    g,
    metal.cord(),
    [
      [0, 0.773, 0.451],
      [0, 0.773, 0.91],
      [0, 0.232, 0.91],
      [0, 0.232, 0.308],
    ],
    0.056,
    0.184,
    12,
  )
}
export function approachHardware(yard: Yard, theme: PortTheme) {
  const poses: Pose[] = stands(theme)
    .filter((s) => s.type === 'bay')
    .flatMap((s) => emitters(theme, s))
  if (!poses.length) return
  const name = 'Approach • collimator'
  yard.order(name, (g) => collimator(g, theme, false), ...poses)
  yard.detail(name, (g) => collimator(g, theme, true), 46)
}
