import type { Terrace } from '../lot'
import { bronze, cool, milk, moss, seal, signs, zinc, Y } from '../../../commons/district'
import { metal, formedTube } from '../../../../port/metalwork'
import { type V, along } from '../../../../vessel/geometry'
import { sweep } from '../../../terminal/profiles'
import { amber, aqua, ash, cheek, hood, placard, slab, slate, verdigris, vertical } from './fittings'
import { foliage, internode, spray, tree } from './grove'
import { leaf } from '../living/foliage'
export { orrery } from './orrery'

const sandstone = metal.grit(0x936652)
const stem = metal.grit(0x556437)
const pollen = metal.grit(0xb18235)
const flower = [0xe2dab0, 0xbc7747, 0xb8b0c5].map(metal.grit)

// The sheltered collection carries broad, paired leaves and pale blooms.
// Windward beds are shorter and woody. Successive pairs turn a quarter
// revolution around the stem, sharing each node and shading the soil.
function specimen(s: Terrace, root: V, height: number, angle: number, open: boolean, bloom: boolean) {
  const { d } = s
  const [x, y, z] = root
  const ink = foliage(s)
  const lean = open ? 0.156 : 0.092
  const tip: V = [x + lean * Math.sin(angle), y + height, z + 0.087 * Math.cos(angle)]
  if (!d.fine) {
    for (let i = 0; i < 5; i++) {
      const rise = height * (i === 0 ? 1 : 0.21 + i * 0.113)
      leaf(
        d,
        root,
        angle + 2.39996 * i,
        i === 0 ? 0.171 : 0.399,
        rise,
        0.183,
        0.213,
        ink[1 + (i % 3)],
        0,
      )
    }
    return
  }
  const length = Math.hypot(tip[0] - x, height, tip[2] - z)
  d.t.turn(
    stem,
    root,
    [
      [0, 0.012],
      [length, 0.004],
    ],
    4,
    along(root, tip),
  )
  // Young lateral shoots spread between the rooted rows. Their tips
  // roll back down over the lip while the leading blades turn upright.
  for (let j = 0; j < 8; j++) {
    const a = angle + j * 2.39996
    const reach = 0.253 + 0.116 * Math.sin(2.705 * a) + 0.033
    const rise = 0.104 + 0.097 * Math.sin(1.612 * a)
    leaf(d, root, a, reach, rise, open ? 0.038 : 0.066, 0.133, ink[1 + (j % 2)], j % 2)
  }
  for (let j = 0; j < 6; j++) {
    const k = j / 6
    const node = internode(root, tip, 0.106 + k * 0.961)
    for (const side of signs) {
      const a = angle + 1.532 * j + (side < 0 ? Math.PI : 0) + 0.116 * Math.cos(angle * 1.72 + side * j)
      const len = (0.331 - k * 0.156) * (0.847 + 0.133 * Math.cos(a * 1.933))
      const rise = (open ? 0.061 : 0.039) + 0.091 * k + 0.052 * Math.sin(a)
      leaf(
        d,
        node,
        a,
        len,
        rise,
        len * (open ? 0.164 : 0.281),
        0.106 - k * 0.048,
        ink[1 + Math.floor(k * 2) + (side > 0 ? 1 : 0)],
        j === 0 || j === 5 ? 0 : 1,
      )
    }
  }
  if (!bloom) {
    for (let j = 0; j < 4; j++) leaf(d, tip, angle + j * 1.571, 0.089, 0.131, 0.037, 0.026, ink[3], 0)
    return
  }
  const petal = flower[d.ice ? 2 : d.dry ? 1 : 0]
  for (let i = 0; i < 5; i++) {
    const a = angle + Math.PI * 0.4 * i
    leaf(d, tip, a, 0.071, 0.026 + 0.011 * Math.cos(2.1 * a), 0.034, 0.013, petal, 1)
  }
  d.t.pipe(pollen, tip, [tip[0], tip[1] + 0.036, tip[2]], 0.017, 6, 0.021)
}

