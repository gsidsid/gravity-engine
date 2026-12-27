// Polar berry indexer. The upper row sits below a radiant bar. Eight
// double-wall pockets pivot freely from a single return chain so that
// each of them can come to the same picking and irrigation station.
import { add, cross, mul, Y, Z, type V } from '../../../vessel/geometry'
import { formedTube, metal } from '../../../port/metalwork'
import {
  type Bed,
  blade,
  branch,
  bark,
  between,
  sides,
  earth,
  out,
  up,
  polar,
  shade,
} from './botany.ts'
import { spur, feedPair } from './cultivar.ts'
import { cast, basalt } from '../mineral.ts'
import { socketHead, skin, tau, lateral, forge } from '../form.ts'
import { weep, scuff } from '../wear.ts'
import {
  amber,
  brass,
  boltGrid,
  cloth,
  dull,
  facingBack,
  gasket,
  iron,
  left,
  lip,
  pipe,
  zinc,
} from './marsh.ts'

const r = 0.757
const pitch = (Math.PI * r) / 2
const axis: V = [-0.093, 1.604, -0.366]
const frost = metal.ceramic(0xa2aaa8)
const lead = metal.satin(0x637277)
const black = metal.satin(0x292e32)
const selvedge = metal.enamel(0x324756)
const flash = metal.enamel(0x8d4f3b)
const smoke = metal.glass(0x374649)
const filament = metal.optic(0xc6a16a)
const heater = metal.satin(0x7e817b)
const zincSeal = metal.satin(0x434a4d)

export function station(distance: number) {
  // One horizontal flight occupies two intervals, one semicircle the
  // next two. Pin spacing is identical on the straight and on the wrap.
  const sign = distance < 4 ? 1 : -1
  const d = distance < 4 ? distance : distance - 4
  const angle = Math.min(Math.PI, Math.max(0, (d - 2) * Math.PI * 0.5))
  const c = Math.cos(angle),
    s = Math.sin(angle)
  const T: V = [sign * c, -sign * s, 0]
  const N: V = [sign * s, sign * c, 0]
  const p = add(axis, [(d < 2 ? (d - 1) * pitch : pitch + s * r) * sign, sign * r * c, 0])
  return { p, T, N }
}

function chain(b: Bed) {
  const { g, fine } = b,
    n = fine ? 128 : 48
  const contour = [
    [-0.058, -0.061],
    [0.052, -0.061],
    [0.066, -0.048],
    [0.066, 0.039],
    [0.057, 0.059],
    [-0.058, 0.059],
  ]
  const rows = Array.from({ length: n + 1 }, (_, j) => {
    const { p, N } = station((j * 8) / n)
    return contour.map(([h, z]) => add(add(p, mul(N, h)), [0, 0, z]))
  })
  skin(g, rows, black, true)
  const links = fine ? 64 : 32
  for (let j = 0; j < links; j++) {
    const { p, T, N } = station((j * 8) / links)
    const slot = add(p, [0, 0, 0.065])
    g.box(j % 2 ? lead : zincSeal, slot, [((pitch * 8) / links) * 0.913, 0.103, 0.025], 0.004, [
      T,
      N,
      Z,
    ])
    if (!fine) continue
    g.band(gasket, slot, -0.041, 0.039, 0.038, 0, 0.006, 9, out)
    g.band(dull, slot, 0.027, 0.048, 0.026, 0, 0.004, 8, out)
    if (j % 3 === 1) socketHead(g, add(slot, [0, 0, 0.048]), Z, 0.018)
  }
  for (const s of sides) {
    const hub = add(axis, [pitch * s, 0, 0])
    g.band(iron, hub, -0.168, 0.119, 0.193, 0, 0.017, fine ? 21 : 9, out)
    g.band(black, hub, 0.054, 0.153, 0.129, 0, 0.009, fine ? 21 : 9, out)
    g.band(s === 1 ? amber : brass, hub, 0.136, 0.177, 0.079, 0, 0.007, 8, out)
    g.band(zincSeal, hub, -0.169, -0.018, 0.728, 0.586, 0.012, fine ? 47 : 18, out)
    g.band(frost, hub, -0.027, 0.01, 0.661, 0.626, 0.006, fine ? 47 : 18, out)
    for (let j = 0; j < 6; j++) {
      const a = (tau * j) / 6 + (s === -1 ? 0.149 : -0.872)
      const u: V = [Math.cos(a), Math.sin(a), 0],
        v = cross(Z, u)
      const start = add(hub, [0, 0, -0.086])
      g.loft(
        lead,
        [
          [0.104, 0.092, 0.079, 0.016],
          [0.231, 0.061, 0.051, 0.011, 0.038],
          [0.517, 0.036, 0.042, 0.009, 0.101],
          [0.599, 0.067, 0.049, 0.008, 0.117],
        ],
        start,
        [u, v, Z],
      )
      if (!fine) continue
      socketHead(g, add(add(hub, mul(u, 0.638)), [0, 0, 0.01]), Z, 0.018)
      const joint = add(add(start, mul(u, 0.491)), mul(v, 0.089))
      g.beam(iron, joint, add(add(start, mul(u, 0.64)), mul(v, -0.199)), 0.042, 0.069, 0.006)
    }
    if (!fine) continue
    socketHead(g, add(hub, [0, 0, 0.177]), Z, 0.033)
    for (let j = 0; j < 16; j++) {
      const a = (tau * j) / 16
      const at = add(hub, [0.707 * Math.cos(a), 0.707 * Math.sin(a), -0.116])
      g.loft(
        black,
        [
          [-0.042, 0.067, 0.031, 0.006],
          [0.049, 0.042, 0.028, 0.003],
        ],
        at,
        [[Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], Z],
      )
    }
  }
}

