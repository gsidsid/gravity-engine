import { type V, Y, Z } from '../../../../vessel/geometry'
import { formedTube, metal } from '../../../../port/metalwork'
import { tile } from '../../../../port/kit'
import { left, X, oak, zinc, bronze, signs, seal, down } from '../../../commons/district'
import type { Terrace } from '../lot'
import { herbs, landing, task, pond, coal, vertical } from './joinery'
import { climate, grove, leaf, pine, cuttings, mix, stem, twig, shade as mass } from './foliage'
import { branchlet, limb } from './limbs'

const shade = metal.enamel(0x427658)
const jade = metal.glass(0x3b7371)
const bloom = metal.grit(0xdb9564)
const cork = metal.grit(0x665548)

// Open growing trays on the guest side of the walk. In cold air they
// get a glazed cloche with an insulated sill instead of outdoor soil.
function stand(s: Terrace, x: number, z: number, w: number) {
  const { d } = s
  const { t, p, ice, box, fine } = d
  if (!ice) herbs(d, x, z, w, 0.823)
  else {
    box(p.frame, x, 0.413, z, w, 0.839, 0.874, fine ? 0.053 : 0)
    box(jade, x, 1.043, z, w - 0.092, 0.506, 0.816, fine ? 0.193 : 0)
    box(p.rib, x, 0.808, z, w + 0.039, 0.119, 0.929)
    if (fine) {
      const n = Math.ceil(w / 0.854)
      for (let j = 0; j <= n; j++) {
        const u = x + (w - 0.21) * (j / n - 0.5)
        t.beam(zinc, [u, 0.844, z - 0.394], [u, 1.29, z - 0.323], 0.047)
        t.beam(zinc, [u, 1.29, z - 0.323], [u, 1.29, z + 0.339], 0.047)
        t.beam(zinc, [u, 1.29, z + 0.339], [u, 0.844, z + 0.396], 0.047)
      }
    }
  }
  if (fine) {
    // Return pipe lies just outside the frame. Each coupling has the
    // necessary straight section for disengaging the tray.
    const a = x - 0.414 * w,
      c = x + 0.414 * w
    const line = z + 0.533
    box(d.iron, x, 0.693, z + 0.364, w - 0.074, 0.089, 0.231)
    task(d, x, 0.651, z + 0.342, w * 0.597)
    formedTube(
      t,
      bronze,
      [
        [a, 0.021, line],
        [a, 0.441, line],
        [c, 0.441, line],
        [c, 0.026, line],
      ],
      0.046,
      0.097,
      7,
    )
    for (const u of [a, c]) {
      box(d.iron, u, 0.076, line, 0.173, 0.166, 0.176)
      box(zinc, u, 0.332, z + 0.441, 0.132, 0.119, 0.321)
      t.pipe(pond, [u, 0.158, line], [u, 0.235, line], 0.078, 9)
    }
  }
}

