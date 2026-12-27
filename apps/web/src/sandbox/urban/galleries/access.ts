import type { PortTheme } from '../../berths/reserve'
import { tile, type Works } from '../../port/kit'
import { metal, formedTube } from '../../port/metalwork'
import { label, legend } from '../../port/legends'
import { type V, type Coating, X, Y } from '../../vessel/geometry'
import { stock } from '../terminal/profiles'

const floor = -4.8
const seal = metal.elastic(0x1c2325)
const anodised = metal.satin(0x7a8587)
const edge = metal.turned(0xb3afa4)
const axle: V = [0, 0, -1]

// Local +X faces the hall. Both abutments have their lift on the walking
// side. At the other end of the landing the shaft encloses the plant riser.
export function access(g: Works, theme: PortTheme, hand: number, lod: 0 | 1 | 2) {
  const p = stock[theme],
    t = g.g
  const cold = theme === 'ice',
    dry = theme === 'badlands'
  const finish = cold ? p.flank : dry ? metal.turned(0xab7558) : p.shell
  const light = metal.optic(cold ? 0xffbf72 : dry ? 0x9ad7d5 : 0xc7e1cf)
  const stone = metal.grit(cold ? 0x989fa3 : dry ? 0x8b7464 : 0x737c77)
  const mid = lod > 0,
    near = lod === 2
  const box = (m: Coating, x: number, y: number, z: number, u: number, h: number, v: number, b = 0) =>
    t.box(m, [x, y, hand * z], [u, h, v], near ? b : 0)
  const plate = (x: number, y: number, z: number, w: number, h: number): V[] => {
    const a = hand * z - w / 2,
      b = a + w
    return [
      [x, y + h / 2, b],
      [x, y + h / 2, a],
      [x, y - h / 2, a],
      [x, y - h / 2, b],
    ]
  }
  const wall = (m: Coating, x: number, l: number, r: number, b: number, f: number) =>
    t.face(plate(x, (b + f) / 2, (l + r) / 2, r - l, f - b), m, X)
  const cap = (m: Coating, y: number, x0: number, x1: number) =>
    t.face(
      [
        [x0, y, -8],
        [x1, y, -8],
        [x1, y, 8],
        [x0, y, 8],
      ],
      m,
      Y,
    )

  // Continuous sill between the two outer jambs. Split the upper wall at
  // the lift instead of putting shallow doors on the face of a solid block.
  const nearSide = 5.091,
    farSide = 7.47,
    head = -2.235
  const up = -0.041,
    front = 0.123
  cap(p.flank, up, -1.5, front)
  wall(p.frame, 1.478, -8, 8, -7.8, floor)
  t.face(plate(-1.5, (-7.8 + up) / 2, 0, 16, up + 7.8), p.dark, [-1, 0, 0])
  g.heatedFloor(() => cap(stone, floor, -0.262, 1.5))
  wall(p.frame, front, -8, nearSide, floor, up)
  wall(p.frame, front, farSide, 8, floor, up)
  wall(p.frame, front, nearSide, farSide, head, up)
  wall(seal, -0.262, nearSide, farSide, floor, head)
  for (const [z, s] of [
    [nearSide, 1],
    [farSide, -1],
  ]) {
    const a = z * hand
    t.face(
      [
        [-0.262, floor, a],
        [front, floor, a],
        [front, head, a],
        [-0.262, head, a],
      ],
      anodised,
      [0, 0, s * hand],
    )
  }
  t.face(
    [
      [-0.262, head, nearSide * hand],
      [-0.262, head, farSide * hand],
      [front, head, farSide * hand],
      [front, head, nearSide * hand],
    ],
    seal,
    [0, -1, 0],
  )
  // A shelf over the lobby picks up the signal and return air plenum.
  const end = near ? 1.423 : 1.386
  t.face(
    [
      [front, up, -8],
      [front, up, 8],
      [end, -0.312, 8],
      [end, -0.312, -8],
    ],
    finish,
    Y,
  )
  wall(p.trim, end, -8, 8, -0.521, -0.312)
  t.face(
    [
      [front, -0.66, -8],
      [front, -0.66, 8],
      [end, -0.521, 8],
      [end, -0.521, -8],
    ],
    p.dark,
    [0, -1, 0],
  )
  for (const sign of [-1, 1]) {
    // Recess the return from the adjacent freight lift cheek. The sill
    // still extends to the full survey and covers the expansion gap.
    const a = sign * 7.979
    t.face(
      [
        [-1.5, up, a],
        [front, up, a],
        [front, floor, a],
        [-1.5, floor, a],
      ],
      p.dark,
      [0, 0, sign],
    )
    t.face(
      [
        [-1.5, floor, a],
        [1.478, floor, a],
        [1.478, -7.8, a],
        [-1.5, -7.8, a],
      ],
      p.dark,
      [0, 0, sign],
    )
    t.face(
      [
        [front, up, a],
        [end, -0.312, a],
        [end, -0.521, a],
        [front, -0.66, a],
      ],
      finish,
      [0, 0, sign],
    )
  }
  if (!mid) return
  for (const s of [-1, 1]) {
    const z = 6.28 + s * 0.593
    box(finish, -0.251, (floor + head - 0.014) / 2, z, 0.049, head - floor - 0.062, 1.166, 0.011)
    box(p.rib, 0.19, -3.517, 6.28 + s * 1.295, 0.305, 2.575, 0.219, 0.039)
    box(p.trim, 0.35, -4.371, 6.28 + s * 1.295, 0.099, 0.797, 0.211, 0.016)
    if (!near) {
      box(p.glass, -0.224, -3.186, z, 0.017, 0.482, 0.713)
      continue
    }
    box(seal, -0.21, -3.192, z, 0.044, 0.591, 0.818, 0.012)
    box(p.glass, -0.188, -3.193, z, 0.014, 0.53, 0.754)
    box(edge, -0.183, -3.353, z, 0.026, 0.035, 0.789)
    box(p.dark, -0.21, -4.483, z, 0.045, 0.452, 1.051, 0.013)
    box(seal, -0.205, -3.41, 6.28 + s * 0.014, 0.055, 2.41, 0.024)
    box(light, 0.349, -2.878, 6.28 + s * 1.295, 0.039, 0.587, 0.071)
  }
  box(p.dark, 0.377, head + 0.119, 6.28, 0.638, 0.294, 3.003, 0.044)
  box(light, 0.58, head - 0.057, 6.28, 0.156, 0.062, 2.321)
  legend(t, label.lift, [0.702, head + 0.123, 6.28 * hand], 1.195, 0.211, 0.64, axle, Y)
  box(p.dark, 0.307, -3.361, 4.588, 0.422, 0.807, 0.528, 0.051)
  box(light, 0.518, -3.21, 4.588, 0.043, 0.209, 0.342)
  g.sheet(tile.vent, 0xb7b5a3, plate(0.139, -3.121, -4.624, 4.976, 2.431), X)
  g.sheet(tile.glazing, cold ? 0xefce99 : 0xadced6, plate(0.138, -2.337, 0.989, 5.444, 1.482), X)
  box(p.dark, 0.308, -3.202, 0.993, 0.452, 0.245, 5.833, 0.031)
  box(p.trim, 0.28, -1.476, 0.993, 0.409, 0.247, 5.807, 0.035)
  if (!near) return

  // Flush threshold tracks, a protected call station, and an independently
  // supported handrail to the service walk. Keep the public path clear.
  for (const x of [-0.112, 0.022, 0.284]) box(anodised, x, floor + 0.005, 6.28, 0.057, 0.019, 2.357)
  for (let i = 0; i < 6; i++) box(p.trim, 0.973, floor + 0.006, 5.364 + i * 0.367, 0.211, 0.017, 0.109)
  t.pipe(edge, [0.504, -3.501, hand * 4.588], [0.551, -3.501, hand * 4.588], 0.09, 9)
  t.pipe(p.trim, [0.548, -3.501, hand * 4.588], [0.563, -3.501, hand * 4.588], 0.067, 9)
  for (const z of [-1.767, 0.019, 1.803, 3.744]) {
    box(p.rib, 0.198, -2.352, z, 0.195, 1.622, 0.091)
    box(seal, 0.271, -2.369, z, 0.087, 1.424, 0.056)
  }
  for (const s of [-1, 1]) box(p.rib, 0.22, -3.116, -4.624 + s * 2.59, 0.243, 2.67, 0.212)
  box(p.trim, 0.207, -1.657, -4.624, 0.313, 0.245, 5.425, 0.037)
  legend(t, label.pressure, [0.375, -1.657, -4.624 * hand], 1.161, 0.203, 0.35, axle, Y)
  for (let i = 0; i < 7; i++) {
    const y = -4.138 + i * 0.331
    t.face(
      [
        [0.157, y, -2.094 * hand],
        [0.157, y, -7.137 * hand],
        [0.311, y - 0.117, -7.137 * hand],
        [0.311, y - 0.117, -2.094 * hand],
      ],
      finish,
      X,
    )
  }
  // The return conductor disappears into the box at one end and into
  // the fascia at the other, with both changes in direction formed.
  for (const z of [4.443, 4.691]) {
    const at = (x: number, y: number): V => [x, y, z * hand]
    formedTube(
      t,
      z > 4.5 ? edge : anodised,
      [at(0.35, -3.014), at(0.35, -1.203), at(0.821, -1.203), at(0.821, -0.542)],
      0.047,
      0.161,
      7,
    )
    box(seal, 0.214, -2.704, z, 0.353, 0.12, 0.146)
  }
  for (const z of [-6.91, -4.6, -2.29]) {
    box(p.frame, 0.748, -4.182, z, 0.126, 1.244, 0.14)
    box(anodised, 0.748, -4.726, z, 0.233, 0.19, 0.291, 0.022)
  }
  for (const y of [-4.113, -3.579])
    formedTube(
      t,
      y < -4 ? anodised : finish,
      [
        [0.139, y, -7.445 * hand],
        [0.748, y, -7.445 * hand],
        [0.748, y, -1.786 * hand],
        [0.139, y, -1.786 * hand],
      ],
      0.052,
      0.234,
      8,
    )
  const lamps = [
    [-4.518, 4.667],
    [1.162, 4.117],
    [6.283, 2.353],
  ]
  for (const [z, w] of lamps) {
    box(p.dark, 1.072, -0.603, z, 0.422, 0.134, w + 0.273, 0.039)
    box(light, 1.076, -0.678, z, 0.224, 0.044, w)
  }
}