export function pocket(b: Bed, k: number) {
  const { g, fine } = b,
    n = fine ? 18 : 7
  const p = station(k).p
  const pivot = add(p, [0, 0, 0.117])
  g.band(lead, pivot, -0.078, 0.139, 0.089, 0, 0.009, n, out)
  g.band(black, pivot, 0.056, 0.104, 0.127, 0.065, 0.007, n, out)
  const tray = add(p, [0, 0, 0.567])
  g.loft(
    zincSeal,
    [
      [-0.154, 0.183, 0.186, 0.026],
      [-0.138, 0.273, 0.219, 0.041],
      [-0.087, 0.304, 0.246, 0.047],
      [0.032, 0.326, 0.26, 0.039],
      [0.066, 0.31, 0.248, 0.027],
    ],
    tray,
    up,
  )
  g.loft(
    k === 5 ? iron : k % 3 === 2 ? zincSeal : selvedge,
    [
      [-0.111, 0.294, 0.233, 0.037],
      [-0.072, 0.312, 0.252, 0.041],
      [0.018, 0.337, 0.267, 0.041],
      [0.049, 0.331, 0.257, 0.036],
    ],
    tray,
    up,
  )
  g.loft(
    earth,
    [
      [0.031, 0.291, 0.201, 0.034],
      [0.086, 0.294, 0.22, 0.024],
    ],
    tray,
    up,
  )
  const bracket = add(tray, [0, 0.021, -0.287])
  g.box(black, bracket, [0.521, 0.143, 0.121], 0.017)
  for (const s of sides) {
    const holder = add(tray, [s * 0.242, 0.036, -0.278])
    g.box(iron, holder, [0.079, 0.244, 0.116], 0.009)
    g.beam(lead, add(holder, [0, 0.077, 0]), add(tray, [s * 0.204, -0.127, 0.086]), 0.036, 0.046, 0.006)
    if (!fine) continue
    socketHead(g, add(holder, [0, 0.122, 0]), Y, 0.017)
    const eye = add(tray, [0.303 * s, -0.036, 0.081])
    g.band(pipe, eye, -0.031, 0.039, 0.044, 0, 0.009, 10, lateral)
    socketHead(g, add(eye, [s * (s === 1 ? 0.039 : 0.031), 0, 0]), [s, 0, 0], 0.017)
  }
  // The two bushes in each pocket grow toward opposite sides of the
  // picking path. The full-size leaves sit above the berry clusters.
  for (const side of sides) {
    const root = add(tray, [side * 0.108, 0.072, 0.044])
    const phase = 8 * k + (side === 1 ? 4 : 0)
    const bearing = k * 0.736 + side * 2.46
    const age = 0.73 + 0.22 * Math.sin(phase * 4.542 + 1.92)
    const reach = 0.122 + 0.079 * Math.sin(phase * 1.677 + 1.92)
    const fork = add(root, [0.071 * side, 0.171 * age, 0.051 * Math.sin(phase * 0.612)])
    const lean = 0.069 * Math.cos(phase * 5.12)
    const tip = add(root, [
      reach * side + lean,
      0.095 + age * (0.186 + 0.039 * Math.sin(bearing)),
      0.087 * Math.sin(bearing),
    ])
    branch(b, bark, fine ? 7 : 4, [root, 0.031], [fork, 0.022], [tip, 0.013])
    for (let j = 0; j < 3; j++) {
      const dir = (side === 1 ? 0 : Math.PI) + 0.974 * (j - 1) + 0.417 * Math.cos(phase + j)
      const base = j === 0 ? between(root, fork, 0.924) : j === 1 ? between(fork, tip, 0.794) : tip
      spur(b, base, dir, phase + j, 0.468 + 0.158 * age + 0.047 * Math.sin(bearing + j))
    }
    if (!fine) continue
    for (let j = 0; j < 6; j++) {
      const a = bearing + 2.399 * j
      const q = add(root, polar(a, 0.046, 0.003))
      blade(
        b,
        b.leaves[(k + j) % 3],
        b.leaves[0],
        q,
        a,
        0.134,
        0.117 + 0.066 * Math.sin(a),
        0.042,
        0.024,
        0.413,
        false,
      )
    }
  }
  if (!fine) return
  const lug = add(tray, [0.012, -0.027, 0.256])
  g.box(black, lug, [0.186, 0.067, 0.051], 0.005)
  for (let j = -2; j <= 2; j++) {
    g.box(j === (k % 5) - 2 ? filament : iron, add(lug, [j * 0.029, 0, 0.026]), [0.014, 0.034, 0.005])
  }
}

