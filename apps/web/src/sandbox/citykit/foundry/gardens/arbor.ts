// Epiphyte walk through an old Alpine water crossing. The concrete
// barrel is open between the dressed stone face and a dry service rib.
// A copper bypass over the spring points feeds the five hanging baskets.
import { Y, Z, add, mul, cross, tau, type V, type Coating } from '../../../vessel/geometry'
import { metal, formedTube, gland } from '../../../port/metalwork'
import { type Bed, up, out, sides, earth, blade, polar, shade } from './botany.ts'
import { basket } from './epiphytes.ts'
import { surface } from './tissue.ts'
import { mistPorts, emitter, rail } from './misters.ts'
import { cast, basalt, slag } from '../mineral.ts'
import { socketHead, bezier, strand } from '../form.ts'
import { scuff, weep } from '../wear.ts'
import {
  iron,
  pipe,
  zinc,
  cloth,
  brass,
  facingBack,
  dull,
  gasket,
  lip,
  left,
  boltGrid,
} from './marsh.ts'

const spring = 1.849
const copper = metal.turned(0x795b41)
const verdigris = metal.enamel(0x435148)
const gunmetal = metal.carbon(0x343938)
const girder = metal.satin(0x484942)
const lichen = metal.grit(0x545d46)
const chalk = metal.grit(0x737269)
const ironstone = metal.grit(0x464941)
const oxblood = metal.enamel(0x753d31)
const glass = metal.glass(0x2f4142)
const sodium = metal.optic(0xc59a68)
const cork = metal.grit(0x524239)
const at = (a: number, r: number, z: number): V => [r * Math.cos(a), spring + r * Math.sin(a), z]

// Roll the section around its actual spring centre. Narrow collars and the
// secondary chase follow the same bend, including the flanges at both feet.
function arch(
  b: Bed,
  stock: Coating,
  z: number,
  radius: number,
  thickness: number,
  a = 0,
  end = Math.PI,
) {
  const g = b.g
  const bend = surface(g, false, true)
  const count = Math.max(2, Math.ceil((end - a) * (b.fine ? 20 : 9)))
  const n = b.fine ? 12 : 6
  const caps: { points: V[]; toward: V }[] = []
  for (let j = 0; j <= count; j++) {
    const t = a + ((end - a) * j) / count
    const p = at(t, radius, z)
    const radial: V = [Math.cos(t), Math.sin(t), 0]
    const ring = Array.from({ length: n }, (_, i): [V, Coating] => {
      const u = (tau * i) / n
      return [add(p, add(mul(Z, Math.cos(u) * thickness), mul(radial, Math.sin(u) * thickness))), stock]
    })
    bend.row(ring)
    if (j === 0 || j === count)
      caps.push({
        points: ring.map(([q]) => q),
        toward: mul([-Math.sin(t), Math.cos(t), 0], j ? 1 : -1),
      })
  }
  bend.finish()
  for (const cap of caps) g.face(cap.points, stock, cap.toward)
}

