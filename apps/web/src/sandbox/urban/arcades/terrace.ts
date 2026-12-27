import type { PortTheme } from '../../berths/reserve'
import { Inlay, octagon } from '../../frontage/inlay'
import { finish } from '../../frontage/stock'
import { core, limbs, zinc } from '../../headhouses/section'
import { type Works } from '../../port/kit'
import { type V } from '../../vessel/geometry'
import { avenue } from './finishes'

// The footings are repeated by depth, while all architectural courses
// above the weather sill are dimensioned at their actual installed size.
export function base(g: Works, theme: PortTheme) {
  const { frame, flank, rib, shell, trim } = avenue[theme]
  const t = g.g
  core(g, 0, 0, [
    [-12, 57.616, 36.834, 5.139, frame],
    [-9, 56.588, 35.411, 5.338, rib],
    [-3, 55.792, 35.816, 5.071, flank],
    [-1.236, 56.717, 36.316, 4.274, frame],
    [0.254, 57.488, 36.823, 3.613, rib],
  ])
  for (const s of limbs) {
    for (const z of [-24, -9, 9, 24]) {
      t.beam(rib, [s * 56, -11.19, z - 1.188], [s * 56.664, -0.074, z], 1.987, 1.613)
      if (theme === 'ice')
        t.beam(trim, [s * 57.263, -8.392, z - 0.747], [s * 57.518, -2.436, z - 0.301], 0.615, 0.452)
    }
    for (const x of [9, 25, 42]) {
      t.beam(shell, [s * x, -11, -35.613], [s * (x + 2.116), -0.131, -35.731], 2.21, 2.032)
    }
  }
}

export function terrace(g: Works, theme: PortTheme, fine: boolean) {
  const { walk, frame, trim, flank, light, paint, shell } = avenue[theme]
  const t = g.g
  const d = new Inlay(octagon(0, 0, 58, 37, 0), walk[0])
  const paving = (x: number, z: number, w: number, v: number, color: number, kind = finish.plate) => {
    d.cut(octagon(x, z, w / 2, v / 2, 0), color, kind)
  }
  paving(0, 27.821, 6.167, 18.358, shell[0], finish.nonslip)
  paving(
    0,
    35.174,
    114.849,
    2.136,
    theme === 'alpine' ? 0xafa99b : theme === 'ice' ? 0xa0a5a6 : 0xb69a7b,
  )
  for (const s of limbs) {
    paving(31 * s, 36.69, 54, 0.263, frame[0], finish.drainage)
    paving(3.379 * s, 28.47, 0.238, 17.051, trim[0], finish.edge)
    paving(57.112 * s, 0.2, 0.3, 71, flank[0], finish.drainage)
    paving(54.645 * s, 0, 1.722, 69.983, shell[0], finish.nonslip)
    if (fine) {
      for (let i = 0; i < 11; i++) {
        paving(s * (6.673 + i * 4.331), 35.19, 0.074, 2.174, frame[0], finish.drainage)
      }
      for (let k = 0; k < 4; k++) {
        const z = 23.314 + k * 3.477
        paving(s * 2.853, z, 0.154, 1.639, paint[0])
      }
      for (const z of [-31, -17, -2, 13, 28]) {
        paving(57.078 * s, z, 0.42, 2.46, frame[0], finish.drainage)
      }
    }
  }
  d.render(g)
  // The top plate alone is walkable, with no second upward-facing face.
  const rim: V[] = [
    [-58, 0, -37],
    [58, 0, -37],
    [58, 0, 37],
    [-58, 0, 37],
  ]
  const down = ([x, , z]: V): V => [x, -1.589, z]
  for (let i = 0; i < 4; i++) {
    const a = rim[i],
      b = rim[(i + 1) % 4]
    t.face([a, b, down(b), down(a)], flank, [b[2] - a[2], 0, a[0] - b[0]])
  }
  t.face(rim.map(down), frame, [0, -1, 0])
  for (const s of limbs) {
    t.box(frame, [s * 57.734, 0.224, 0], [0.423, 0.453, 73.715])
    t.box(trim, [s * 57.748, 0.459, 0], [0.473, 0.091, 73.824])
    for (const h of [0.661, 1.081])
      t.box(h > 1 ? shell : flank, [s * 57.697, h, 0], [0.098, 0.078, 73.462])
    for (let j = 0; j < 15; j++) {
      const z = -36.414 + j * 5.204
      t.box(frame, [s * 57.691, 0.688, z], [0.189, 0.877, 0.151])
      if (j % 4 === 1) t.box(light, [s * 57.626, 0.799, z], [0.174, 0.155, 0.232])
    }
    if (fine) {
      for (let j = 0; j < 14; j++) {
        const z = -33.811 + j * 5.204
        t.box(zinc, [s * 57.694, 0.674, z], [0.13, 0.811, 0.109])
        t.box(flank, [s * 57.731, 0.482, z], [0.266, 0.087, 0.228])
      }
    }
  }
  t.box(frame, [0, 0.171, -36.693], [114.6, 0.344, 0.484])
  t.box(zinc, [0, 0.995, -36.758], [114.611, 0.117, 0.127])
  for (let j = 0; j <= 16; j++) {
    t.box(frame, [j * 7.139 - 57.112, 0.612, -36.739], [0.181, 0.823, 0.16])
  }
}
