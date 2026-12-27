import { formedTube, metal } from '../../../port/metalwork'
import { Y, Z, add, along, type V } from '../../../vessel/geometry'
import { shade, socketHead, strand, bezier, tau } from '../../foundry/form.ts'
import { scuff, weep } from '../../foundry/wear.ts'
import { black, front, up, sides, brass, bright, type Shop } from '../joinery.ts'
import { copper, milk, tin, presswork, jade, dry, numerals, rivet, side } from '../bench.ts'

const stain = metal.grit(0x57473a)
const ferric = metal.satin(0x514a42)
const rag = metal.grit(0xab976d)
const linen = metal.grit(0xc1b593)
const char = metal.carbon(0x22241f)
const agate = metal.ceramic(0x534132)
const earth = metal.grit(0x864d2f)
const varnish = metal.enamel(0x703727)
const rope = metal.cord(0x4e4130)

// Wall rail with sprung ticket clips. Different lengths of receipt stock
// have been left on the rail, some still folded over the catch.
function orders(s: Shop) {
  const { g, fine } = s
  const c: V = [-1.098, 1.963, -1.991]
  const p = (x: number, y: number, z: number) => add(c, [x, y, z])
  g.pipe(copper, p(-1.316, 0, 0), p(0.931, 0, 0), 0.027, fine ? 14 : 7)
  for (const a of [-1.29, 0.23, 0.901]) {
    g.pipe(tin, p(a, 0, -0.102), p(a, 0, 0.021), 0.023, 8)
    g.band(char, p(a, 0, 0), -0.029, 0.027, 0.039, 0.022, 0.004, fine ? 14 : 6, side)
  }
  for (let i = 0; i < 7; i++) {
    const x = -0.375 + 0.171 * i
    if (i === 3) continue
    const h = 0.19 + 0.073 * Math.cos(11.94 * i + 0.2) ** 2
    const z = 0.034 - 0.01 * Math.sin(6.324 * i)
    const color = i === 1 ? rag : shade(linen, 0.86 + 0.06 * Math.cos(2.12 * i))
    const q = p(x, 0, z)
    g.loft(
      color,
      [
        [-h, 0.066, 0.0014, 0.0004, 0.003, -0.026],
        [-h + 0.032, 0.066, 0.0014, 0.0004, 0.006, -0.008],
        [-0.143, 0.066, 0.0014, 0.0004, 0, 0],
        [-0.023, 0.064, 0.0014, 0.0004, 0, 0],
      ],
      q,
      up,
    )
    g.box(black, p(x, -0.019, 0.026), [0.073, 0.069, 0.043], 0.007)
    if (!fine) continue
    g.box(tin, p(x, -0.019, 0.045), [0.037, 0.041, 0.023], 0.004)
    numerals(s, String(41 + i), p(x, -0.076, z + 0.0014), 0.03, char)
    for (let k = 0; k < 4; k++) {
      const y = -0.106 - 0.009 * k
      g.box(i === 1 && k === 1 ? varnish : char, p(x - 0.009, y, z + 0.002), [
        0.097 - 0.006 * (k % 3),
        0.003,
        0.002,
      ])
    }
  }
  // Skimmers hang from looped handles at the end of the rail.
  for (let i = 0; i < 3; i++) {
    const x = -1.082 + 0.227 * i,
      h = 0.29 + 0.103 * Math.cos(i * 5.151) ** 2
    const tail = p(x, -h, 0.004)
    g.band(tin, p(x, 0, 0.004), -0.033, 0.033, 0.045, 0.022, 0.003, fine ? 16 : 8, side)
    g.pipe(copper, p(x, -0.029, 0.004), tail, 0.012, fine ? 11 : 6)
    g.turn(
      i === 0 ? brass : tin,
      tail,
      [
        [-0.028, 0.034],
        [-0.009, 0.059],
        [0.013, 0.066],
        [0.024, 0.075],
        [0.034, 0.074],
        [0.039, 0.061],
        [0.024, 0.054],
        [-0.014, 0],
      ],
      fine ? 17 : 8,
      front,
    )
    if (!fine) continue
    g.pipe(i === 0 ? varnish : dry, p(x, -0.063, 0.004), p(x, -0.17, 0.004), 0.019, 11, 0.017)
    for (let j = 0; j < 5; j++) {
      const t = (tau * j) / 5
      const spot = add(tail, [0.042 * Math.cos(t), 0.042 * Math.sin(t), 0.016])
      g.turn(
        black,
        spot,
        [
          [-0.02, 0.005],
          [0.009, 0.005],
          [0.009, 0],
        ],
        8,
        front,
      )
    }
  }
}

