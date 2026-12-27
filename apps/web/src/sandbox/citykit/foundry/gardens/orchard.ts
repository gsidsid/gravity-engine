// The two espalier trees are grafted to different rootstocks. Keep the
// ties on their actual wire elevation as wood and foliage gain detail.
import { add, type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { type Bed, blade, branch, up, earth, polar, between, sides, bark, shade } from './botany.ts'
import { spur, burl } from './cultivar.ts'
import { trellis, wire } from './trellis.ts'
import { brass } from './marsh.ts'

const casing = metal.ceramic(0x706654)
const drip = metal.elastic(0x292822)

function tree(b: Bed, treeIndex: number) {
  const { fine, g } = b
  const sign = treeIndex === 0 ? -1 : 1
  const base = sign * 1.243 - 0.076
  const lean = sign < 0 ? 0.231 : -0.11
  const stem: [V, number][] = [
    [[base - 0.12, 0.546, 0.064], 0.178],
    [[base - 0.12, 0.768, 0.056], 0.12],
    [[base + lean * 0.42, 0.988, -0.03], 0.113],
    [[base + 0.021, 1.244, -0.069], 0.099],
    [[base + lean * 0.85, 1.571, 0.043], 0.081],
    [[base + lean * 0.61, 1.96, 0.063], 0.068],
    [[base + lean * 1.251, 2.299, -0.016], 0.057],
    [[base + lean * 1.566, 2.623, -0.042], 0.033],
    [[base + lean * 1.81, 2.836, -0.02], 0.012],
  ]
  if (treeIndex === 1) {
    for (let i = 2; i < stem.length; i++) {
      stem[i][0][1] -= (0.185 + 0.074 * Math.sin(i * 1.34)) * Math.min(1, (i - 1) * 0.287)
      stem[i][0][2] += 0.083 * Math.cos(i * 1.775) * Math.min(1, (i - 1) * 0.381)
    }
  }
  branch(b, bark, fine ? 10 : 6, ...stem)
  for (let j = 0; j < (fine ? 6 : 3); j++) {
    const a = j * 2.4 + treeIndex * 0.48
    const root = stem[1][0]
    branch(
      b,
      j % 2 ? bark : burl,
      fine ? 6 : 4,
      [add(root, [0, 0.057, 0]), 0.047],
      [add(root, polar(a, 0.16, -0.106)), 0.06],
      [add(root, polar(a + 0.28, 0.419, -0.18)), 0.021],
    )
  }
  for (let tier = 0; tier < 3; tier++)
    for (const s of sides) {
      const at = stem[3 + tier * 2][0]
      const phase = tier * 2 + treeIndex * 6 + (s + 1) / 2
      const length =
        (1.097 - 0.076 * tier - 0.17 * lean * s) * (0.925 + 0.171 * Math.sin(phase * 4.231))
      const height = 0.192 + 0.176 * Math.sin(phase + 0.019) + (treeIndex === 1 ? 0.095 : 0)
      const elbow = add(at, [
        s * (0.276 + 0.058 * Math.cos(phase)),
        0.113 + 0.107 * Math.sin(phase * 2.96),
        -0.152 * Math.cos(phase * 1.51),
      ])
      const fork = add(at, [s * length * 0.689, height - 0.067, 0.186 * Math.sin(phase)])
      const end = add(at, [s * length, height + 0.094, 0.258 * Math.cos(phase)])
      branch(
        b,
        burl,
        fine ? 7 : 4,
        [at, 0.06 - tier * 0.007],
        [elbow, 0.042 - tier * 0.006],
        [fork, 0.033 - tier * 0.004],
        [end, 0.016],
      )
      // Laterals alternate across the plane of the main training wire.
      for (let i = 0; i < (phase % 5 === 1 ? 4 : 5); i++) {
        const base =
          i < 2
            ? between(at, elbow, 0.31 + 0.429 * i)
            : i < 4
              ? between(elbow, fork, 0.338 + (i - 2) * 0.5)
              : between(fork, end, 0.842)
        const yaw =
          (s < 0 ? Math.PI : 0) + (i % 2 ? -1 : 1) * (0.91 + 0.537 * Math.cos(phase * 2.03 + i))
        spur(b, base, yaw, phase * 5 + i)
      }
      const upward = add(fork, [s * 0.074, 0.196 + 0.062 * Math.cos(phase), 0.264])
      g.pipe(bark, fork, upward, 0.02, fine ? 5 : 4, 0.008)
      spur(b, upward, 3.6 + phase * 0.614, 60 + phase)
      // Neoprene ties run back from the fruiting limb to the wire. Keeping the
      // ties behind the crown leaves the front accessible to the picking aisle.
      const target: V = [fork[0], wire(tier), -0.438]
      g.pipe(drip, fork, target, 0.012, 5)
      if (fine) {
        g.pipe(brass, between(elbow, fork, 0.969), between(fork, end, 0.039), 0.043 - tier * 0.004, 7)
        g.box(b.m.trim, target, [0.061, 0.048, 0.052])
      }
    }
}

export function orchard(b: Bed) {
  trellis(b)
  tree(b, 0)
  tree(b, 1)
  // Irregular understory plugs follow the drip row and hold down the mulch.
  for (let j = 0; j < 24; j++) {
    const a = j * 2.39996
    const p: V = [Math.sin(a) * 2.178, 0.617, 0.353 + 0.142 * Math.cos(j * 0.812)]
    for (let k = 0; k < 5; k++) {
      const d = 0.178 + 0.083 * Math.sin(a + k)
      blade(
        b,
        b.leaves[(j + k) % 3],
        b.leaves[0],
        p,
        a + k * 2.409,
        d,
        0.063 + 0.137 * Math.abs(Math.sin(k * 2 + a)),
        0.098,
        0.041,
        0.51,
        false,
      )
    }
    if (b.fine) {
      b.g.turn(
        j % 2 ? b.m.tread : casing,
        add(p, [0.059, 0.022, -0.056]),
        [
          [-0.037, 0],
          [0, 0.071],
          [0.041, 0.038],
          [0.048, 0],
        ],
        5,
        up,
      )
      for (let i = 0; i < 4; i++) {
        const q: V = [Math.cos(a + i * 1.26) * 2.29, 0.632, 0.39 * Math.sin(a * 5.45 + i * 0.632)]
        const r = 0.013 + 0.043 * Math.abs(Math.sin(j * 0.67 + i))
        b.g.turn(
          shade(earth, 1.23 + 0.471 * Math.cos(i + j)),
          q,
          [
            [-0.023, 0],
            [0.003, r],
            [0.011 + r * 0.35, r * 0.67],
            [0.021 + r * 0.34, 0],
          ],
          4,
          up,
        )
      }
    }
  }
}