// Individual tapered voussoirs leave an open recessed joint at every
// arris. The steel liner and the two plates replacing a damaged sector
// close the back of those joints and keep both ends under compression.
function barrel(b: Bed) {
  const { g, fine } = b
  arch(b, gunmetal, 0.847, 2.367, 0.164)
  arch(b, pipe, -1.077, rail, 0.134)
  arch(b, iron, -1.064, 2.532, 0.061, -0.023, Math.PI + 0.023)
  arch(b, copper, 1.287, 2.423, 0.047)
  arch(b, verdigris, -1.201, 2.286, 0.047, -0.06, Math.PI + 0.06)
  const count = 13,
    step = Math.PI / count
  for (let i = 0; i < count; i++) {
    const angle = (i + 0.5) * step
    const radial: V = [Math.cos(angle), Math.sin(angle), 0]
    const tangent = cross(Z, radial)
    const r = 2.593 + 0.013 * Math.cos(i * 2.87),
      h = i === 6 ? 0.454 : 0.342 + 0.039 * Math.cos(i * 0.722)
    const flat = 2 * r * Math.tan(step / 2) - 0.012
    const batter = h * Math.tan(step / 2)
    const face = 1.217 + 0.023 * Math.cos(i * 1.117) + (i === 6 ? 0.069 : 0)
    const center = at(angle, r - h * 0.5, face)
    if (i === 2 || i === 3) {
      const p = add(center, [0, 0, -0.172])
      g.box(verdigris, p, [h, 0.512, 0.341], 0.019, [radial, tangent, Z])
      for (const s of sides) {
        const q = add(p, mul(tangent, 0.149 * s))
        g.box(girder, q, [h + 0.033, 0.113, 0.492], 0.011, [radial, tangent, Z])
        if (fine)
          for (const j of sides)
            socketHead(g, add(add(q, mul(radial, j * 0.123)), [0, 0, 0.246]), Z, 0.014)
      }
      g.box(gasket, center, [0.223, 0.21, 0.051], 0.006, [radial, tangent, Z])
    } else {
      const stone = shade(
        i === 6 ? ironstone : i % 5 === 0 ? slag : chalk,
        0.756 + 0.246 * Math.cos(i * 2.788),
      )
      cast(g, stone, center, [Z, tangent, mul(radial, -1)], flat, h, 0.409, fine, {
        ties: [i % 2 === 0 ? 2 : 1, 1],
        lot: 266 + i,
        batter: [batter, batter],
      })
    }
    const shoe = at(angle, 2.407, 1.256)
    if (i !== 6) {
      g.box(iron, shoe, [0.138, 0.061, 0.179], fine ? 0.007 : 0, [radial, tangent, Z])
      if (fine) socketHead(g, add(shoe, [0, 0, 0.0895]), Z, 0.013)
    }
    const rear = at(angle, 2.449, -1.079)
    g.box(i % 3 === 0 ? verdigris : gunmetal, rear, [0.348, 0.109, 0.319], 0.014, [radial, tangent, Z])
    if (fine) {
      for (const s of sides)
        socketHead(g, add(add(rear, mul(radial, 0.104 * s)), [0, 0, -0.1595]), facingBack[0], 0.017)
      arch(b, iron, -1.077, rail, 0.143, angle - 0.037, angle + 0.037)
    }
  }
  // Longitudinal plenum rails, split between the rear barrel and the
  // old wall. The upper two support a removable steel gutter lining.
  for (const a of [0.281, 0.579, 1.073, 1.446, 1.704, 2.363, 2.815]) {
    g.pipe(girder, at(a, 2.443, -1.292), at(a, 2.443, 1.053), 0.068, fine ? 13 : 7)
    if (fine) for (const s of sides) gland(g, at(a, 2.443, 0.777 * s - 0.113), Z, 0.066, 13)
  }
  g.box(verdigris, [0, 4.226, -0.047], [0.713, 0.112, 2.233], 0.018)
  g.box(gasket, [0, 4.287, -0.102], [0.518, 0.027, 2.102], 0.011)
  for (const s of sides) {
    g.box(iron, [s * 0.276, 4.356, -0.097], [0.073, 0.18, 2.158], 0.009)
    const a = s === 1 ? 0.216 : Math.PI - 0.216
    g.beam(pipe, at(a, 2.403, -1.188), at(a + 0.275 * s, 2.403, 0.886), 0.105, 0.104, 0.009)
  }
}