// Shift tea. The tap feeds an enamel cup sitting over a slotted tray.
function urn(s: Shop) {
  const { g, fine } = s,
    n = fine ? 26 : 9
  const c: V = [0.296, 1.073, 0.781]
  const p = (x: number, y: number, z: number) => add(c, [x, y, z])
  presswork(s, char, p(-0.096, 0.018, 0), up, 0.549, 0.303, 0.04, 0.047, 0.006, tin)
  g.turn(
    jade,
    c,
    [
      [0.029, 0.115],
      [0.097, 0.124],
      [0.167, 0.105],
      [0.19, 0.093],
      [0.211, 0.127],
      [0.378, 0.124],
      [0.401, 0.106],
      [0.419, 0.093],
    ],
    n,
    up,
  )
  g.turn(
    brass,
    c,
    [
      [0.404, 0.098],
      [0.414, 0.134],
      [0.431, 0.13],
      [0.446, 0.078],
      [0.453, 0.041],
      [0.457, 0],
    ],
    n,
    up,
  )
  g.turn(
    dry,
    c,
    [
      [0.448, 0.016],
      [0.483, 0.022],
      [0.498, 0.016],
      [0.499, 0],
    ],
    12,
    up,
  )
  formedTube(
    g,
    copper,
    [p(-0.082, 0.258, 0), p(-0.24, 0.258, 0), p(-0.24, 0.193, 0)],
    0.016,
    0.027,
    fine ? 12 : 7,
  )
  const cup = p(-0.24, 0.039, 0)
  g.turn(
    milk,
    cup,
    [
      [-0.004, 0.038],
      [0.019, 0.042],
      [0.083, 0.048],
      [0.094, 0.052],
      [0.097, 0.048],
      [0.074, 0.041],
      [0.013, 0.034],
      [0.011, 0],
    ],
    n,
    up,
  )
  g.turn(
    stain,
    cup,
    [
      [0.052, 0.027],
      [0.072, 0.042],
      [0.073, 0],
    ],
    n,
    up,
  )
  for (const a of sides) {
    const z = 0.093 * a
    formedTube(
      g,
      copper,
      [p(-0.051, 0.337, z), p(-0.051, 0.337, z * 1.65), p(0.051, 0.337, z * 1.65), p(0.051, 0.337, z)],
      0.01,
      0.019,
      n,
    )
  }
  if (!fine) return
  g.turn(
    bright,
    p(-0.235, 0.259, 0),
    [
      [0, 0.017],
      [0.036, 0.013],
      [0.04, 0.021],
      [0.044, 0.017],
      [0.044, 0],
    ],
    12,
    up,
  )
  g.box(dry, p(-0.239, 0.304, 0), [0.074, 0.012, 0.024], 0.004)
  for (const h of [0.083, 0.222, 0.257, 0.363, 0.397]) {
    const r = h === 0.083 ? 0.124 : h > 0.366 ? 0.116 : 0.128
    g.band(h === 0.222 ? ferric : copper, c, h - 0.004, h + 0.004, r + 0.004, r - 0.013, 0.002, n, up)
  }
  for (let i = 0; i < 8; i++) {
    const z = 0.027 * (i - 3.5)
    g.box(ferric, p(-0.24, 0.038, z), [0.209, 0.004, 0.014], 0.001)
  }
  for (let i = 0; i < 3; i++) {
    const x = 0.056 * Math.sin(i * 2.74)
    scuff(g, p(x - 0.086, 0, 0.166), p(x + 0.052, 0, 0.162 + 0.006 * i), Y, 0.0035, 31 + i, stain)
  }
}