export function garden(s: Terrace) {
  const { a, r, depth, d, width } = s
  const { t, box, ice, dry, p, mid, fine } = d
  const l = 0.342 - a
  const span = Math.min(14.76, Math.max(5.038, 0.613 * width))
  const end = l + span
  const x = (l + end) * 0.5
  const back = 0.257 - r
  const bedWidth = Math.min(4.19, a - end - 1.166)
  const bed = end + 0.632 + bedWidth * 0.5
  const wall = bed + bedWidth * 0.5 + 1.176
  const edge = a - 5.847
  if (a - bed > 7.6 && edge - wall > 4.64) espalier(s, wall, edge, back + 0.931)
  const reach = Math.min(3.863, depth - 0.922)
  const sill = back + reach
  const height = ice ? 3.276 : dry ? 2.976 : 3.133
  const step = Math.min(0.588, 0.227 * reach)
  const curve: [number, number][] = [
    [back - 0.042, 2.799],
    [back + step, height],
    [sill - step * 1.431, height + 0.044],
    [sill - step * 0.366, height - 0.179],
    [sill, 2.525],
  ]
  const glass = dry ? pond : jade
  if (!mid) {
    t.face(
      [
        [l, 0.024, back],
        [end, 0.024, back],
        [end, 2.87, back],
        [l, 2.87, back],
      ],
      d.shadow,
      [0, 0, -1],
    )
    for (let i = 1; i < curve.length; i++) {
      const [u, h] = curve[i - 1],
        [v, k] = curve[i]
      t.face(
        [
          [l, h, u],
          [end, h, u],
          [end, k, v],
          [l, k, v],
        ],
        i === 2 ? glass : p.shell,
        Y,
      )
    }
    for (const u of [l, end])
      t.face(
        [
          [u, 0.039, back],
          [u, 2.873, back],
          [u, 2.552, sill],
          [u, 0.034, sill],
        ],
        glass,
        u === l ? left : X,
      )
    t.face(
      [
        [l, 0.023, sill],
        [end, 0.023, sill],
        [end, 0.661, sill],
        [l, 0.661, sill],
      ],
      shade,
      Z,
    )
    return
  }
  landing(d, d.deck, l - 0.191, end + 0.214, back - 0.168, sill + 0.427, 0.473)
  box(p.frame, x, 1.421, back + 0.071, span - 0.179, 2.867, 0.243)
  const point = (u: number, i: number, q = 0): V => [u, curve[i][1] + q, curve[i][0]]
  for (let i = 1; i < curve.length; i++) {
    const a = point(l, i - 1),
      b = point(end, i - 1),
      c = point(end, i),
      e = point(l, i)
    t.face([a, b, c, e], i === 1 ? d.trellis : i === 2 && dry ? d.clay : glass, Y)
    t.face(
      [point(l, i - 1, -0.093), point(end, i - 1, -0.093), point(end, i, -0.093), point(l, i, -0.093)],
      i === 1 ? d.iron : p.glass,
      down,
    )
    for (const u of [l, end])
      t.face(
        [point(u, i - 1), point(u, i - 1, -0.093), point(u, i, -0.093), point(u, i)],
        zinc,
        u === l ? left : X,
      )
  }
  const frame = Math.ceil(span / 4.226)
  const origin = l + 0.116
  const pitch = (span - 0.232) / frame
  const z = sill - 0.135
  for (let j = 0; j <= frame; j++) {
    const u = origin + j * pitch
    box(p.trim, u, 1.291, z, 0.152, 2.561, 0.174)
    if (fine) {
      for (let k = 1; k < curve.length; k++)
        t.beam(iTint(dry, k), point(u, k - 1, -0.029), point(u, k, -0.029), 0.194, 0.128)
      box(d.iron, u, 0.156, z, 0.297, 0.283, 0.286, 0.031)
    }
    if (j === frame) continue
    const c = u + pitch * 0.5
    if (ice) {
      if (!j) {
        box(p.glass, c, 1.236, z, pitch - 0.167, 2.463, 0.102)
        const v = z + 0.069
        d.g.sheet(
          tile.door,
          0xbcb7a4,
          [
            [c - 0.678, 2.27, v],
            [c + 0.678, 2.27, v],
            [c + 0.678, 0.038, v],
            [c - 0.678, 0.038, v],
          ],
          Z,
        )
        box(p.rib, c, 0.024, z + 0.149, 1.651, 0.077, 0.436)
      } else box(pond, c, 1.289, z, pitch - 0.168, 2.551, 0.094)
    }
    if (fine) {
      const pots = Math.min(5, Math.floor((pitch - 0.44) / 0.56))
      for (let k = 0; k < pots; k++) {
        const q = u + 0.235 + ((pitch - 0.47) * (k + 0.5)) / pots
        t.pipe(
          d.ice ? zinc : d.clay,
          [q, 1.467, back + 0.379],
          [q, 1.687, back + 0.379],
          0.131,
          7,
          0.194,
        )
        t.pipe(coal, [q, 1.682, back + 0.379], [q, 1.697, back + 0.379], 0.169, 7)
        const root: V = [q, 1.692, back + 0.376]
        cuttings(d, root, (j + k * 0.291) * 2.391, 0.298 + 0.051 * Math.cos(j + k), 2)
      }
    }
  }
  for (const u of [l + 0.049, end - 0.049])
    for (const j of signs) {
      const x = u + j * 0.036
      t.face(
        [[x, 0.019, back], ...curve.map(([z, h]): V => [x, h - 0.036, z]), [x, 0.019, sill]],
        p.glass,
        [j, 0, 0],
      )
    }
  // Coco-fibre grow bench with a second shelf for seedlings and task lamps.
  box(p.rib, x, 0.421, back + 0.471, span - 0.666, 0.855, 0.697)
  box(oak, x, 0.904, back + 0.48, span - 0.514, 0.113, 0.816)
  box(d.trellis, x, 1.433, back + 0.367, span - 0.433, 0.118, 0.488)
  const lamp = sill - 0.293
  box(d.iron, x, 2.514, lamp, span - 0.179, 0.223, 0.351)
  box(p.trim, x, 2.51, sill - 0.019, span + 0.014, 0.177, 0.286)
  task(d, x, 2.409, lamp, Math.min(3.181, span * 0.46))
  if (fine) {
    box(shade, x, 0.435, back + 0.819, span - 0.746, 0.163, 0.031)
    for (const k of signs) {
      t.pipe(
        bronze,
        [l + 0.137, 1.119, back + 0.239 + k * 0.041],
        [end - 0.136, 1.119, back + 0.239 + k * 0.041],
        0.031,
        8,
      )
      box(d.iron, x, 1.076, back + 0.44 + k * 0.211, span - 0.622, 0.257, 0.087)
    }
    t.pipe(zinc, [l + 0.13, 2.445, sill - 0.06], [end - 0.13, 2.445, sill - 0.06], 0.084, 10)
    box(seal, x, 0.076, back + 0.839, span - 0.671, 0.121, 0.116)
  }
  stand(s, bed, back + 0.678, bedWidth)
  if (depth > 6) {
    const q = r - 0.951
    const w = Math.min(4.47, span * (a <= 7 ? 0.652 : 0.393))
    stand(s, l + w * 0.5 + 0.532, q, w)
    if (span > 9.473) stand(s, end - w * 0.5 - 0.57, q, w)
    if (a - end > 3.17) grove(d, a - 1.69, r - 1.31, true)
  }
  if (a - bed > 7.6) {
    stand(s, a - 2.643, back + 1.313, 3.839)
  }
}
const iTint = (dry: boolean, k: number) => (dry && k % 2 ? bronze : zinc)