// The western buttress contains a discharge gate. Across the walk the
// lighter spring is shored on two independently anchored steel rakers.
function abutment(b: Bed, s: number) {
  const { g, fine } = b
  const x = s * rail
  const p: V = [s * 2.21, 0, -0.045]
  g.loft(
    gunmetal,
    [
      [0, 0.517, 1.322, 0.168],
      [0.104, 0.578, 1.417, 0.161],
      [0.193, 0.548, 1.414, 0.134],
    ],
    p,
    up,
  )
  g.loft(
    basalt,
    [
      [0.13, 0.544, 1.379, 0.134],
      [0.27, 0.653, 1.448, 0.163],
      [0.563, 0.611, 1.361, 0.133],
      [0.672, 0.537, 1.288, 0.105],
    ],
    p,
    up,
  )
  g.loft(
    verdigris,
    [
      [0.499, 0.623, 1.367, 0.133],
      [0.64, 0.61, 1.341, 0.122],
      [0.718, 0.593, 1.307, 0.101],
    ],
    p,
    up,
  )
  g.loft(
    earth,
    [
      [0.661, 0.547, 1.162, 0.087],
      [0.753, 0.493, 1.129, 0.077],
    ],
    p,
    up,
  )
  g.box(iron, [x, 0.387, -1.343], [0.329, 0.343, 0.268], 0.023)
  const front: V = [s * 2.229, 1.029, 1.398]
  if (s === -1) {
    cast(g, ironstone, front, out, 1.16, 1.699, 0.687, fine, {
      ties: [2, 2],
      lot: 811,
      batter: [0.173, 0.187],
    })
    cast(g, slag, [-2.753, 1.14, 0.259], left, 1.877, 1.459, 0.409, fine, {
      ties: [2, 2],
      lot: 881,
      batter: [0.571, 0.133],
    })
  } else {
    cast(g, basalt, [2.169, 0.463, 1.407], out, 1.307, 0.591, 0.342, fine, {
      ties: [2, 1],
      lot: 77,
      batter: [0.129, 0.126],
    })
    const pin: V = [x, 1.019, 0.956]
    g.loft(
      iron,
      [
        [0.581, 0.311, 0.28, 0.034],
        [0.848, 0.309, 0.283, 0.044],
        [1.407, 0.186, 0.217, 0.031],
        [1.826, 0.2, 0.193, 0.021],
      ],
      [x, 0, 0.963],
      up,
    )
    g.box(verdigris, pin, [0.587, 0.239, 0.58], 0.033)
    g.beam(iron, [1.784, 0.618, 0.701], [2.294, 1.739, 0.899], 0.199, 0.197, 0.013)
    g.beam(iron, [2.527, 0.648, 0.193], [2.467, 1.611, 0.993], 0.157, 0.148, 0.011)
  }
  const seat: V = [x, spring - 0.067, 1.024]
  g.box(gunmetal, seat, [0.629, 0.226, 0.697], 0.029)
  g.box(girder, add(seat, [0, 0.088, 0]), [0.697, 0.129, 0.743], 0.013)
  const rear: V = [x, 0, -1.082]
  g.turn(
    girder,
    rear,
    [
      [0.516, 0],
      [0.519, 0.246],
      [0.825, 0.251],
      [0.927, 0.162],
      [1.689, 0.154],
      [1.737, 0.213],
      [1.907, 0.212],
      [1.907, 0],
    ],
    fine ? 21 : 8,
    up,
  )
  g.band(gunmetal, rear, 0.924, 1.433, 0.188, 0.144, 0.008, fine ? 19 : 8, up)
  g.band(brass, rear, 0.803, 0.864, 0.264, 0.194, 0.006, fine ? 21 : 8, up)
  g.beam(gunmetal, [x, 0.635, -0.193], [x, 1.719, -1.069], 0.131, 0.157, 0.009)
  g.beam(iron, [x, 1.743, -1.07], add(seat, [0, -0.074, 0]), 0.194, 0.173, 0.019)
  if (fine) {
    for (const t of sides) {
      const p = add(seat, [0.236 * t, 0.151, 0.246])
      socketHead(g, p, Y, 0.024)
    }
    for (let i = 0; i < 8; i++) {
      const a = (tau * i) / 8
      socketHead(g, add(rear, polar(a, 0.213, 0.864)), Y, 0.014)
    }
  }
  for (let i = 0; i < (fine ? 11 : 6); i++) {
    const a = i * 2.391 + s * 4.43
    const q = add(p, [0.209 * Math.cos(a) - 0.127 * s, 0.731, 0.599 * Math.sin(a)])
    for (let j = 0; j < (fine ? 11 : 6); j++) {
      const u = a + j * 2.399963
      blade(
        b,
        b.leaves[((i + j) % 3) + 1],
        b.leaves[0],
        q,
        u,
        0.253 + 0.117 * Math.cos(j * 3.261 + a),
        0.158 + 0.253 * Math.sin(u + a),
        0.102,
        0.063,
        0.428,
        fine && j % 3 === 2,
      )
    }
  }
}

