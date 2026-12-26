// The transfer beam carries a 175 mm crane rail. The wheel flange passes
// outside the head, not down through the running surface. Both the lighter
// pallet car and the end truck share the wheel and axle stocks.
import { type Shell, type V } from '../../vessel/geometry'
import { sides, up } from '../engineering'
import { across, chrome, rim, seal, steel, web, rubber, brass, caution, lamp } from './stock'
import { railHeight } from './stroke'

// Only the stock length scales. The rail head, bearing and wheel contact
// remain the same size at a small bonded store and a major freight shed.
export function track(g: Shell) {
  g.loft(
    steel,
    [
      [-0.5, 0.123, 0.087, 0.021],
      [0.5, 0.123, 0.087, 0.021],
    ],
    [0, -0.126, 0],
  )
  g.box(chrome, [0, -0.007, 0], [1, 0.014, 0.114])
  g.box(web, [0, -0.204, 0], [1, 0.082, 0.319])
  g.box(seal, [0, -0.247, 0], [1, 2 * (railHeight - 0.247), 0.392])
  for (const s of sides) {
    g.box(web, [0, -0.128, s * 0.082], [1, 0.047, 0.053])
    g.box(brass, [0, -0.128, s * 0.113], [1, 0.021, 0.014])
  }
}

export function sleeper(g: Shell) {
  g.box(steel, [0, -0.213, 0], [0.232, 0.072, 0.538], 0.009)
  for (const s of sides) {
    g.loft(
      web,
      [
        [-0.071, 0.022, 0.056, 0.009],
        [0.071, 0.022, 0.056, 0.009],
      ],
      [0, -0.16, 0.151 * s],
    )
    g.band(rim, [0, 0, 0.181 * s], -0.187, -0.134, 0.031, 0, 0, 8, up)
    g.band(web, [0, 0, 0.181 * s], -0.136, -0.108, 0.022, 0, 0, 6, up)
  }
}

export function buffer(g: Shell) {
  g.loft(
    web,
    [
      [-0.17, 0.07, 0.198, 0.028],
      [0.114, 0.295, 0.177, 0.023, 0.225],
      [0.41, 0.295, 0.147, 0.023, 0.225],
    ],
    [0, 0.073, 0],
  )
  g.box(caution, [0.088, 0.416, 0], [0.119, 0.293, 0.489], 0.019)
  g.band(rim, [0, 0.399, 0], -0.08, 0.063, 0.122, 0, 0.012, 14)
  g.band(rubber, [0, 0.399, 0], -0.21, -0.071, 0.105, 0, 0.021, 14)
  g.box(lamp, [0.215, 0.631, 0], [0.204, 0.057, 0.181], 0.009)
}

// Pressed wheels on a turned through axle and clamped guide rollers below
// the rail crown. All lengths in metres. Axle centre stays at the tread
// radius; the larger flanges cannot touch the base plate.
export function wheel(g: Shell, x: number) {
  const a: V = [x, 0.207, 0]
  g.turn(
    steel,
    a,
    [
      [-0.142, 0],
      [-0.142, 0.213],
      [-0.126, 0.243],
      [-0.108, 0.243],
      [-0.094, 0.207],
      [0.094, 0.207],
      [0.108, 0.243],
      [0.126, 0.243],
      [0.142, 0.213],
      [0.142, 0],
    ],
    24,
    across,
  )
  for (const s of sides) {
    g.band(chrome, a, s * 0.181 - 0.052, s * 0.181 + 0.052, 0.091, 0, 0.009, 12, across)
    g.band(web, [x, -0.076, s * 0.12], -0.021, 0.021, 0.033, 0, 0.006, 12, up)
    g.box(steel, [x, 0.047, s * 0.193], [0.138, 0.248, 0.096], 0.018)
    g.box(web, [x, -0.061, s * 0.139], [0.037, 0.029, 0.093])
  }
}

export function journal(g: Shell, x: number, z: number) {
  const a: V = [x, 0.207, z]
  g.band(steel, a, -0.053, 0.053, 0.144, 0, 0.012, 16, across)
  g.band(seal, a, -0.058, 0.058, 0.109, 0, 0, 16, across)
  g.band(rim, a, -0.069, 0.069, 0.084, 0, 0.013, 16, across)
  for (let j = 0; j < 4; j++) {
    const k = Math.PI * (0.25 + 0.5 * j)
    g.band(
      web,
      [x + 0.084 * Math.cos(k), 0.207 + 0.084 * Math.sin(k), z],
      -0.076,
      0.076,
      0.017,
      0,
      0,
      6,
      across,
    )
  }
}
