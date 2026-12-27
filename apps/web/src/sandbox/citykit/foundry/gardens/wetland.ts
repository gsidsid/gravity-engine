import { add, tau, type V, type Coating } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { type Bed, blade, between, branch, earth, gold, polar, shade, up } from './botany.ts'
import { pigment, surface } from './tissue.ts'

const basalt = metal.grit(0x514f48)
const slate = metal.grit(0x6d7469)
const silica = metal.grit(0xb2aa90)
const quartz = metal.grit(0xd3c4ad)
const mineral = metal.ceramic(0x977153)
const waterline = 0.508

// The island stones are eroded differently at the waterline and on the crown.
// End poles avoid polar texture pinches or double skins.
export function stone(b: Bed, p: V, radius: number, id: number) {
  const { g, fine, dust, ice } = b
  const s = surface(g, true, true)
  const grain = Math.cos(id * 3.721)
  const stock = dust
    ? grain > 0
      ? mineral
      : silica
    : ice
      ? grain > 0
        ? slate
        : quartz
      : grain > 0
        ? slate
        : basalt
  const ry = radius * (0.44 + 0.19 * Math.sin(id * 1.91)),
    rz = 0.68 + 0.24 * grain
  const count = fine ? 16 : 7,
    steps = fine ? 7 : 3
  s.row([[add(p, [0, -ry, 0]), shade(stock, 0.552)]])
  for (let j = 1; j < steps; j++) {
    const lat = Math.PI * (j / steps - 0.5)
    s.row(
      Array.from({ length: count }, (_, i): [V, Coating] => {
        const a = (tau * i) / count
        const roughness =
          Math.sin(4 * a + id + 0.2 * j) * 0.095 +
          0.075 * Math.cos(3 * a + id * 8.43) +
          0.028 * Math.cos(7 * a - 2 * j)
        const q = radius * Math.cos(lat) ** 0.62 * (1 + roughness)
        const y = ry * (Math.sin(lat) + 0.21 * Math.sin(a * 2 + id) * Math.cos(lat) + 0.18 * roughness)
        const point = add(p, [q * Math.cos(a) + 0.23 * y, y, rz * q * Math.sin(a)])
        const wet = point[1] < waterline + 0.022
        return [
          point,
          pigment(
            stock,
            (wet ? 0.71 : 0.984) + roughness * 0.874,
            0.29 * Math.sin(a + id + lat),
            wet ? 0.34 : 0,
          ),
        ]
      }),
    )
  }
  s.row([[add(p, [0.23 * ry, ry, 0]), stock]])
  s.finish()
}

export function reeds(b: Bed, p: V, height: number, k: number) {
  const { g, fine, leaves, ice, dust } = b
  const count = fine ? 24 : 10
  const heading = k * 2.3999632
  const main = ice ? height * 0.874 : dust ? height * 0.917 : height
  for (let i = 0; i < count; i++) {
    const a = heading + i * 2.399963
    const spread = (i + 0.5) / count
    const q = add(p, polar(a, 0.145 * spread, 0))
    const reach = (0.084 + 0.362 * spread) * (0.95 + 0.205 * Math.sin(a * 4.67)) * Math.sqrt(main)
    const rise = main * (0.973 - 0.792 * spread + 0.069 * Math.cos(2.346 * a))
    const width = (ice ? 0.037 : dust ? 0.067 : 0.024) * (0.834 + 0.262 * Math.sin(a))
    blade(b, leaves[1 + (i % 3)], leaves[0], q, a, reach, rise, 0.172 * main * spread, width, 0.368)
  }
  for (let j = 0; j < (fine ? 5 : 3); j++) {
    const a = heading + 2.39996 * j
    const q = add(p, polar(a, 0.094, 0))
    const tip = add(
      q,
      polar(a, 0.157 * Math.sin(a) + 0.186, main * (0.88 + 0.152 * Math.sin(a * 2.63))),
    )
    const elbow = add(between(q, tip, 0.52), polar(a, -0.094, 0.038))
    branch(b, leaves[(j % 2) + 1], fine ? 6 : 4, [q, 0.016], [elbow, 0.012], [tip, 0.008])
    if (dust) {
      // Desert papyrus carries an umbrella of wiry branchlets and tiny
      // pollen-bearing flowers. The root mat is saline-tolerant.
      for (let h = 0; h < (fine ? 12 : 7); h++) {
        const u = a + 2.4 * h
        const end = add(
          tip,
          polar(u, 0.16 + 0.086 * Math.sin(h + a), 0.073 + 0.072 * Math.cos(6.631 * h)),
        )
        g.pipe(leaves[(h % 2) + 1], tip, end, 0.0054, 4, 0.0025)
        g.pipe(h % 3 ? leaves[3] : gold, end, add(end, polar(u, 0.047, 0.072)), 0.011, 5, 0.001)
      }
    } else if (ice) {
      // Five-petalled marsh irises have three recurved falls and two standards.
      for (let h = 0; h < 5; h++)
        blade(
          b,
          h % 2 ? b.bloom : b.fruit,
          b.bloom,
          tip,
          a + (h * tau) / 5,
          h % 2 ? 0.077 : 0.165,
          h % 2 ? 0.146 : 0.021,
          0.043,
          0.048,
          0.581,
        )
      g.pipe(gold, tip, add(tip, [0, 0.101, 0]), 0.012, 6, 0.007)
    } else {
      const r = 0.022 + 0.007 * Math.sin(k + j)
      g.turn(
        shade(earth, 1.226 + 0.34 * Math.cos(a)),
        tip,
        [
          [-0.025, 0],
          [-0.017, r],
          [0.159, r],
          [0.184, 0.62 * r],
          [0.189, 0],
        ],
        fine ? 9 : 6,
        up,
      )
      g.pipe(silica, add(tip, [0, 0.164, 0]), add(tip, [0, 0.256, 0]), 0.005, 4, 0.002)
      if (fine)
        for (let i = 0; i < 11; i++) {
          const seed = add(tip, polar(i * 2.3999, r * 0.844, 0.0135 * i))
          g.pipe(
            i % 3 ? earth : silica,
            seed,
            add(seed, polar(i * 2.3999, 0.012, 0.021)),
            0.008,
            4,
            0.003,
          )
        }
    }
  }
}