export function indexer(b: Bed) {
  chain(b)
  for (let i = 0; i < 8; i++) pocket(b, i)
  fixedPlant(b)
}

export function fixedPlant(b: Bed) {
  feedPair(b, -0.536)
  structure(b)
  radiator(b)
  header(b)
  transmission(b)
}

// The two wheel centres are supported independently. A heavy precast
// pier takes the chain load and the lighter, diagonally braced idler
// projects over the drain. A clear air gap is left under the return run.
function structure(b: Bed) {
  const { g, fine } = b,
    n = fine ? 18 : 7
  const heavy = add(axis, [-pitch, 0, 0])
  const free = add(axis, [pitch, 0, 0])
  for (const side of sides) {
    const x = side === -1 ? -1.688 : 1.594
    const base: V = [x, 0, -0.037]
    g.loft(
      black,
      [
        [0, 0.786, 0.702, 0.131],
        [0.047, 0.813, 0.723, 0.122],
        [0.111, 0.797, 0.716, 0.119],
      ],
      base,
      up,
    )
    g.loft(
      graphite,
      [
        [0.099, 0.777, 0.702, 0.117],
        [0.193, 0.924, 0.783, 0.142],
        [0.331, 0.858, 0.734, 0.132],
        [0.439, 0.721, 0.677, 0.094, -0.087 * side],
      ],
      base,
      up,
    )
    const point: V = [side * 2.019, 0.301, -0.602]
    g.band(iron, point, -0.138, 0.013, 0.134, 0.078, 0.014, n, out)
    g.box(lead, add(point, [0, 0.007, 0.091]), [0.317, 0.314, 0.518], 0.016)
    const hub = side === -1 ? heavy : free
    g.band(black, hub, -0.506, -0.092, 0.271, 0, 0.016, n, out)
    g.band(lead, hub, -0.502, -0.466, 0.326, 0.247, 0.014, n, out)
    g.band(side === -1 ? amber : lip, hub, -0.543, -0.446, 0.189, 0, 0.009, n, out)
    if (fine) {
      g.band(zincSeal, hub, -0.571, -0.525, 0.137, 0, 0.006, 8, out)
      socketHead(g, add(hub, [0, 0, -0.571]), facingBack[0], 0.031)
      for (let i = 0; i < 5; i++) {
        const a = (tau * i) / 5
        const bolt = add(hub, [Math.cos(a) * 0.291, Math.sin(a) * 0.291, -0.502])
        socketHead(g, bolt, facingBack[0], 0.017)
      }
      for (const s of sides) {
        const p = add(base, [0.544 * s, 0.192, 0.693])
        g.box(lead, p, [0.153, 0.134, 0.136], 0.009)
        socketHead(g, add(p, [0, 0, 0.068]), Z, 0.021)
      }
    }
  }
  const mast: V = [heavy[0], 0, -0.833]
  cast(g, basalt, [heavy[0], 1.551, -0.833], facingBack, 1.418, 2.605, 0.285, fine, {
    ties: [2, 3],
    batter: [0.272, 0.193],
    lot: 107,
  })
  g.loft(
    graphite,
    [
      [2.664, 0.373, 0.127, 0.021],
      [2.861, 0.373, 0.134, 0.019],
      [3.017, 0.491, 0.138, 0.021, 0.047],
      [3.296, 0.564, 0.134, 0.036, 0.079],
    ],
    add(mast, [0, 0, 0.111]),
    up,
  )
  const elbow = add(mast, [0.026, 3.145, 0.108])
  g.beam(lead, elbow, add(elbow, [0.028, 0.092, 0.946]), 0.161, 0.227, 0.013)
  g.beam(zincSeal, [free[0], 0.372, -0.57], [free[0], 1.608, -0.627], 0.225, 0.239, 0.014)
  g.beam(lead, [1.938, 0.22, -0.565], add(free, [0.048, 0, -0.321]), 0.198, 0.174, 0.014)
  g.beam(lead, [0.986, 0.262, -0.552], [0.683, 3.171, -0.633], 0.158, 0.187, 0.017)
  g.beam(lip, add(free, [0.02, -0.031, -0.298]), [1.203, 3.223, -0.709], 0.179, 0.196, 0.008)
  g.beam(lead, [1.196, 3.216, -0.726], [1.404, 3.232, 0.267], 0.151, 0.169, 0.009)
  const crossbar: V = [-0.178, 2.461, -0.731]
  g.loft(
    lip,
    [
      [-0.816, 0.174, 0.143, 0.015],
      [-0.436, 0.119, 0.098, 0.014],
      [0.743, 0.08, 0.076, 0.011],
      [1.51, 0.105, 0.105, 0.014],
    ],
    crossbar,
    lateral,
  )
  // Filled drip receiver under the return. Front margin leaves room
  // for a tray to be slid out beneath every hanging bush.
  const bed: V = [-0.124, 0.408, 0.21]
  g.box(lead, bed, [3.341, 0.104, 0.693], 0.014)
  g.box(gasket, add(bed, [0, 0.049, 0]), [3.189, 0.037, 0.601], 0.009)
  for (const s of sides) {
    g.box(iron, add(bed, [0, 0.108, 0.337 * s]), [3.563, 0.164, 0.071], 0.009)
    g.pipe(
      insulated,
      add(bed, [-1.641, 0.093, 0.178 * s]),
      add(bed, [1.666, 0.093, 0.178 * s]),
      0.034,
      n,
    )
    if (fine)
      for (let i = -4; i <= 4; i++) {
        const p = add(bed, [0.354 * i, 0.147, 0.3725 * s])
        socketHead(g, p, [0, 0, s], 0.011)
      }
  }
  if (!fine) return
  const x = free[0]
  const pivot: V = [x, 0.448, -0.478]
  g.box(lead, pivot, [0.473, 0.162, 0.273], 0.014)
  for (const t of sides) socketHead(g, add(pivot, [t * 0.186, 0.081, 0]), Y, 0.019)
  g.pipe(cloth, [1.977, 0.398, -0.641], [1.212, 1.666, -0.729], 0.027, 12)
}