// Heated return dock and two reusable vacuum flasks. The left position
// is charging, with the lid on. The other one sits open for pouring.
function fill(s: Shop) {
  const { g, m, fine } = s
  const c: V = [0.157, 1.073, 0.757],
    n = fine ? 21 : 8
  const p = (x: number, y: number, z: number) => add(c, [x, y, z])
  presswork(s, m.frame, p(0, 0.034, 0), up, 0.694, 0.313, 0.071, 0.054, 0.009, tin)
  presswork(s, black, p(0, 0.069, 0), up, 0.576, 0.248, 0.044, 0.061, 0.006)
  for (const d of sides) {
    const x = d * 0.173,
      q = p(x, 0, 0)
    g.turn(
      tin,
      q,
      [
        [0.078, 0.114],
        [0.105, 0.109],
        [0.109, 0.096],
        [0.137, 0.092],
        [0.325, 0.087],
        [0.36, 0.073],
        [0.378, 0.061],
        [0.389, 0.062],
        [0.398, 0.058],
        [0.397, 0.049],
        [0.355, 0.044],
        [0.343, 0],
      ],
      n,
      up,
    )
    g.band(d === 1 ? m.trim : m.inlay, q, 0.184, 0.29, 0.094, 0.081, 0.004, n, up)
    g.turn(
      dry,
      q,
      [
        [0.071, 0.109],
        [0.086, 0.128],
        [0.117, 0.124],
        [0.125, 0.094],
      ],
      n,
      up,
    )
    if (d < 0) {
      g.turn(
        m.inlay,
        q,
        [
          [0.361, 0.069],
          [0.373, 0.079],
          [0.419, 0.081],
          [0.437, 0.066],
          [0.44, 0],
        ],
        n,
        up,
      )
      formedTube(
        g,
        black,
        [p(x - 0.043, 0.433, 0), p(x - 0.043, 0.489, 0), p(x + 0.043, 0.489, 0), p(x + 0.043, 0.42, 0)],
        0.009,
        0.021,
        8,
      )
    } else
      g.turn(
        stain,
        q,
        [
          [0.363, 0.041],
          [0.377, 0.05],
          [0.378, 0],
        ],
        n,
        up,
      )
    if (!fine) continue
    for (let j = 0; j < 4; j++) {
      const h = 0.294 + j * 0.01
      g.band(tin, q, h, h + 0.004, 0.093, 0.077, 0.001, n, up)
    }
    const screen = p(x, 0.222, 0.089)
    presswork(s, black, screen, front, 0.114, 0.062, 0.026, 0.019, 0.003)
    numerals(
      s,
      d === 1 ? '47' : '71',
      add(screen, [0, 0.002, 0.013]),
      0.032,
      d === 1 ? m.signal : m.glow,
    )
    for (let j = 0; j < 4; j++)
      g.box(
        j === 0 ? m.signal : tin,
        p(x - 0.052 + 0.032 * j, 0.034, 0.156),
        [0.022, 0.014, 0.007],
        0.003,
      )
  }
  // Return headers at the stove with a guarded bleed below the shutoff.
  const pipe: V = [-1.208, 1.911, -1.92]
  const at = (u: number, v: number, z: number) => add(pipe, [u, v, z])
  for (let j = 0; j < 2; j++) {
    const y = 0.087 * j
    formedTube(
      g,
      j === 1 ? tin : m.inlay,
      [at(-1.296, y, -0.178), at(-1.296, y, 0), at(0.632, y, 0), at(0.632, y, -0.169)],
      0.025,
      0.071,
      fine ? 12 : 7,
    )
    for (let i = 0; i < 4; i++)
      g.band(ferric, at(-1.134 + 0.427 * i, y, 0), -0.023, 0.023, 0.037, 0.019, 0.004, n, side)
  }
  const valve = at(0.916, -0.19, 0.007)
  g.pipe(tin, valve, add(valve, [0, 0, -0.203]), 0.042, 11)
  g.band(varnish, valve, -0.029, 0.049, 0.148, 0.121, 0.006, n, front)
  for (let i = 0; i < 4; i++) {
    const t = (i * tau) / 4
    g.pipe(
      ferric,
      add(valve, [0, 0, 0.013]),
      add(valve, [0.132 * Math.cos(t), 0.132 * Math.sin(t), 0.013]),
      0.013,
      8,
    )
  }
  if (!fine) return
  socketHead(g, add(valve, [0, 0, 0.026]), Z, 0.019)
  for (const a of sides) {
    const q = at(-0.542 + 0.494 * a, -0.02, -0.07)
    presswork(s, black, q, front, 0.104, 0.244, 0.221, 0.012, 0.006)
    for (const d of sides) rivet(s, add(q, [0, 0.088 * d, 0.1105]), front, 0.012)
  }
}

