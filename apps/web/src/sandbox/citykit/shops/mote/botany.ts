import { metal } from '../../../port/metalwork'
import { add, mul, sub, type V, type Coating } from '../../../vessel/geometry'
import { shade, skin, strand, bezier, tau } from '../../foundry/form.ts'
import { up, black, type Shop } from '../joinery.ts'
import { tin, copper, dry } from '../bench.ts'

const peat = metal.grit(0x392d23)
const granule = metal.grit(0x6b5a44)
const stoneware = metal.ceramic(0x745543)
const root = metal.grit(0x564a2f)
const leafStock = {
  alpine: [metal.grit(0x395330), metal.grit(0x65743f), metal.grit(0x394b30)],
  ice: [metal.grit(0x39524b), metal.grit(0x54695b), metal.grit(0x70575a)],
  badlands: [metal.grit(0x61663d), metal.grit(0x737255), metal.grit(0x5d735c)],
}

export const foliageGrid = (fine: boolean) => (fine ? [14, 7] : [4, 3])

// A leaf is a sealed, curved shell. Each transverse section contains a
// midrib, shoulders, the rolled margins and a less reflective undersurface.
// Variation follows the growth angle rather than the camera or draw order.
export function blade(
  s: Shop,
  p: V,
  angle: number,
  length: number,
  rise: number,
  width: number,
  age: number,
  phase: number,
  tint: Coating,
) {
  const { g, theme, fine } = s
  const cold = theme === 'ice',
    dryland = theme === 'badlands'
  const radial: V = [Math.cos(angle), 0, Math.sin(angle)]
  const across: V = [-radial[2], 0, radial[0]]
  const [n, m] = foliageGrid(fine)
  const surface = (top: boolean) =>
    Array.from({ length: n }, (_, i) => {
      const t = i / (n - 1)
      const wave = Math.sin(Math.PI * t)
      const curved = length * (0.908 * t + 0.092 * t * t)
      const bend = (cold ? 0.074 : dryland ? 0.043 : 0.081) * age
      const y = rise * t + bend * wave * (0.41 + 0.33 * t)
      const spread = dryland
        ? (1 - t ** 1.57) * (0.708 + 0.55 * t)
        : Math.sin(Math.PI * t ** (cold ? 1.56 : 1.147)) ** 0.74
      const halfWidth = width * (0.036 + 0.964 * spread)
      const sweep = width * 0.327 * Math.sin(phase) * wave
      const twist = (0.17 + 0.173 * Math.cos(phase * 1.27)) * Math.sin(2.86 * t + phase)
      return Array.from({ length: m }, (_, j): V => {
        const q = (j * 2) / (m - 1) - 1,
          outer = Math.abs(q)
        const ripple =
          fine && cold
            ? 0.129 * Math.sin(18.94 * t + phase + q) * outer ** 3
            : fine && dryland
              ? 0.046 * Math.cos(28.72 * t + q) * outer ** 5
              : 0
        const z = halfWidth * q * (1 + ripple) + sweep
        const roll =
          width *
          spread *
          ((dryland ? 0.31 : 0.18) * q * q +
            twist * q +
            (cold ? 0.056 * Math.sin(phase + 14.71 * t) * outer ** 3 : 0))
        const rib = width * (1 - 0.71 * t) * Math.exp(-q * q * 16) * (dryland ? 0.092 : 0.071)
        const thickness =
          width * (0.028 + (dryland ? 0.383 : 0.042) * (1 - q * q)) * Math.max(0.15, 1 - t ** 3)
        const h = y + roll + rib + (top ? 1 : -1) * thickness
        return add(add(add(p, mul(radial, curved)), mul(across, z)), [0, h, 0])
      })
    })
  const upper = surface(true),
    lower = surface(false)
  const color = (i: number, j: number, top: boolean) => {
    const t = i / (n - 1),
      q = Math.abs((j * 2) / (m - 1) - 1),
      cap = t > 0.966
    const sun = 0.794 + 0.19 * t + 0.109 * Math.cos(2.56 * i + j * 0.745 + phase)
    const film = q > 0.94 ? 0.12 : 0
    const stripe = q < 0.01 ? 0.221 : 0
    const frost = cold ? -0.184 * Math.sin(phase + q * 2.41) : 0
    const tip = cap ? (dryland ? 39 : 5) : 0
    return shade(tint, (sun + film + stripe + frost) * (top ? 1 : 0.701), tip + q * (cold ? 7 : 3))
  }
  skin(g, upper, (i, j) => color(i, j, true))
  skin(g, lower, (i, j) => color(i, j, false), false, true)
  // Stitch the edges independently, retaining hard normals at the cuticle.
  for (const j of [0, m - 1])
    for (let i = 0; i < n - 1; i++) {
      g.face(
        [upper[i][j], lower[i][j], lower[i + 1][j], upper[i + 1][j]],
        shade(tint, j === 0 ? 0.847 : 0.971, dryland ? 11 : 1),
        mul(across, j === 0 ? -1 : 1),
      )
    }
  for (const i of [0, n - 1])
    for (let j = 0; j < m - 1; j++) {
      g.face(
        [upper[i][j], upper[i][j + 1], lower[i][j + 1], lower[i][j]],
        shade(tint, 0.709, dryland ? 18 : 1),
        mul(radial, i === 0 ? -1 : 1),
      )
    }
}