function hangers(b: Bed) {
  const { g, fine } = b
  const plants = [
    [-1.645, 0.537, 2.296],
    [-1.517, -0.773, 2.124],
    [-0.238, -0.117, 2.929],
    [1.216, 0.633, 2.718],
    [1.784, -0.657, 2.069],
  ]
  for (const [i, [x, z, base]] of plants.entries()) {
    const a = Math.acos(x / rail)
    const y = at(a, rail, z)[1]
    const bolt: V = [x, y, z]
    g.box(girder, [x, y, -0.093], [0.124, 0.121, 2.344], 0.013)
    g.box(verdigris, bolt, [0.221, 0.19, 0.226], 0.026)
    g.box(iron, add(bolt, [0, -0.073, 0]), [0.298, 0.068, 0.323], 0.011)
    const port = add(bolt, [x < 0 ? 0.179 : -0.179, 0, 0])
    g.box(girder, port, [0.169, 0.137, 0.159], 0.008)
    emitter(b, add(port, [0, -0.051, 0]))
    basket(b, x, z, base, y, i + 1)
    if (!fine) continue
    socketHead(g, add(bolt, [0, 0.095, 0]), Y, 0.026)
    for (const s of sides) {
      const angle = add(bolt, [0.083 * s, -0.098, 0.149])
      g.box(iron, angle, [0.055, 0.091, 0.065], 0.006)
      socketHead(g, add(angle, [0, 0, 0.0325]), Z, 0.013)
    }
  }
}

export function orchids(b: Bed) {
  barrel(b)
  for (const s of sides) abutment(b, s)
  hangers(b)
  mistPorts(b, -1.195)
  gate(b)
  returnTrap(b)
  colonists(b)
}

// Service gate and dry-side rising spindle. A removable wheel drives
// the exposed threaded rod to isolate the bypass at walkway level.
function gate(b: Bed) {
  const { g, fine } = b,
    n = fine ? 22 : 8
  const p: V = [-2.223, 0.997, 1.394]
  g.box(gunmetal, p, [0.721, 1.169, 0.139], 0.031)
  const apron = add(p, [0, 0.014, 0.067])
  g.box(verdigris, apron, [0.573, 1.044, 0.069], 0.023)
  const slip = add(apron, [0, -0.064, 0.034])
  g.box(gasket, slip, [0.352, 0.768, 0.051], 0.016)
  g.box(girder, add(slip, [0, -0.193, 0.028]), [0.276, 0.351, 0.037], 0.011)
  for (const s of sides) {
    const guide = add(slip, [s * 0.226, 0.004, 0.018])
    g.box(iron, guide, [0.077, 0.914, 0.093], 0.009)
    g.box(pipe, add(slip, [0, 0.339 * s, 0.043]), [0.631, 0.104, 0.105], 0.011)
    if (!fine) continue
    for (const t of sides) socketHead(g, add(slip, [t * 0.263, 0.339 * s, 0.0955]), Z, 0.017)
  }
  const crank = add(apron, [0, 0.163, 0.098])
  g.band(iron, crank, -0.121, 0.027, 0.079, 0, 0.011, n, out)
  g.band(oxblood, crank, -0.027, 0.022, 0.233, 0.201, 0.009, n, out)
  g.band(brass, crank, 0.009, 0.036, 0.048, 0, 0.006, 8, out)
  for (let i = 0; i < 4; i++) {
    const a = (tau * i) / 4 + 0.271
    const at = add(crank, [0.221 * Math.cos(a), 0.221 * Math.sin(a), -0.004])
    g.pipe(iron, crank, at, 0.017, 7)
  }
  const threaded = add(slip, [0, -0.146, 0.064])
  g.band(dull, threaded, -0.19, 0.371, 0.026, 0, 0.003, n, up)
  g.box(iron, add(threaded, [0, 0.068, -0.029]), [0.179, 0.131, 0.093], 0.009)
  const control = add(p, [0.008, 0.566, 0.072])
  g.box(iron, control, [0.399, 0.123, 0.076], 0.009)
  g.box(glass, add(control, [0, 0, 0.039]), [0.282, 0.067, 0.031], 0.004)
  for (let j = -2; j <= 2; j++)
    g.box(j === -1 ? sodium : zinc, add(control, [0.048 * j, 0, 0.055]), [0.029, 0.032, 0.009], 0.003)
  if (!fine) return
  socketHead(g, add(crank, [0, 0, 0.036]), Z, 0.018)
  for (let i = 0; i < 8; i++) {
    const h = 0.135 + i * 0.019
    g.band(copper, threaded, h, h + 0.011, 0.036, 0.018, 0.002, 9, up)
  }
  boltGrid(b, add(apron, [0, 0, 0.0345]), out, 0.478, 0.939, 0.016)
  for (const s of sides) {
    const p = add(apron, [s * 0.238, 0.466, 0.0345])
    weep(g, p, [0.007 * s, -0.217, 0], Z, 0.024, 106 + s)
  }
  scuff(g, add(slip, [-0.119, -0.173, 0.0465]), add(slip, [-0.059, -0.123, 0.0465]), Z, 0.006, 476)
}