const graphite = metal.carbon(0x3a4245)
const insulated = metal.elastic(0x424848)
function radiator(b: Bed) {
  const { g, fine } = b
  const p: V = [-0.154, 3.246, 0.171]
  const at = (x: number, y: number, z: number) => add(p, [x, y, z])
  g.loft(
    lead,
    [
      [-1.954, 0.042, 0.204, 0.012, 0.002, -0.027],
      [-1.698, 0.103, 0.317, 0.024, 0.012, -0.008],
      [-0.674, 0.091, 0.331, 0.017, 0.004, 0.024],
      [0.966, 0.08, 0.327, 0.014, 0.002],
      [1.591, 0.068, 0.251, 0.016, -0.002, -0.014],
      [1.879, 0.041, 0.23, 0.009, -0.009, -0.016],
    ],
    p,
    lateral,
  )
  // Replaceable ceramic hoods shield the feed bar from condensation.
  const lengths = [0.783, 0.683, 1.153, 0.722]
  let x = -1.703
  for (const [j, w] of lengths.entries()) {
    const a = at(x + w / 2, -0.043, -0.002)
    g.box(j === 2 ? zincSeal : black, a, [w - 0.013, 0.097, 0.559], 0.009)
    for (const s of sides) {
      const rail = add(a, [0, -0.043, s * 0.132])
      g.box(frost, rail, [w - 0.061, 0.039, 0.134], 0.007)
      g.box(filament, add(rail, [0, -0.015, 0]), [w - 0.124, 0.016, 0.091], 0.004)
    }
    x += w
  }
  const latch = at(-1.077, 0.056, 0.196)
  g.box(iron, latch, [0.223, 0.148, 0.331], 0.017)
  const plug = add(latch, [0, 0.034, 0.119])
  g.band(black, plug, -0.061, 0.139, 0.039, 0, 0.006, fine ? 17 : 7, out)
  if (!fine) return
  socketHead(g, add(plug, [0, 0, 0.139]), Z, 0.018)
  for (let j = 0; j < 9; j++) {
    const x = -1.517 + 0.34 * j
    const y = 0.086 + 0.008 * Math.cos(j)
    g.box(heater, at(x, y, -0.006), [0.106, 0.061, 0.497], 0.007)
    for (const s of sides) socketHead(g, at(x, y + 0.0305, 0.182 * s), Y, 0.013)
  }
}