// Saltwater crock under the front shade. The jacket is wound as a single
// damp rope, a simpler evaporator than the ice district's heated bottles.
function crock(s: Shop) {
  const { g, fine } = s,
    n = fine ? 23 : 10
  const c: V = [0.223, 1.073, 0.805]
  const p = (x: number, y: number, z: number) => add(c, [x, y, z])
  g.turn(
    agate,
    c,
    [
      [-0.002, 0.071],
      [0.011, 0.099],
      [0.061, 0.124],
      [0.127, 0.143],
      [0.231, 0.154],
      [0.292, 0.14],
      [0.362, 0.095],
      [0.423, 0.069],
      [0.46, 0.071],
      [0.475, 0.089],
      [0.482, 0.084],
      [0.484, 0.061],
      [0.463, 0.053],
    ],
    n,
    up,
  )
  g.turn(
    rag,
    c,
    [
      [0.443, 0.057],
      [0.491, 0.063],
      [0.507, 0.071],
      [0.533, 0.065],
      [0.537, 0],
    ],
    n,
    up,
  )
  const k = fine ? 186 : 53
  const winding = Array.from({ length: k + 1 }, (_, j) => {
    const u = j / k,
      t = tau * u * (fine ? 8 : 4)
    const r = 0.139 + 0.02 * Math.sin(u * 2.886)
    return p(Math.cos(t) * r, 0.113 + u * 0.18, Math.sin(t) * r)
  })
  strand(g, rope, winding, 0.012, fine ? 8 : 6)
  for (const a of sides) {
    const steps = bezier(
      p(0.057 * a, 0.419, 0),
      p(0.187 * a, 0.466, 0),
      p(0.201 * a, 0.28, 0),
      p(0.132 * a, 0.281, 0),
      fine ? 19 : 9,
    )
    strand(g, earth, steps, 0.016, fine ? 12 : 6)
    const ring = p(-0.216, 0.002, 0.109 * a)
    g.turn(
      earth,
      ring,
      [
        [-0.002, 0.046],
        [0.034, 0.049],
        [0.124, 0.066],
        [0.13, 0.063],
        [0.128, 0.056],
        [0.033, 0.036],
        [0.031, 0],
      ],
      n,
      up,
    )
    if (fine) g.band(milk, ring, 0.083, 0.096, 0.064, 0.051, 0.004, n, up)
  }
  // Bundles of spare strainers, nested and hung from the kitchen rail.
  const bar: V = [-0.314, 1.722, -1.923]
  g.pipe(ferric, [0.168, 1.943, -2.132], [0.168, 1.943, -1.784], 0.019, 8)
  g.pipe(copper, [-0.599, 1.943, -1.811], [0.301, 1.943, -1.811], 0.019, 8)
  for (let j = 0; j < 3; j++) {
    const b = add(bar, [-0.199 + 0.234 * j, -0.046 * j, 0.117])
    g.turn(
      j === 1 ? earth : ferric,
      b,
      [
        [-0.074, 0],
        [-0.054, 0.044],
        [0.012, 0.09],
        [0.029, 0.091],
        [0.033, 0.084],
        [-0.048, 0.031],
        [-0.049, 0],
      ],
      n,
      front,
    )
    formedTube(
      g,
      copper,
      [b, add(b, [0, 0.093, 0]), [b[0], 1.977, -1.773], [b[0], 1.942, -1.841]],
      0.011,
      0.022,
      9,
    )
    if (!fine) continue
    for (let l = 0; l < 9; l++) {
      const theta = (tau * l) / 9
      const p = add(b, [0.054 * Math.cos(theta), 0.054 * Math.sin(theta), -0.029])
      g.turn(
        char,
        p,
        [
          [-0.019, 0.006],
          [0.018, 0.006],
          [0.018, 0],
        ],
        8,
        front,
      )
    }
  }
  if (!fine) return
  // The pressed-in drain tap sits clear of the service edge.
  const spout = p(0.071, 0.144, 0.127),
    end = p(0.118, 0.09, 0.222)
  g.turn(
    brass,
    spout,
    [
      [0, 0.021],
      [0.053, 0.023],
      [0.091, 0.021],
      [0.117, 0.015],
      [0.118, 0.011],
    ],
    12,
    along(spout, end),
  )
  g.box(dry, spout, [0.073, 0.017, 0.03], 0.005)
  const rack: V = [0.202, 1.381, -2.041]
  presswork(s, stain, rack, front, 0.418, 0.496, 0.107, 0.022, 0.007, tin)
  weep(g, add(rack, [0.146, 0.165, 0.0535]), [0.014, -0.271, 0], Z, 0.026, 47)
  for (const d of sides) rivet(s, add(rack, [d * 0.168, 0.181, 0.0535]), front, 0.014)
}

export function pass(s: Shop) {
  if (s.theme === 'alpine') {
    urn(s)
    orders(s)
  } else if (s.theme === 'ice') fill(s)
  else crock(s)
}