// Drain return beneath the east spring. Paired branch unions and a
// removable copper trap form a visible run to the rear valve boxes.
function returnTrap(b: Bed) {
  const { g, fine } = b,
    n = fine ? 19 : 8
  const trap: V = [2.432, 1.017, 1.326]
  g.turn(
    lip,
    trap,
    [
      [-0.419, 0],
      [-0.402, 0.117],
      [-0.227, 0.13],
      [-0.172, 0.173],
      [0.332, 0.162],
      [0.393, 0.099],
      [0.619, 0.083],
      [0.833, 0.056],
      [0.867, 0],
    ],
    n,
    up,
  )
  g.band(gasket, trap, -0.089, 0.29, 0.178, 0.141, 0.007, n, up)
  g.band(glass, trap, -0.052, 0.241, 0.182, 0.136, 0.006, n, up)
  for (const s of sides) {
    const d = 0.093 + 0.194 * s
    g.band(copper, trap, d - 0.042, d + 0.042, 0.196, 0.156, 0.008, n, up)
    const pipe = add(trap, [s * 0.124, 0.095, 0.134])
    g.pipe(zinc, add(pipe, [0, -0.189, 0]), add(pipe, [0, 0.183, 0]), 0.022, 7)
  }
  const valve = add(trap, [-0.286, 0.213, -0.151])
  g.band(brass, valve, -0.112, 0.142, 0.081, 0, 0.007, n, up)
  formedTube(
    g,
    iron,
    [add(trap, [0, 0.129, 0]), [2.149, 1.146, 1.326], [2.149, 1.146, 0.754], [2.149, 0.693, 0.754]],
    0.047,
    0.117,
    n,
  )
  const cover: V = [2.014, 0.404, 1.429]
  g.box(gunmetal, cover, [0.521, 0.318, 0.137], 0.021)
  g.box(gasket, add(cover, [0, 0, 0.069]), [0.414, 0.193, 0.063], 0.011)
  for (let j = 0; j < 5; j++) {
    g.box(iron, add(cover, [-0.157 + 0.078 * j, 0, 0.109]), [0.047, 0.153, 0.056], 0.006)
  }
  for (const s of sides) {
    const x = s * rail
    const p: V = [x, 0.914, -1.308]
    const box = add(p, [s * 0.012, -0.132, 0])
    g.box(girder, box, [0.416, 0.657, 0.226], 0.023)
    g.box(iron, add(box, [0, 0.041, -0.117]), [0.298, 0.479, 0.056], 0.009)
    formedTube(
      g,
      cloth,
      [
        [x, 0.389, -1.379],
        [x, 0.389, -1.511],
        [x, 0.879, -1.511],
        [x, 1.162, -1.236],
        [x, 1.831, -1.204],
      ],
      0.027,
      0.091,
      n,
    )
    for (const y of [1.28, 1.603]) {
      g.box(iron, [x, y, -1.21], [0.284, 0.063, 0.128], 0.009)
      if (fine) gland(g, [x, y + 0.073, -1.206], Y, 0.027, 10)
    }
    if (!fine) continue
    boltGrid(b, add(box, [0, 0.041, -0.145]), facingBack, 0.239, 0.401, 0.014)
  }
  const sleeve: V = [2.441, 0.437, -0.057]
  formedTube(
    g,
    pipe,
    [
      [2.442, 0.435, -1.073],
      [2.806, 0.436, -1.073],
      [2.806, 0.436, 0.894],
      [2.434, 0.436, 0.897],
    ],
    0.039,
    0.167,
    n,
  )
  for (const s of sides) {
    const p = add(sleeve, [0.313, 0.014, s * 0.627])
    g.box(iron, p, [0.202, 0.202, 0.164], 0.012)
    if (fine) gland(g, add(p, [0.053, -0.013, s * 0.166]), Z, 0.039, 13)
  }
  if (!fine) return
  boltGrid(b, add(cover, [0, 0, 0.0685]), out, 0.449, 0.251, 0.014)
  for (let j = 0; j < 7; j++) {
    const p = add(trap, [0, -0.011 + 0.034 * j, 0.182])
    g.box(j === 5 ? sodium : brass, p, [j === 5 ? 0.149 : 0.078, 0.011, 0.008], 0.002)
  }
  const stem = add(valve, [0, 0.158, 0])
  g.pipe(girder, add(stem, [0, -0.177, 0]), stem, 0.029, 10)
  g.band(oxblood, stem, -0.017, 0.023, 0.094, 0, 0.007, 12, up)
  socketHead(g, add(stem, [0, 0.023, 0]), Y, 0.019)
}