// Keep the shaft seals accessible from the orchard side. A clipped
// gearbox covers the drive gear. The idler exposes its six bent spokes.
function transmission(b: Bed) {
  const { g, fine } = b
  const hub = add(axis, [-pitch, 0, -0.143])
  const at = (x: number, y: number, z: number) => add(hub, [x, y, z])
  forge(
    g,
    black,
    hub,
    out,
    [
      [0.041, 0.427, 0.428, 0, 0, 2.07],
      [0.116, 0.469, 0.442, -0.022, 0.027, 2.86],
      [0.192, 0.443, 0.431, -0.018, 0.035, 2.74],
      [0.233, 0.368, 0.343, 0.011, 0.038, 2.23],
    ],
    fine ? 37 : 11,
  )
  g.loft(
    lead,
    [
      [0.174, 0.292, 0.311, 0.071, -0.103, 0.106],
      [0.236, 0.281, 0.295, 0.059, -0.106, 0.104],
      [0.257, 0.264, 0.276, 0.063, -0.105, 0.102],
    ],
    hub,
    out,
  )
  g.band(gasket, hub, 0.216, 0.281, 0.232, 0.102, 0.012, fine ? 29 : 11, out)
  g.band(zinc, hub, 0.248, 0.312, 0.191, 0, 0.014, fine ? 27 : 8, out)
  g.band(iron, hub, 0.297, 0.328, 0.133, 0, 0.009, fine ? 24 : 8, out)
  g.band(brass, hub, 0.324, 0.341, 0.064, 0, 0.006, 8, out)
  g.box(black, at(0.241, -0.227, 0.219), [0.194, 0.12, 0.095], 0.011)
  const sight = at(0.241, -0.227, 0.269)
  g.box(smoke, sight, [0.149, 0.043, 0.016], 0.004)
  if (!fine) return
  for (let i = 0; i < 7; i++) {
    const t = (tau * i) / 7 + 0.614
    socketHead(g, at(0.163 * Math.cos(t), 0.163 * Math.sin(t), 0.312), Z, 0.017)
  }
  for (let j = 0; j < 6; j++) {
    const p = at(-0.31, 0.018 + 0.059 * j, 0.259)
    g.box(j === 5 ? lip : iron, p, [j < 4 ? 0.102 : 0.213, 0.029, 0.016], 0.004)
  }
  socketHead(g, at(0, 0, 0.341), Z, 0.026)
  socketHead(g, at(0.091, 0.333, 0.257), Z, 0.017)
  socketHead(g, at(-0.303, -0.119, 0.257), Z, 0.018)
  weep(g, at(0.089, 0.323, 0.257), [0.008, -0.091, 0], Z, 0.025, 319)
  scuff(g, at(-0.281, 0.369, 0.257), at(-0.211, 0.371, 0.257), Z, 0.005, 817)
  for (let j = 0; j < 4; j++)
    g.box(j < 3 ? filament : heater, add(sight, [-0.047 + j * 0.03, 0, 0.008]), [0.019, 0.017, 0.004])
}

