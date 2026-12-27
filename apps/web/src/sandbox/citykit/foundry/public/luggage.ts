import { formedTube, metal, press } from '../../../port/metalwork'
import { add, type V } from '../../../vessel/geometry'
import { bronze, front, rubber, sides, type Site } from './commons.ts'
import { label, tint } from './fabric.ts'

const linen = metal.grit(0xbeb5a4)
const wax = metal.cord(0x78684f),
  piping = metal.cord(0x3b4140),
  zip = metal.satin(0x89857a)
const web = metal.cord(0x413f39),
  hide = metal.grit(0x86583e)

// A compressible cabin bag. Five transverse stations take up the tension
// at the webbing. Neither end moulds to a perfect rectangle.
export function holdall(s: Site, at: V) {
  const { g, fine, m } = s
  const p = (x: number, y: number, z: number) => add(at, [x, y, z])
  const fabric = s.dry ? metal.cord(0x786d61) : s.ice ? metal.cord(0x5f6a6e) : wax
  g.loft(
    rubber,
    [
      [-0.238, 0.102, 0.015, 0.011, 0, 0.019],
      [0.231, 0.119, 0.017, 0.012, 0.006, 0.022],
    ],
    at,
    front,
  )
  g.loft(
    fabric,
    [
      [-0.248, 0.084, 0.077, 0.047, -0.016, 0.109],
      [-0.216, 0.131, 0.109, 0.037, -0.014, 0.127],
      [-0.149, 0.124, 0.113, 0.029, 0.004, 0.131],
      [0.018, 0.147, 0.101, 0.036, 0.005, 0.12],
      [0.151, 0.128, 0.112, 0.026, -0.002, 0.128],
      [0.218, 0.141, 0.098, 0.044, 0.002, 0.117],
      [0.247, 0.103, 0.084, 0.031, 0.007, 0.113],
    ],
    at,
    front,
  )
  for (const d of sides) {
    const z = d * 0.149
    g.loft(
      web,
      [
        [-0.018, 0.139, 0.12, 0.036, 0, 0.129],
        [0.018, 0.137, 0.12, 0.036, 0, 0.129],
      ],
      p(0, 0, z),
      front,
    )
    g.box(hide, p(-0.136, 0.153, z), [0.021, 0.072, 0.047], fine ? 0.006 : 0)
    if (fine) {
      g.box(zip, p(-0.147, 0.154, z), [0.009, 0.041, 0.039])
      g.box(piping, p(-0.151, 0.155, z), [0.006, 0.024, 0.023])
      g.box(bronze, p(-0.153, 0.159, z), [0.008, 0.009, 0.031])
      for (let j = 0; j < 4; j++) g.box(linen, p(-0.141, 0.064 + j * 0.012, z), [0.004, 0.006, 0.014])
    }
    if (fine)
      formedTube(
        g,
        piping,
        [
          p(d * 0.127, 0.171, -0.145),
          p(d * 0.128, 0.26, -0.139),
          p(d * 0.052, 0.343, -0.067),
          p(d * 0.057, 0.351, 0.074),
          p(d * 0.126, 0.26, 0.142),
          p(d * 0.126, 0.167, 0.15),
        ],
        0.012,
        0.045,
        7,
      )
    else g.beam(piping, p(d * 0.126, 0.219, -0.148), p(d * 0.134, 0.254, 0.146), 0.032, 0.037)
  }
  g.box(hide, p(0.013, 0.122, 0.242), [0.189, 0.132, 0.034], fine ? 0.014 : 0)
  if (!fine) return
  press(
    g,
    piping,
    p(0.011, 0.124, 0.252),
    [
      [0, 0.183, 0.129, 0.014],
      [0.011, 0.164, 0.117, 0.013],
      [0.012, 0.151, 0.107, 0.009],
      [0.003, 0.15, 0.105, 0.009],
    ],
    2,
  )
  g.box(linen, p(0.015, 0.123, 0.26), [0.119, 0.069, 0.006])
  label(s, 'C1', p(0.01, 0.123, 0.263), 0.039, web, undefined, undefined, 0.0015)
  formedTube(
    g,
    zip,
    [
      p(0.003, 0.211, -0.211),
      p(0.004, 0.244, -0.169),
      p(0.008, 0.232, 0.033),
      p(-0.002, 0.243, 0.172),
      p(0.003, 0.197, 0.23),
    ],
    0.005,
    0.016,
    6,
  )
  g.box(m.accent, p(-0.008, 0.248, 0.178), [0.049, 0.009, 0.02])
  for (const d of sides) {
    const side = d < 0 ? -1 : 1
    for (let j = 0; j < 3; j++) {
      const t = 0.04 + j * 0.019
      g.beam(
        tint(fabric, j * 4 - 9),
        p(side * 0.119, 0.172, -0.219 + t),
        p(side * 0.123, 0.084, -0.209 + t),
        0.008,
        0.013,
      )
    }
  }
}