// A two-wire fruit wall follows the irrigation line on long south-
// facing terraces. A thin rain hood rises to clear the trained branches.
function espalier(s: Terrace, l: number, r: number, z: number) {
  const { d } = s
  const { box, t, p, fine, ice } = d
  const w = r - l,
    x = (r + l) * 0.5
  const theme = climate(d)
  const heights = [1.374, 2.147]
  const pane = (h: number): V[] => [
    [l, 2.684 + h, z - 0.629],
    [r, 2.684 + h, z - 0.629],
    [r, 2.973 + h, z + 0.698],
    [l, 2.973 + h, z + 0.698],
  ]
  t.face(pane(0), ice ? p.shell : pond, Y)
  if (!d.mid) {
    box(d.clay, x, 0.246, z, w, 0.492, 0.84)
    for (const side of signs) {
      const u = x + side * (w * 0.5 - 0.117)
      t.face(
        [
          [u - 0.086, 0.434, z],
          [u + 0.086, 0.434, z],
          [u + 0.086, 2.842, z],
          [u - 0.086, 2.842, z],
        ],
        d.iron,
        Z,
      )
    }
    for (const h of heights)
      t.face(
        [
          [l, h - 0.071, z],
          [r, h - 0.088, z],
          [r, h + 0.368, z],
          [l, h + 0.287, z],
        ],
        pine,
        Z,
      )
    return
  }
  box(d.concrete, x, 0.247, z, w, 0.512, 0.853, fine ? 0.06 : 0)
  box(coal, x, 0.512, z, w - 0.161, 0.059, 0.682)
  t.face(pane(-0.064), d.iron, down)
  box(p.trim, x, 2.927, z + 0.668, w + 0.035, 0.146, 0.118)
  box(d.trellis, x, 2.659, z - 0.602, w + 0.034, 0.087, 0.109)
  for (const k of signs) {
    const u = x + k * (w * 0.5 - 0.118)
    box(d.trellis, u, 1.615, z, 0.142, 2.369, 0.171)
    t.beam(zinc, [u, 2.644, z - 0.634], [u, 2.909, z + 0.702], 0.132, 0.278)
    if (!fine) continue
    box(d.iron, u, 0.605, z, 0.243, 0.216, 0.265, 0.03)
    t.beam(bronze, [u, 2.247, z], [u, 2.883, z + 0.617], 0.074)
  }
  for (const h of heights) t.beam(zinc, [l, h, z - 0.065], [r, h, z - 0.065], 0.036)
  box(d.iron, x, 2.838, z + 0.406, w - 0.18, 0.115, 0.178)
  task(d, x, 2.788, z + 0.406, Math.min(5.676, w * 0.916))
  if (ice) box(pond, x, 1.63, z + 0.4, w - 0.112, 2.237, 0.144)
  const count = Math.floor((w - 0.426) / 1.455)
  for (let i = 0; i < count; i++) {
    const u = l + 0.213 + ((i + 0.5) * (w - 0.426)) / count
    const key = 2.394 * i + 0.374 * d.role
    if (!fine) {
      t.beam(cork, [u, 0.51, z], [u, 2.167, z], 0.092)
      for (const h of heights)
        for (const k of signs) {
          const heel: V = [u, h, z],
            end: V = [u + k * 0.681, h, z]
          twig(d, cork, heel, end, 0.034)
          for (let j = 0; j < 3; j++) {
            const a = key + k * 1.13 + j * 2.391
            const bud = mix(heel, end, 0.149 + 0.338 * j)
            const tip: V = [
              bud[0] + k * (0.167 + 0.081 * Math.cos(a)),
              h + 0.321 + 0.054 * Math.sin(a),
              z + (j === 1 ? -0.178 : 0.142),
            ]
            branchlet(
              d.g,
              theme,
              bud,
              tip,
              0.169,
              0.65 * k + 0.31 * Math.sin(a * 2.17),
              1 + ((i + j) % 4),
              0,
            )
          }
        }
      continue
    }

    // Espalier. Two bends in the leader, then the trained cordons fan
    // out onto the wires. Each wire tie lands on a real length of branch.
    const heel: V = [u - 0.071 * Math.sin(key), 0.529, z + 0.047]
    const low: V = [u + 0.084 * Math.cos(key), heights[0] - 0.247, z + 0.019]
    const high: V = [u + 0.053 * Math.sin(key * 2.21), heights[1] - 0.217, z + 0.014]
    const bud: V = [u + 0.064 * Math.cos(key + 0.536), 2.422, z - 0.013]
    limb(d.g, theme, [heel, low, high, bud], [0.058, 0.039, 0.024, 0.007], 5, key)
    branchlet(d.g, theme, bud, [bud[0] + 0.097, 2.531, z + 0.017], 0.064, 0.31, 4, 0.026)
    const young = metal.grit(ice ? 0x736a4a : 0x77753e)
    for (const [branch, h] of heights.entries()) {
      const trunk = branch ? high : low
      for (const k of signs) {
        const phase = key + branch * 2.118 + k * 1.265
        const elbow: V = [u + k * 0.235, h - 0.014, z + 0.032]
        const tip: V = [
          u + k * (0.69 + 0.044 * Math.cos(phase)),
          h + 0.031 * Math.cos(phase * 2.371),
          z + 0.007,
        ]
        stem(d, cork, [trunk, elbow, tip], [0.023, 0.019, 0], 4)
        const clip = mix(elbow, tip, 0.569)
        twig(d, bronze, [clip[0], h, z - 0.065], clip, 0.013)

        // Fruit spurs point alternately through and out of the trellis.
        // Changes in light alter habit and growth, not the wire spacing.
        for (let j = 0; j < 3; j++) {
          const a = phase + j * 2.317
          const root = j === 0 ? mix(trunk, elbow, 0.754) : mix(elbow, tip, j === 1 ? 0.294 : 0.785)
          const spur: V = [
            root[0] + k * (0.079 + 0.055 * Math.cos(a)),
            root[1] + 0.148 + 0.071 * Math.sin(a * 1.731),
            root[2] + (j === 1 ? -0.104 : 0.101) + 0.031 * Math.cos(1.86 * a),
          ]
          twig(d, young, root, spur, 0.013)
          // Upright extension, side growth and a single rolled leaf. The
          // outward fork stops short of the winter screen at z + 0.4.
          const cap: V = [
            spur[0] + k * 0.121,
            spur[1] + 0.121 + 0.037 * Math.cos(a),
            spur[2] + 0.079 * Math.sin(a),
          ]
          const side: V = [spur[0] - k * 0.112, spur[1] + 0.031, spur[2] + (j === 1 ? -0.104 : 0.078)]
          branchlet(d.g, theme, spur, cap, 0.094, 0.816 * Math.cos(1.21 * a), 2 + branch + j, 0.037)
          branchlet(d.g, theme, mix(root, spur, 0.564), side, 0.081, -0.729 * k, 1 + branch, 0.028)
          leaf(
            d,
            mix(root, spur, 0.311),
            a,
            ice ? 0.082 : 0.127,
            -0.033,
            0.025,
            0.043,
            mass(d, 4 * i + j + branch),
            0,
          )
        }
        if ((i + k + branch) % 3 === 0) continue
        const stalk = mix(elbow, tip, 0.341 + 0.187 * Math.cos(phase))
        const fruit: V = [stalk[0] + 0.053 * Math.cos(phase), stalk[1] - 0.178, stalk[2] + 0.092]
        twig(d, young, stalk, fruit, 0.007)
        const blush = ice
          ? metal.grit(0xc35e48)
          : d.dry
            ? bloom
            : i % 2
              ? metal.grit(0xe8b853)
              : metal.grit(0xc45d3e)
        t.turn(
          blush,
          fruit,
          [
            [-0.058, 0],
            [-0.041, 0.051],
            [0.009, 0.064],
            [0.048, 0.052],
            [0.062, 0.024],
            [0.049, 0],
          ],
          7,
          vertical,
        )
      }
    }
    // Low companion planting softens the edge of the long watering bed.
    const root: V = [u + 0.279, 0.535, z + 0.124]
    for (const k of signs) {
      const end: V = [
        root[0] + k * 0.193,
        0.603 + 0.042 * Math.sin(key + k),
        root[2] + 0.097 * Math.cos(k + key),
      ]
      branchlet(d.g, theme, root, end, 0.082, 0.44 * k, 1 + (i % 3), 0.072)
    }
    leaf(d, root, key, 0.163, 0.073, 0.036, 0.094, mass(d, i), 0)
  }
}