// The fill valve is below the first pocket on the return leg. A
// thermostatic cabinet keeps the header and the mist feed from freezing.
function header(b: Bed) {
  const { g, fine } = b,
    n = fine ? 21 : 8
  const x = -2.371
  const at = (u: number, h: number, z: number): V => [x + u, h, z]
  g.loft(
    black,
    [
      [0.237, 0.211, 0.209, 0.039],
      [0.529, 0.267, 0.231, 0.042],
      [1.132, 0.253, 0.236, 0.032],
      [1.56, 0.217, 0.207, 0.026],
      [2.469, 0.192, 0.173, 0.021, 0.033],
      [2.519, 0.149, 0.169, 0.024, 0.044],
    ],
    at(0, 0, -0.625),
    up,
  )
  const panel = at(-0.174, 0.933, -0.573)
  g.box(lead, panel, [0.231, 0.941, 0.577], 0.026)
  const door = at(-0.292, 0.978, -0.559)
  g.box(gasket, door, [0.051, 0.798, 0.448], 0.013)
  g.box(iron, add(door, [-0.026, 0.007, 0]), [0.023, 0.742, 0.416], 0.009)
  g.box(zincSeal, at(-0.117, 0.888, -0.358), [0.329, 0.881, 0.137], 0.014)
  const cut = at(-0.171, 0.858, -0.282)
  g.box(smoke, cut, [0.163, 0.542, 0.026], 0.008)
  for (let i = 0; i < 4; i++)
    g.box(
      i < 2 ? heater : i === 2 ? filament : brass,
      add(cut, [0, -0.218 + 0.072 * i, 0.013]),
      [0.119, 0.046, 0.012],
      0.002,
    )
  g.box(black, at(-0.166, 1.219, -0.282), [0.171, 0.089, 0.067], 0.009)
  g.box(flash, at(-0.165, 1.219, -0.247), [0.121, 0.054, 0.021], 0.006)
  const nozzle = at(1.089, 0.477, 0.211)
  g.band(zincSeal, nozzle, -0.047, 0.137, 0.121, 0, 0.011, n, up)
  g.band(brass, nozzle, 0.114, 0.186, 0.066, 0, 0.009, n, up)
  g.band(black, nozzle, 0.162, 0.193, 0.037, 0.023, 0.005, n, up)
  for (const s of sides) {
    const q = at(-0.177, 1.331, -0.623 + s * 0.112)
    g.band(iron, q, -0.057, 0.089, 0.063, 0, 0.009, 9, up)
    g.band(brass, q, 0.082, 0.122, 0.048, 0, 0.006, 6, up)
    formedTube(
      g,
      s < 0 ? cloth : iron,
      [add(q, [0, 0.116, 0]), at(-0.177, 2.738 + s * 0.061, q[2]), at(1.014, 2.738 + s * 0.061, q[2])],
      0.038,
      0.167,
      n,
    )
  }
  const foot = at(0.217, 0.51, -0.633)
  g.box(zincSeal, foot, [0.132, 0.221, 0.168], 0.009)
  formedTube(
    g,
    insulated,
    [foot, at(0.217, 0.225, foot[2]), at(0.217, 0.225, 0.211), [nozzle[0], 0.225, 0.211], nozzle],
    0.032,
    0.1,
    n,
  )
  // Access covers sit in the splash zone. Each carries a recess, two
  // captive catches and a lift handle, with a drain at the lowest seam.
  for (const [j, c] of [-1.648, 1.503].entries()) {
    const p: V = [c, 0.281, 0.695]
    g.box(black, p, [1.139, 0.253, 0.146], 0.021)
    const hatch = add(p, [0, 0.01, 0.072])
    g.box(j === 0 ? zincSeal : lead, hatch, [1.046, 0.213, 0.043], 0.011)
    const grip = add(hatch, [0.106, 0, 0.017])
    g.box(gasket, grip, [0.301, 0.094, 0.014], 0.006)
    formedTube(
      g,
      iron,
      [
        add(grip, [-0.119, 0, -0.016]),
        add(grip, [-0.119, 0, 0.068]),
        add(grip, [0.119, 0, 0.068]),
        add(grip, [0.119, 0, -0.016]),
      ],
      0.017,
      0.035,
      fine ? 11 : 6,
    )
    for (const s of sides) {
      const latch = add(hatch, [s * 0.456, 0.018, 0.021])
      g.box(black, latch, [0.063, 0.124, 0.021], 0.002)
      g.pipe(s === -1 ? brass : iron, latch, add(latch, [0, 0, 0.019]), 0.025, 8)
      if (!fine) continue
      g.box(dull, add(latch, [0, 0, 0.02]), [0.009, 0.031, 0.006])
      weep(g, add(latch, [0, -0.061, 0.0005]), [-0.003, -0.043, 0], Z, 0.028, 611 + j + s)
    }
    if (!fine) continue
    for (let t = 0; t < 9; t++) {
      const p = add(hatch, [-0.348 + 0.027 * t, 0, 0.022])
      g.box(shade(black, 0.92 + 0.085 * Math.cos(t)), p, [0.017, 0.123, 0.018], 0.002)
    }
    const front = add(hatch, [0, 0, 0.0215])
    scuff(g, add(front, [0.146, 0.061, 0]), add(front, [0.293, 0.063, 0]), Z, 0.008, 247 + j)
    scuff(g, add(front, [0.323, -0.041, 0]), add(front, [0.395, -0.028, 0]), Z, 0.005, 949 + j)
    boltGrid(b, front, out, 0.778, 0.163, 0.011)
  }
  if (!fine) return
  for (const s of sides) {
    const p = add(door, [-0.039, 0.251 * s, 0.169])
    g.pipe(zinc, add(p, [0, -0.066, 0]), add(p, [0, 0.066, 0]), 0.027, 12)
    for (const t of sides) {
      const q = add(p, [0, 0.079 * t, 0])
      g.band(black, q, -0.023, 0.023, 0.034, 0, 0.004, 11, up)
    }
  }
  boltGrid(b, add(door, [-0.0375, 0.007, 0]), left, 0.267, 0.662, 0.013)
  for (let j = 0; j < 12; j++) {
    const p = add(door, [-0.038, 0.028 * j - 0.281, -0.017])
    g.box(j % 3 ? lip : iron, p, [0.014, 0.019, 0.238], 0.002)
  }
  const filler = at(-0.177, 1.927, -0.619)
  g.box(black, filler, [0.151, 0.154, 0.431], 0.013)
  boltGrid(b, add(filler, [-0.0755, 0, 0]), left, 0.341, 0.094, 0.013)
  const tube = at(-0.298, 0.931, -0.697)
  formedTube(
    g,
    dull,
    [
      add(tube, [0, -0.174, 0]),
      add(tube, [-0.084, -0.174, 0]),
      add(tube, [-0.084, 0.174, 0]),
      add(tube, [0, 0.174, 0]),
    ],
    0.017,
    0.047,
    10,
  )
}