function pot(s: Shop, base: V, k: number, phase: number) {
  const { g, fine, m, theme } = s,
    n = fine ? 16 : 8
  const stock = theme === 'alpine' ? black : theme === 'ice' ? metal.ceramic(0xa6a69b) : stoneware
  const rim = theme === 'badlands' ? copper : theme === 'ice' ? tin : m.frame
  g.turn(
    shade(stock, 0.979 + 0.091 * Math.cos(phase * 4.1)),
    base,
    [
      [0, 0],
      [0, 0.063 * k],
      [0.017 * k, 0.067 * k],
      [0.126 * k, 0.083 * k],
      [0.131 * k, 0.091 * k],
      [0.15 * k, 0.089 * k],
      [0.152 * k, 0.085 * k],
      [0.149 * k, 0.078 * k],
      [0.123 * k, 0.076 * k],
    ],
    n,
    up,
  )
  g.turn(
    peat,
    base,
    [
      [0.121 * k, 0.077 * k],
      [0.141 * k, 0.08 * k],
      [0.146 * k, 0.053 * k],
      [0.147 * k, 0],
    ],
    n,
    up,
  )
  if (!fine) return
  g.band(rim, base, 0.128 * k, 0.14 * k, 0.092 * k, 0.083 * k, 0.002 * k, n, up)
  g.band(dry, base, 0.034 * k, 0.041 * k, 0.072 * k, 0.066 * k, 0.001 * k, n, up)
  for (let j = 0; j < 7; j++) {
    const t = (tau * j) / 7 + phase
    const r = k * (0.052 + 0.011 * Math.sin(j * 6.91))
    const p = add(base, [r * Math.cos(t), 0.144 * k, r * Math.sin(t)])
    g.turn(
      shade(granule, 0.714 + 0.299 * Math.cos(t)),
      p,
      [
        [-0.005 * k, 0.004 * k],
        [0.001 * k, 0.008 * k],
        [k * (0.003 + 0.005 * Math.sin(t) ** 2), 0.003 * k],
        [0.009 * k, 0],
      ],
      6,
      up,
    )
  }
  // Small slate label pushed into the peat. It leans away from the root.
  const angle = phase + 1.89
  const p = add(base, mul([Math.cos(angle), 0, Math.sin(angle)], 0.064 * k))
  const q = add(p, [0.021 * k * Math.cos(angle), 0.221 * k, 0.021 * k * Math.sin(angle)])
  g.beam(m.trim, add(p, [0, 0.131 * k, 0]), q, 0.004 * k, 0.026 * k, 0.001 * k)
}

