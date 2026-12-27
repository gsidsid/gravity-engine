// Covered edge of the return loop. The benches open to the crosswalk
// and the planted windbreak faces the through road.
import type { PortTheme } from '../../berths/reserve'
import { limbs, web, seam, zinc } from '../../headhouses/section'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type V } from '../../vessel/geometry'
import { foil, type Chord } from '../terminal/profiles'
import { avenue } from './finishes'

const ash = metal.grit(0x976f51),
  leaf = metal.grit(0x80895d),
  pine = metal.grit(0x405a50)

export function garden(g: Works, theme: PortTheme, fine: boolean) {
  const { rib, trim, shell, flank, light, frame, glass } = avenue[theme]
  const t = g.g,
    cold = theme === 'ice',
    dry = theme === 'badlands'
  const section: Chord[] = [
    [-10.4, 3.179, -0.941, 1.058, 0.31],
    [-5.38, 3.324, -1.583, 1.537, 0.457],
    [0, dry ? 2.925 : 3.473, -1.536, 1.522, 0.472],
    [5.314, 3.251, -1.559, 1.548, 0.51],
    [10.4, 3.093, -0.946, 1.217, 0.258],
  ]
  if (!fine) {
    t.box(rib, [0, 0.273, 0.928], [23.87, 0.546, 1.428])
    t.box(frame, [0, 0.531, 0.918], [23.541, 0.104, 1.238])
    t.box(trim, [0, 0.384, 1.562], [23.744, 0.117, 0.166])
    for (const s of limbs) {
      const x = s * 5.631
      t.box(dry ? flank : ash, [x, 0.488, -0.363], [4.613, 0.147, 0.742])
      t.box(frame, [x, 0.882, -0.021], [4.659, 0.71, 0.176])
      for (const k of limbs) t.box(frame, [x + k * 1.723, 0.241, -0.371], [0.337, 0.487, 0.524])
      if (cold) {
        web(g, shell, s * 5.411, 10.482, [
          [2.847, -1.641],
          [2.978, 1.378],
          [3.689, 1.127],
          [3.534, -0.821],
        ])
        t.box(glass, [s * 5.397, 1.71, 0.598], [10.06, 2.46, 0.153])
        t.box(trim, [s * 5.382, 1.51, 0.654], [10.067, 0.102, 0.224])
        for (const k of limbs)
          t.beam(rib, [x + k * 4.821, 0.371, 0.7], [x + k * 4.821, 3.361, 0.962], 0.251, 0.277)
      } else {
        const z = dry ? 0.962 : 0.644
        t.beam(dry ? trim : flank, [s * 7.819, 0.319, z], [s * 7.438, 3.18, 0.744], 0.342, 0.39)
        t.beam(frame, [s * 7.616, 2.338, 0.596], [s * 5.661, 3.206, -0.746], 0.221, 0.233)
        for (const i of [1, 4, 9]) {
          const q = s * (i + 0.314)
          t.loft(
            i === 1 ? pine : leaf,
            [
              [-1.099, 0.136, 0.238, 0.1, 0.685],
              [-0.287, 0.543, 0.511, 0.311, 0.997],
              [0.387, 0.319, 0.474, 0.186, 1.236],
              [1.269, 0.126, 0.216, 0.087, 0.731],
            ],
            [q, 0, 1],
          )
        }
      }
    }
    if (!cold) {
      foil(g, section, dry ? flank : shell, trim, frame)
    }
    for (const s of limbs)
      t.box(light, [s * 5.713, cold ? 2.811 : 3.106, -1.146], [3.614, 0.125, 0.176])
  } else {
    for (const s of limbs) {
      const x = s * 5.631
      for (const k of limbs) {
        t.box(zinc, [x + k * 2.165, 0.692, -0.354], [0.074, 0.628, 0.081])
        t.box(zinc, [x + k * 2.165, 0.986, -0.368], [0.089, 0.069, 0.72])
      }
      for (let i = 0; i < 4; i++) {
        t.box(cold ? trim : ash, [x, 0.682 + 0.166 * i, -0.109], [4.298, 0.116, 0.068])
      }
      if (cold) {
        for (let j = 0; j < 4; j++) {
          const q = s * (1.57 + j * 2.347)
          t.box(frame, [q, 1.756, 0.591], [0.086, 2.653, 0.257])
          t.beam(flank, [q, 2.933, 0.709], [q, 2.907, -1.512], 0.173, 0.218)
        }
        for (const j of [1.57, 8.611]) t.box(zinc, [s * j, 0.744, 0.969], [0.169, 0.341, 0.602])
        t.pipe(seam, [s * 0.436, 0.82, 1.17], [s * 10.631, 0.82, 1.17], 0.132, 7)
      } else {
        for (let i = 0; i < 6; i++) {
          const q = s * (0.931 + i * 1.782)
          const i1 = section.findIndex((r) => r[0] > q)
          const a = section[i1 - 1],
            b = section[i1]
          const at = (i: number) => a[i]! + ((b[i]! - a[i]!) * (q - a[0])) / (b[0] - a[0])
          const h = at(1) - 0.416 * at(4)
          t.beam(frame, [q, h, at(2) + 0.289], [q, h, at(3) - 0.283], 0.113, 0.111)
          for (let j = 0; j < 12; j++) {
            const a = j * 2.403 + i,
              dx = Math.sin(a) * 0.4,
              dz = Math.cos(a) * 0.384
            const root: V = [q, 0.533, 0.948]
            const mid: V = [q + dx, 0.949 + 0.147 * Math.sin(a), 0.948 + dz]
            const tip: V = [q + 1.337 * dx, dry ? 1.37 + 0.276 * Math.sin(a) : 1.073, 0.948 + dz * 1.19]
            const edge: V = [mid[0] + 0.122 * Math.cos(a), mid[1] - 0.064, mid[2] - 0.122 * Math.sin(a)]
            t.face([root, mid, edge], j % 2 === 1 ? pine : leaf, [0, 1, 0])
            t.face([mid, tip, edge], j % 2 === 1 ? leaf : pine, [0, 1, 0])
          }
        }
      }
    }
  }
}
