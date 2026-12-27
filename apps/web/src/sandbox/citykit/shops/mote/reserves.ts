import { metal, formedTube } from '../../../port/metalwork'
import { Z, add, type V } from '../../../vessel/geometry'
import { shade, socketHead, tau, strand, bezier, forge } from '../../foundry/form.ts'
import { scuff, weep } from '../../foundry/wear.ts'
import { front, up, sides, bright, black, type Shop } from '../joinery.ts'
import { dry, presswork, copper, tin, numerals, cornerBolts, rivet } from '../bench.ts'

const slate = metal.grit(0x47423c)
const block = metal.grit(0x78553b)
const duct = metal.satin(0x494a46)
const tag = metal.grit(0xb1a581)
const mesh = metal.carbon(0x232525)
const pitch = metal.cord(0x242424)
const wrap = metal.enamel(0x49575e)
const moss = metal.grit(0x54523a)
const casing = metal.enamel(0x535048)

// A retracted drawer and a torn packet explain the empty position on the
// adjoining high-density stock rail. The paper sleeves lean against the stops.
export function packets(s: Shop) {
  const { g, fine } = s
  const p = (x: number, y: number, z: number): V => [-1.477 + x, 1.34 + y, -1.422 + z]
  presswork(s, slate, p(0, 0.034, 0), up, 0.509, 0.721, 0.074, 0.036, 0.006, tin)
  presswork(s, casing, p(0, 0.146, 0.328), front, 0.514, 0.222, 0.053, 0.019, 0.005)
  for (const a of sides) {
    g.box(duct, p(a * 0.231, 0.097, -0.029), [0.044, 0.132, 0.677], 0.004)
    g.box(mesh, p(a * 0.202, 0.069, -0.237), [0.027, 0.071, 0.534], 0.004)
  }
  for (let i = 0; i < 7; i++) {
    const x = i < 4 ? -0.108 : 0.087,
      z = i < 4 ? -0.166 + 0.126 * i : -0.094 + 0.158 * (i - 4)
    const h = 0.274 + 0.099 * Math.cos(i * 3.761) ** 2
    const ink = shade(i === 2 ? moss : i === 4 ? casing : tag, 0.788 + 0.144 * Math.cos(i * 1.11))
    g.loft(
      ink,
      [
        [0.065, 0.081, 0.042, 0.011],
        [0.155, 0.098, 0.034, 0.016],
        [h, 0.091, 0.008, 0.003, 0.016, 0.034],
        [h + 0.044, 0.088, 0.005, 0.002, 0.013, 0.039],
      ],
      p(x, 0, z),
      up,
    )
    if (fine)
      g.beam(
        slate,
        p(x - 0.063, h - 0.017, z - 0.021),
        p(x + 0.086, h - 0.018, z - 0.023),
        0.014,
        0.009,
      )
  }
  if (!fine) return
  g.box(mesh, p(0, 0.143, 0.357), [0.217, 0.084, 0.012], 0.003)
  numerals(s, '028', p(0, 0.142, 0.363), 0.051, tag)
  for (const a of sides) rivet(s, p(0.219 * a, 0.224, 0.3545), front, 0.013)
  // Low-pressure feed bypasses the old brass stop on the back rail.
  for (let j = 0; j < 3; j++) {
    const h = 2.713 - 0.028 * j
    const cable = bezier(
      [-0.608, h, -1.548],
      [-0.649, h - 0.54, -1.106],
      [0.62, h - 0.707 + 0.106 * j, -1.292],
      [1.036, h - 0.172, -1.583],
      21,
    )
    strand(g, j === 0 ? copper : pitch, cable, 0.014, 8)
  }
}