function herb(s: Shop, c: V, k: number, phase: number) {
  const { g, fine } = s
  const twist = 0.231 * Math.sin(phase * 3.19)
  const n = fine ? 12 : 7
  const position = (t: number): V =>
    add(c, [k * 0.037 * Math.sin(phase) * t, k * 0.281 * t, k * 0.044 * Math.cos(phase) * t])
  g.pipe(root, c, position(0.964), 0.006 * k, fine ? 8 : 5, 0.003 * k)
  for (let j = 0; j < n; j++) {
    const age = 1 - j / n
    const a = phase + 2.399963 * j + twist * age
    const t = 0.081 + (0.841 * j) / n
    const p = position(t)
    const q = add(p, [0.027 * k * Math.cos(a), 0.013 * k, 0.027 * k * Math.sin(a)])
    g.pipe(shade(root, 1.336), p, q, 0.0027 * k, fine ? 7 : 5, 0.002 * k)
    const r = (0.046 + 0.074 * age) * k * (0.928 + 0.111 * Math.sin(a * 1.71))
    blade(
      s,
      add(p, mul(sub(q, p), 0.886)),
      a,
      r,
      k * (0.063 - 0.053 * age + 0.015 * Math.sin(a)),
      k * (0.017 + 0.014 * age),
      age,
      phase + j,
      leafStock.alpine[j % 3],
    )
  }
  if (!fine || Math.sin(phase * 4.149) < 0.121) return
  // A high stem sporadically carries a cluster of unopened inflorescences.
  const p = position(0.947),
    q = add(p, [0.023 * k, 0.082 * k, -0.014 * k])
  strand(g, root, bezier(position(0.931), p, add(p, [0.019 * k, 0.057 * k, 0]), q, 6), 0.002 * k, 6)
  for (let j = 0; j < 5; j++) {
    const a = (tau * j) / 5 + phase
    g.pipe(
      shade(metal.grit(0x886b38), 0.874 + 0.179 * Math.sin(a)),
      q,
      add(q, [
        k * 0.009 * Math.sin(a),
        k * (0.011 + 0.009 * Math.cos(a) ** 2),
        k * 0.011 * Math.cos(a),
      ]),
      0.004 * k,
      6,
      0.003 * k,
    )
  }
}

function rosette(s: Shop, c: V, k: number, phase: number) {
  const { g, fine, theme } = s,
    ice = theme === 'ice'
  const n = fine ? (ice ? 12 : 14) : 7
  g.turn(
    root,
    c,
    [
      [-0.005, 0.019 * k],
      [0.052 * k, 0.008 * k],
      [0.057 * k, 0],
    ],
    fine ? 12 : 6,
    up,
  )
  for (let i = 0; i < n; i++) {
    const age = 1 - i / n
    const a = phase + 2.399963 * i + 0.079 * Math.sin(phase * 19)
    const length = k * (ice ? 0.034 + 0.118 * age : 0.027 + 0.147 * age) * (0.921 + 0.103 * Math.cos(a))
    const h = k * (ice ? 0.204 - 0.167 * age : 0.247 - 0.21 * age) * (0.94 + 0.081 * Math.sin(a * 2))
    const w = k * (ice ? 0.029 + 0.032 * age : 0.017 + 0.019 * age)
    const p = add(c, [0, k * (0.047 - 0.042 * age), 0])
    blade(s, p, a, length, h, w, age, phase + 0.874 * i, leafStock[theme][i % 3])
  }
}

export function seedling(s: Shop, base: V, k: number, phase: number) {
  pot(s, base, k, phase)
  const p = add(base, [0, 0.141 * k, 0])
  if (s.theme === 'alpine') herb(s, p, k, phase)
  else rosette(s, p, k, phase)
}