// Colonies rooted in the wet joints just above the western spring.
function colonists(b: Bed) {
  const { fine, g } = b
  for (const [j, a] of [2.843, 2.752, 2.663, 0.218, 0.373].entries()) {
    const p = at(a, 2.443, 1.196)
    const centre = add(p, [0, 0, 0.036])
    g.turn(
      j % 2 === 1 ? cork : lichen,
      centre,
      [
        [-0.122, 0],
        [-0.061, 0.096],
        [0.024, 0.143],
        [0.079, 0.097],
        [0.133, 0],
      ],
      fine ? 14 : 7,
      out,
    )
    for (let i = 0; i < (fine ? 12 : 6); i++) {
      const t = i * 2.392 + 0.13 * j
      const origin = add(centre, polar(t, 0.082, 0.018))
      const d = 0.124 + 0.051 * Math.sin(t)
      blade(
        b,
        b.leaves[(j + i) % 3],
        b.leaves[0],
        origin,
        t,
        d,
        0.054 - (0.309 * i) / (fine ? 11 : 5),
        0.076,
        0.032,
        0.381,
        fine && i % 3 === 2,
      )
    }
    if (!fine) continue
    const end = add(centre, [0.033, -0.337 - 0.192 * Math.sin(2.78 * j), 0.202])
    const c = bezier(
      centre,
      add(centre, [-0.167, 0.051, 0.294]),
      add(end, [0.082, 0.152, -0.084]),
      end,
      17,
    )
    strand(g, b.leaves[0], c, 0.008, 7)
    for (let k = 0; k < 10; k++) {
      const angle = 2.147 * k + j
      const q = c[k + 5]
      blade(b, b.leaves[k % 3], lichen, q, angle, 0.093, -0.063, 0.052, 0.032, 0.571, false)
    }
  }
}