// Liquid nitrogen storage. A jacketed cylinder feeds two insulated vacuum
// locks. The charge lines and pressure readout run separately to the rack.
export function coldStore(s: Shop) {
  const { g, m, fine } = s
  const n = fine ? 22 : 9
  const rack: V = [-0.568, 1.32, -1.694]
  presswork(s, mesh, rack, front, 3.678, 2.43, 0.358, 0.108, 0.013, tin)
  const base: V = [-1.861, 0, -1.344]
  g.turn(
    m.inlay,
    base,
    [
      [0.107, 0.373],
      [0.29, 0.387],
      [0.384, 0.32],
      [1.956, 0.331],
      [2.027, 0.273],
      [2.092, 0.168],
      [2.097, 0.159],
      [2.101, 0],
    ],
    n,
    up,
  )
  for (const y of [0.411, 1.713, 1.984]) {
    g.band(tin, base, y - 0.034, y + 0.034, 0.369, 0.293, 0.008, n, up)
    g.box(m.frame, add(base, [0, y, -0.185]), [0.842, 0.081, 0.223], 0.009)
  }
  g.turn(
    dry,
    base,
    [
      [2.041, 0.119],
      [2.224, 0.107],
      [2.296, 0.072],
      [2.297, 0],
    ],
    n,
    up,
  )
  formedTube(
    g,
    copper,
    [
      add(base, [0, 2.213, 0]),
      add(base, [0, 2.423, 0]),
      [0.806, 2.423, -1.344],
      [0.806, 1.717, -1.344],
    ],
    0.033,
    0.128,
    n,
  )
  for (let j = 0; j < 2; j++) {
    const p = (x: number, y: number, z: number): V => [-0.813 + 1.094 * j + x, y, -1.439 + z]
    const frame = j === 1 ? wrap : m.inlay
    presswork(s, frame, p(0, 1.387, 0), front, 1.058, 1.82, 0.412, 0.119, 0.017, duct)
    const door = p(0, 1.701, 0.224)
    g.turn(
      m.frame,
      door,
      [
        [-0.071, 0.319],
        [-0.013, 0.451],
        [0.058, 0.47],
        [0.079, 0.397],
        [0.081, 0.356],
      ],
      n,
      front,
    )
    g.turn(
      tin,
      door,
      [
        [0.032, 0.385],
        [0.118, 0.369],
        [0.127, 0.284],
        [0.064, 0.228],
      ],
      n,
      front,
    )
    g.turn(
      m.glass,
      door,
      [
        [0.041, 0.249],
        [0.096, 0.25],
        [0.111, 0.118],
        [0.113, 0],
      ],
      n,
      front,
    )
    g.band(j === 1 ? m.signal : mesh, door, 0.118, 0.128, 0.321, 0.307, 0.002, n, front)
    const slide = p(0, 0.858, 0.228 + j * 0.049)
    presswork(s, black, slide, front, 0.897, 0.541, 0.17, 0.089, 0.014, duct)
    presswork(s, m.panel, add(slide, [0, 0, 0.087]), front, 0.819, 0.437, 0.061, 0.047, 0.008)
    g.beam(
      tin,
      add(slide, [-0.231, 0.084, 0.126]),
      add(slide, [0.237, 0.084, 0.126]),
      0.039,
      0.041,
      0.008,
    )
    if (!fine) continue
    const strip = p(0, 2.19, 0.209)
    presswork(s, dry, strip, front, 0.934, 0.119, 0.051, 0.02, 0.004)
    numerals(s, j === 1 ? '061' : '059', add(strip, [0.212, 0.001, 0.0255]), 0.064, m.signal)
    cornerBolts(s, add(slide, [0, 0, 0.1175]), front, 0.731, 0.339, 0.01)
    for (let i = 0; i < 7; i++) {
      const theta = (tau * (i + 0.157)) / 7
      const q = (r: number, d: number) => add(door, [r * Math.cos(theta), r * Math.sin(theta), d])
      g.beam(i === j * 3 ? m.accent : tin, q(0.41, 0.068), q(0.355, 0.127), 0.041, 0.059, 0.007)
      socketHead(g, q(0.363, 0.128), Z, 0.015, bright)
      g.box(
        i === 1 ? m.glow : wrap,
        add(strip, [-0.361 + 0.044 * i, 0, 0.025]),
        [0.031, 0.047, 0.017],
        0.003,
      )
    }
    for (let i = 0; i < 4; i++)
      scuff(
        g,
        add(slide, [-0.237 + 0.089 * i, -0.108, 0.1175]),
        add(slide, [-0.162 + 0.097 * i, -0.127, 0.1175]),
        Z,
        0.007,
        153 + i,
        duct,
      )
    const end = p(-0.298, 2.244, 0.143)
    formedTube(
      g,
      bright,
      [
        end,
        p(-0.298, 2.355, 0.143),
        p(-0.407, 2.355, 0.143),
        p(-0.407, 2.422, 0.143),
        p(-0.407, 2.422, 0.096),
      ],
      0.014,
      0.029,
      9,
    )
  }
  const panel: V = [1.046, 1.358, -1.447]
  presswork(s, m.frame, panel, front, 0.351, 1.628, 0.328, 0.053, 0.011)
  presswork(s, black, add(panel, [0, -0.004, 0.171]), front, 0.254, 1.532, 0.047, 0.036, 0.005)
  if (!fine) return
  for (let i = 0; i < 14; i++) {
    const h = 1.341 - 0.093 * i
    g.box(i === 3 ? m.glow : duct, add(panel, [0, h - 0.714, 0.193]), [0.178, 0.026, 0.015], 0.003)
  }
  for (const a of sides) {
    const y = 1.798 + 0.048 * a
    strand(
      g,
      pitch,
      bezier(
        [1.024, y, -1.341],
        [1.299, 1.588, -1.439],
        [1.313, 1.381, -1.74],
        [1.531, 1.712, -1.377],
        23,
      ),
      0.02,
      9,
    )
    const x = base[0] + 0.137 * a
    formedTube(
      g,
      m.trim,
      [
        [x, 2.022, -1.345],
        [x, 2.252, -1.345],
        [x, 2.252, -1.014],
        [x, 0.671, -1.014],
        [x, 0.671, -1.293],
      ],
      0.024,
      0.081,
      12,
    )
    for (let i = 0; i < 4; i++)
      g.band(tin, [x, 0.796 + 0.37 * i, -1.014], -0.034, 0.019, 0.037, 0.021, 0.004, 12, up)
  }
  const label = add(base, [0, 1.111, 0.344])
  presswork(s, dry, label, front, 0.173, 0.453, 0.063, 0.016, 0.004)
  numerals(s, '16', add(label, [0, 0.077, 0.0315]), 0.079, tag)
  weep(g, add(label, [-0.053, 0.206, 0.0315]), [0.007, -0.377, 0], Z, 0.022, 23)
}