function plants(s: Terrace, x: number, z: number, w: number, theme: number) {
  const { d } = s,
    { t, box, fine } = d
  const n = Math.min(14, Math.ceil(w / 0.56))
  const trough = d.ice ? d.p.rib : sandstone
  slab(s, slate, x, 0.067, z, w - 0.149, 0.134, 0.778, 0.215)
  // A water reservoir is set in from the ends of the folded ceramic
  // vessel. The dark top separates the soil from the outward-turned rim.
  slab(s, trough, x, 0.435, z, w, 0.661, 0.941, 0.227, 0, 0.053)
  slab(s, d.iron, x, 0.761, z, w - 0.137, 0.073, 0.804, 0.196)
  if (fine)
    for (const k of signs) {
      box(bronze, x, 0.189, z + k * 0.465, w - 0.441, 0.069, 0.051)
      slab(s, ash, x, 0.764, z + k * 0.421, w - 0.263, 0.081, 0.112, 0.047)
      box(amber, x, 0.71, z + k * 0.466, w - 0.57, 0.012, 0.011)
    }
  for (let j = 0; j < n; j++) {
    const u = x + ((j + 0.5) / n - 0.5) * (w - 0.384)
    const angle = j * 2.39996 + theme
    const height =
      0.331 + (theme ? 0.181 : 0.253) * (1 + Math.sin(angle * 0.336)) + 0.048 * Math.cos(3.47 * angle)
    const v = z + 0.129 * Math.cos(angle)
    specimen(s, [u, 0.793, v], height, angle, theme > 0, (j + theme) % 5 < 2)
    if (fine && j % 3 === 1) {
      const u0 = u - 0.113
      t.beam(zinc, [u0, 0.787, z + 0.334], [u0, 1.078, z + 0.47], 0.026, 0.035)
      box(milk, u0, 1.066, z + 0.467, 0.198, 0.111, 0.028)
      d.flat(slate, u0, 1.074, z + 0.482, 0.158, 0.029)
    }
  }
}