// In a salt yard, the nursery buys loose mineral feed. Each bag hangs
// from two hooks, above a dosing gate and an open drum. Split seams on one
// sack have been held closed with a spare steel clamp.
export function mineralStore(s: Shop) {
  const { g, m, fine } = s,
    n = fine ? 16 : 8
  g.box(slate, [-0.631, 0.267, -1.527], [3.642, 0.352, 0.582], 0.014)
  for (const x of [-2.309, -0.724, 1.057]) {
    g.box(duct, [x, 1.304, -1.658], [0.098, 2.384, 0.343], 0.017)
    g.beam(tin, [x, 1.88, -1.732], [x, 2.452, -1.232], 0.067, 0.11, 0.011)
  }
  g.beam(casing, [-2.413, 2.444, -1.227], [1.221, 2.444, -1.227], 0.101, 0.164, 0.014)
  g.beam(duct, [-2.411, 1.18, -1.437], [1.227, 1.18, -1.437], 0.199, 0.129, 0.014)
  for (let j = 0; j < 4; j++) {
    const x = -1.914 + 0.854 * j
    const p = (h: number, u = 0, z = 0): V => [x + u, h, -1.436 + z]
    const fabric = shade(j === 0 ? moss : j === 1 ? block : j === 3 ? tag : casing, 0.922)
    const a = 0.028 * Math.sin(j * 5.16)
    const sag = 0.088 * Math.sin(j * 1.98) ** 2
    forge(
      g,
      fabric,
      p(0),
      up,
      [
        [1.262, 0.092, 0.092, 0, 0, 3],
        [1.35, 0.163, 0.158, a, 0.016, 2],
        [1.511, 0.334, 0.247, a, 0.009, 3],
        [1.892 - sag, 0.371, 0.269, -a, 0.014, 4],
        [2.064 - sag, 0.344, 0.202, 0, -0.02, 3],
        [2.146 - sag, 0.309, 0.146, a, -0.011, 4],
        [2.19 - sag, 0.174, 0.062, -a, -0.026, 2],
      ],
      n,
    )
    for (const d of sides) {
      g.beam(dry, p(2.053 - sag, d * 0.21, 0.027), p(2.457, d * 0.246, 0.223), 0.069, 0.028, 0.004)
      g.box(duct, p(2.421, d * 0.245, 0.267), [0.109, 0.157, 0.061], 0.012)
      if (fine) {
        socketHead(g, p(2.42, d * 0.245, 0.2975), Z, 0.013)
        g.beam(duct, p(2.03 - sag, d * 0.232, 0.109), p(1.5, d * 0.242, 0.192), 0.026, 0.019, 0.004)
        strand(
          g,
          pitch,
          bezier(
            p(1.513, d * 0.242, 0.188),
            p(1.412, d * 0.184, 0.153),
            p(1.341, d * 0.079, 0.109),
            p(1.265, d * 0.043, 0.066),
            9,
          ),
          0.007,
          6,
        )
      }
    }
    // Exit throat and worn lever, set to four different positions.
    g.turn(
      duct,
      p(0),
      [
        [1.041, 0.081],
        [1.073, 0.096],
        [1.298, 0.109],
        [1.314, 0.096],
      ],
      n,
      up,
    )
    const lock = p(1.171, 0, 0.118)
    g.band(tin, lock, -0.113, 0.066, 0.071, 0, 0.004, n, front)
    const end = p(1.14 + 0.09 * Math.cos(2 * j), 0.183, 0.188)
    g.pipe(j === 0 ? m.accent : copper, add(lock, [0, 0, 0.056]), end, 0.021, 8)
    const barrel = p(0, 0.051 * Math.cos(6 * j), 0.062)
    g.turn(
      j === 3 ? casing : slate,
      barrel,
      [
        [0.441, 0.224],
        [0.506, 0.266],
        [0.683, 0.299],
        [0.912, 0.287],
        [0.928, 0.294],
        [0.956, 0.289],
        [0.958, 0.263],
        [0.759, 0.272],
        [0.71, 0],
      ],
      n,
      up,
    )
    g.turn(
      shade(block, 0.719 + 0.14 * j),
      barrel,
      [
        [0.727, 0.19],
        [0.761, 0.277],
        [0.812, 0.173],
        [0.854, 0],
      ],
      n,
      up,
    )
    if (!fine) continue
    g.band(tin, barrel, 0.57, 0.621, 0.301, 0.257, 0.005, n, up)
    g.band(dry, barrel, 0.871, 0.913, 0.3, 0.273, 0.005, n, up)
    const panel = p(1.789, 0, 0.233)
    presswork(s, mesh, panel, front, 0.343, 0.156, 0.086, 0.019, 0.004)
    numerals(s, String(612 + j), add(panel, [0, 0, 0.043]), 0.081, tag)
    for (let l = 0; l < 8; l++) {
      const theta = (tau * l) / 8
      const q = add(barrel, [0.201 * Math.sin(theta), 0.796, 0.211 * Math.cos(theta)])
      g.turn(
        shade(tag, 0.649 + 0.123 * Math.sin(theta + j)),
        q,
        [
          [-0.03, 0.017],
          [0.008, 0.014],
          [0.026, 0],
        ],
        6,
        up,
      )
    }
    if (j === 2) {
      presswork(s, tin, p(1.572), up, 0.741, 0.536, 0.041, 0.149, 0.006)
      g.box(dry, p(1.565, 0.065, 0.269), [0.091, 0.087, 0.056], 0.009)
    }
  }
  if (!fine) return
  for (const d of sides) {
    const cord = bezier(
      [-0.713 + d * 0.038, 2.415, -1.231],
      [0.354, 2.007, -0.838],
      [0.983, 2.251, -1.002],
      [1.738, 2.136 + d * 0.058, -1.251],
      25,
    )
    strand(g, pitch, cord, 0.018, 9)
  }
}