export function herbarium(s: Terrace) {
  const { a, r, d } = s,
    { t, box, fine, mid } = d
  const back = -Math.min(r - 0.292, 2.779),
    lip = back + Math.min(3.054, r + 0.41)
  const left = -a + 0.286,
    end = Math.min(left + 12.542, a * 0.146)
  const m = (left + end) / 2
  const y = d.ice ? 3.527 : 3.394
  const frames: [number, number, number][] = [
    [back - 0.169, 2.816, 0.009],
    [back + 0.655, y, 0.127],
    [lip - 0.626, y - 0.211, 0.177],
    [lip, 2.583, 0.428],
  ]
  for (const x of [left + 0.514, end - 0.514]) cheek(s, d.iron, x, 3.199, back, 0.267)
  if (!mid) {
    for (let j = 1; j < frames.length; j++) {
      const [a0, y0, c0] = frames[j - 1],
        [a1, y1, c1] = frames[j]
      t.face(
        [
          [left + c0, y0, a0],
          [end - c0, y0, a0],
          [end - c1, y1, a1],
          [left + c1, y1, a1],
        ],
        j === 2 ? aqua : verdigris,
        Y,
      )
    }
    d.flat(moss, m, 0.625, back + 0.682, end - left - 0.772, 1.238)
    d.flat(d.p.rib, (a + end) * 0.5, 0.489, back + 0.617, a - end - 0.731, 0.978)
    return
  }
  sweep(
    d.g,
    frames.map(([z, h, c]) => [
      [left + c, h, z],
      [end - c, h, z],
      [end - c, h + 0.111, z],
      [left + c, h + 0.111, z],
    ]),
    [d.p.glass, zinc, aqua, d.p.frame],
    slate,
  )
  for (const x of [left + 0.514, end - 0.514]) {
    box(d.p.frame, x, 1.333, lip - 0.17, 0.11, 2.666, 0.137)
    t.beam(zinc, [x, 2.613, back], [x, 2.6, lip - 0.15], 0.127, 0.119)
    if (fine) {
      t.beam(d.p.frame, [x, 1.639, back], [x, y + 0.132, back + 0.65], 0.087, 0.091)
      t.beam(d.iron, [x, 2.608, lip - 0.193], [x, y - 0.21, lip - 0.624], 0.087, 0.077)
      box(d.p.glass, x, 1.544, (back + lip) * 0.5, 0.06, 2.13, lip - back - 0.327)
    }
  }
  const plantsW = end - left - 1.521
  const rail = back + 0.933
  plants(s, m, rail, plantsW, 0)
  hood(s, m, 2.65, back + 0.231, Math.min(3.141, plantsW * 0.697), cool)
  box(d.iron, m, 2.686, back + 0.209, end - left - 0.909, 0.109, 0.131)
  // Long teaching table with a service sink and the specimen counter at
  // opposite ends. The face strip is open to the full length of the class.
  const lead = end + 1.017
  const w = Math.min(4.997, a - lead - 0.411)
  const x = lead + w * 0.5
  for (const k of signs) {
    const a = x + k * (w / 2 - 0.193)
    t.beam(d.p.frame, [a + k * 0.111, 0.023, rail - 0.313], [a, 0.78, rail - 0.191], 0.086, 0.092)
    t.beam(d.p.frame, [a + k * 0.104, 0.023, rail + 0.318], [a, 0.78, rail + 0.177], 0.086, 0.092)
    box(zinc, a + k * 0.113, 0.038, rail, 0.147, 0.076, 0.778)
  }
  box(d.p.frame, x, 0.681, rail, w - 0.242, 0.157, 0.671)
  box(d.iron, x, 0.263, rail, w - 0.157, 0.054, 0.492)
  slab(s, ash, x, 0.806, rail, w, 0.089, 0.904, 0.106, 0, 0.018)
  const rem = a - lead - w
  if (rem > 4.221) {
    const leave = rem > 6.274 ? 2.831 : 0
    plants(s, a - rem * 0.5 + 0.236 - leave / 2, rail, rem - 1.667 - leave, 1)
    if (leave) tree(s, a - 1.338, rail + 0.176, 1.164, 0.843)
  }
  if (!fine) return
  slab(s, d.p.rib, lead + 0.54, 0.476, rail, 0.687, 0.385, 0.431, 0.083)
  placard(s, 'FIELD CLASS', x, 0.627, rail + 0.347, Math.min(w - 0.2, 1.789), amber)
  for (let j = 0; j <= 6; j++) {
    const a = left + 0.584 + ((end - left - 1.168) * j) / 6
    for (let k = 1; k < frames.length; k++) {
      const [z, h] = frames[k - 1],
        [z1, h1] = frames[k]
      t.beam(d.trellis, [a, h + 0.112, z], [a, h1 + 0.112, z1], 0.034, 0.064)
    }
  }
  const sink = lead + 0.588
  box(zinc, sink, 0.861, rail, 0.808, 0.047, 0.607, 0.021)
  box(aqua, sink, 0.881, rail, 0.643, 0.021, 0.459)
  formedTube(
    t,
    bronze,
    [
      [sink, 0.847, rail - 0.354],
      [sink, 1.247, rail - 0.354],
      [sink, 1.247, rail],
      [sink, 1.17, rail],
    ],
    0.021,
    0.061,
    7,
  )
  for (let j = 0; j < Math.min(5, Math.floor((w - 1.217) / 0.493)); j++) {
    const u = lead + 1.36 + j * 0.497
    t.turn(
      sandstone,
      [u, 0.847, rail],
      [
        [0, 0],
        [0, 0.106],
        [0.207, 0.143],
        [0.239, 0.137],
        [0.239, 0.108],
        [0.194, 0.093],
        [0.194, 0],
      ],
      10,
      vertical,
    )
    t.pipe(seal, [u, 1.045, rail], [u, 1.052, rail], 0.103, 8)
    spray(s, [u, 1.051, rail], 0.174, 0.192 + 0.051 * Math.sin(j * 2.39996), j * 2.39996, 6)
  }
}
