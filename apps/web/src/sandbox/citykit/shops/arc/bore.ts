import { metal, formedTube } from '../../../port/metalwork'
import { X, Y, Z, add, mul, type V, type Coating } from '../../../vessel/geometry'
import { socketHead, strand, bezier, shade } from '../../foundry/form.ts'
import { scuff, weep } from '../../foundry/wear.ts'
import { front, up, sides, black, type Shop } from '../joinery.ts'
import { presswork, cornerBolts, tin, copper, dry, numerals, rivet } from '../bench.ts'
import { word } from '../signs.ts'
import { blue, gunmetal, warning } from './wheel.ts'

const rock = metal.grit(0x636761)
const marker = metal.enamel(0x7b4230)
const first = 0.517,
  last = Math.PI + 0.426
const point = (a: number, r: number, z: number): V => [
  -1.188 + r * Math.cos(a),
  1.497 + r * Math.sin(a),
  z,
]
const radial = (a: number): V => [Math.cos(a), Math.sin(a), 0]

// Four faces per station, closed at both seats. The bore stays open all the
// way to the rear shutters. Shaded recesses follow the curvature of the skins.
function arch(
  s: Shop,
  paint: Coating,
  start: number,
  end: number,
  rear: number,
  near: number,
  rin: number,
  rout: number,
  facets: number,
  liner?: Coating,
) {
  const { g } = s
  const ring = (a: number) => [
    point(a, rout, rear),
    point(a, rout, near),
    point(a, rin, near),
    point(a, rin, rear),
  ]
  let p = ring(start)
  g.face(p, paint, [Math.sin(start), -Math.cos(start), 0])
  for (let i = 0; i < facets; i++) {
    const t = start + ((end - start) * (i + 1)) / facets
    const a = start + ((end - start) * (i + 0.5)) / facets
    const q = ring(t)
    const n = [radial(a), Z, mul(radial(a), -1), mul(Z, -1)]
    for (let j = 0; j < 4; j++) {
      const k = (j + 1) % 4
      g.face([p[j], p[k], q[k], q[j]], j === 2 && liner ? liner : paint, n[j])
    }
    p = q
  }
  g.face(p, paint, [-Math.sin(end), Math.cos(end), 0])
}

function tunnel(s: Shop) {
  const { g, fine, m, w } = s
  const n = fine ? 46 : 23
  arch(s, gunmetal, first, last, -1.718, 2.014, 2.323, 2.439, n, m.frame)
  for (const [k, z] of [-1.584, -0.473, 0.919, 1.946].entries()) {
    arch(
      s,
      k % 2 ? m.inlay : blue,
      first - 0.015,
      last + 0.018,
      z - 0.111,
      z + 0.116,
      2.24,
      2.559,
      n,
      black,
    )
    if (fine) arch(s, m.trim, first - 0.003, last + 0.003, z + 0.114, z + 0.136, 2.295, 2.497, n)
  }
  const bays = fine ? 13 : 7,
    pitch = (last - first) / bays
  for (let k = 0; k < bays; k++) {
    const start = first + pitch * k + 0.006,
      end = start + pitch - 0.012
    arch(
      s,
      shade(k === 2 ? m.inlay : m.panel, 0.882 + 0.076 * Math.cos(4.891 * k)),
      start,
      end,
      -1.639,
      1.911,
      2.41,
      2.496,
      fine ? 5 : 3,
    )
    const t = (start + end) * 0.5
    arch(
      s,
      k === 9 ? marker : rock,
      start + 0.007,
      end - 0.007,
      2.034,
      2.158,
      2.27,
      2.506,
      fine ? 4 : 2,
      m.trim,
    )
    if (!fine) continue
    // Array of thawing jets, each with a blanking plate and a bracket.
    arch(s, black, start + 0.024, end - 0.024, 2.148, 2.185, 2.322, 2.456, 3)
    for (let q = 0; q < 5; q++) {
      const u = t + (q - 2) * 0.028
      g.beam(
        k % 4 === 1 ? m.glow : tin,
        point(u, 2.344, 2.183),
        point(u, 2.426, 2.183),
        0.021,
        0.024,
        0.004,
      )
    }
    for (const d of sides) {
      const a = t + 0.073 * d
      socketHead(g, point(a, 2.476, 2.158), Z, 0.012)
    }
    for (const z of [-1.073, 0.209, 1.398]) {
      const p = point(t, 2.492, z)
      const axis: [V, V, V] = [radial(t), [-Math.sin(t), Math.cos(t), 0], Z]
      presswork(s, m.frame, p, axis, 0.321, 0.658, 0.031, 0.039, 0.006, tin, 2)
      g.box(black, add(p, mul(axis[0], 0.018)), [0.021, 0.251, 0.183], 0.006, axis)
    }
  }
  // Raised condenser box and two plenum returns. The lid is the top datum.
  presswork(s, blue, [-1.189, 4.035, -0.138], up, 1.212, 1.518, 0.466, 0.123, 0.028, gunmetal)
  presswork(s, m.panel, [-1.188, 4.271, -0.162], up, 1.141, 1.472, 0.138, 0.096, 0.021, tin)
  if (fine) {
    for (let j = 0; j < 14; j++) {
      const x = -1.188 + 0.069 * (j - 6.5)
      g.box(black, [x, 4.181, 0.621], [0.044, 0.126, 0.029], 0.007)
    }
    for (const z of [-1.274, 0.943]) {
      arch(s, m.glow, 0.894, 2.366, z - 0.06, z + 0.059, 2.292, 2.342, 27)
    }
  }
  w.lamp([-1.128, 3.532, 0.988], 0xb3d1d9, 1.623, -0.98)
  // A heavy reaction block carries the ring into the ground on the exposed
  // side. The thermal nozzles remain reachable by ladder from the aisle.
  g.loft(
    rock,
    [
      [0.078, 0.338, 1.936, 0.098],
      [0.206, 0.331, 1.939, 0.092],
      [0.819, 0.224, 1.923, 0.083],
      [1.102, 0.215, 1.884, 0.077],
    ],
    [-3.419, 0, 0.197],
    up,
  )
  g.box(m.frame, [-3.521, 0.415, 2.127], [0.419, 0.494, 0.131], 0.021)
  if (fine) {
    presswork(s, warning, [-3.521, 0.394, 2.193], front, 0.316, 0.268, 0.054, 0.041, 0.009)
    numerals(s, '14', [-3.521, 0.413, 2.22], 0.112, dry)
    cornerBolts(s, [-3.521, 0.394, 2.22], front, 0.257, 0.204, 0.01)
    for (let i = 0; i < 7; i++) {
      const z = -1.473 + 0.511 * i
      g.box(black, [-3.679, 0.467, z], [0.133, 0.369, 0.373], 0.019)
      for (let j = 0; j < 3; j++)
        g.box(tin, [-3.748, 0.346 + 0.111 * j, z], [0.036, 0.054, 0.258], 0.006)
    }
  }
  // Insulated panel between the foundation wall and the rear of the bore.
  g.loft(
    blue,
    [
      [-3.688, 1.089, 0.484, 0.067, 1.363, 0],
      [-3.416, 1.486, 0.491, 0.048, 1.664, 0],
      [-3.264, 1.337, 0.496, 0.026, 1.68, 0],
    ],
    [0, 0, -1.993],
  )
  g.box(rock, [0.951, 1.817, -1.642], [0.236, 3.445, 1.721], 0.031)
}

function hatch(s: Shop) {
  const { g, m, fine, w } = s
  // Furnace-cast wing abuts the test tunnel at the spring line. The roof
  // projects out over a curved pressure shutter instead of a separate sign.
  g.loft(
    rock,
    [
      [0.074, 0.156, 1.764, 0.071],
      [0.568, 0.143, 1.749, 0.052],
      [2.616, 0.107, 1.867, 0.041],
      [3.428, 0.131, 1.998, 0.027],
    ],
    [3.482, 0, -0.621],
    up,
  )
  g.loft(
    m.frame,
    [
      [2.586, 1.209, 1.774, 0.114],
      [2.79, 1.412, 2.05, 0.085],
      [3.433, 1.352, 2.116, 0.096],
      [3.662, 1.216, 1.876, 0.083],
    ],
    [2.369, 0, -0.468],
    up,
  )
  const canopy: V = [2.369, 3.023, 1.543]
  presswork(s, blue, canopy, front, 2.574, 0.813, 0.349, 0.169, 0.024, tin)
  presswork(s, black, add(canopy, [0, 0, 0.181]), front, 2.423, 0.667, 0.078, 0.137, 0.011)
  presswork(
    s,
    m.inlay,
    add(canopy, [-0.365, 0, 0.211]),
    front,
    1.627,
    0.619,
    0.086,
    0.11,
    0.016,
    gunmetal,
  )
  word(w, 'ARC', add(canopy, [-0.378, 0, 0.254]), 0.419, metal.ceramic(0xb2b6ac), fine)
  const dial = add(canopy, [0.783, 0, 0.198])
  g.turn(
    gunmetal,
    dial,
    [
      [0, 0.266],
      [0.038, 0.269],
      [0.088, 0.24],
      [0.091, 0.092],
      [0.096, 0],
    ],
    fine ? 31 : 10,
    front,
  )
  g.band(black, dial, 0.081, 0.124, 0.173, 0.08, 0.01, fine ? 23 : 10, front)
  if (fine) {
    for (let k = 0; k < 14; k++) {
      const a = (k * Math.PI) / 7
      const p = add(dial, [0.208 * Math.cos(a), 0.208 * Math.sin(a), 0.091])
      rivet(s, p, front, 0.013)
    }
    g.band(m.glass, dial, 0.091, 0.109, 0.077, 0, 0.005, 16, front)
    numerals(s, '31', add(dial, [0, 0, 0.109]), 0.067, m.glow)
    for (const a of sides) {
      const p = add(canopy, [-0.37 + 0.715 * a, -0.192, 0.254])
      socketHead(g, p, Z, 0.012, tin)
      weep(g, p, [0.013, -0.092, 0], Z, 0.021, 17)
    }
  }
  for (let j = 0; j < 3; j++) {
    const y = 2.392 + j * 0.127
    g.box(j === 0 ? m.inlay : m.trim, [2.239, y, 0.928], [2.311, 0.123, 0.121], 0.014)
    if (fine) {
      g.box(blue, [2.239, y, 0.996], [2.068, 0.077, 0.032], 0.007)
      for (let k = 0; k < 12; k++) g.box(tin, [1.304 + 0.168 * k, y, 1.013], [0.024, 0.044, 0.009])
    }
  }
  const light: V = [2.232, 2.609, 0.842]
  presswork(s, m.glow, light, up, 1.67, 0.219, 0.098, 0.044, 0.009)
  w.lamp([2.232, 2.493, 0.842], 0xf4cd86, 0.927, -0.814)
  for (const a of sides) {
    const x = 2.236 + a * 1.158
    g.box(m.frame, [x, 1.862, 0.937], [0.154, 1.674, 0.238], 0.029)
    if (fine) {
      g.box(tin, [x, 1.808, 1.053], [0.122, 1.331, 0.051], 0.011)
      for (let j = 0; j < 7; j++)
        g.box(j === 1 ? warning : m.inlay, [x, 1.311 + 0.173 * j, 1.077], [0.09, 0.128, 0.022], 0.006)
    }
  }
  if (!fine) return
  // Two vertical accumulator bulges break the outer wing's silhouette.
  for (let i = 0; i < 2; i++) {
    const z = -1.627 + i * 1.344
    g.turn(
      gunmetal,
      [3.459, 0, z],
      [
        [0.317, 0.17],
        [0.473, 0.306],
        [2.724, 0.301],
        [2.916, 0.187],
        [3.03, 0.128],
      ],
      20,
      up,
    )
    for (const y of [0.583, 0.794, 2.082, 2.627]) {
      g.band(y < 0.7 ? marker : m.trim, [3.459, y, z], -0.046, 0.048, 0.329, 0.278, 0.007, 20, up)
    }
    formedTube(
      g,
      copper,
      [
        [3.438, 2.56, z],
        [3.671, 2.56, z],
        [3.671, 3.336, z],
        [3.381, 3.336, z],
      ],
      0.026,
      0.061,
      10,
    )
  }
  for (let i = 0; i < 4; i++) {
    const p: V = [1.512 + i * 0.514, 3.607, -0.483]
    presswork(s, m.panel, p, up, 0.482, 3.482, 0.159, 0.062, 0.008, tin)
    for (let q = 0; q < 8; q++)
      g.box(blue, add(p, [0, 0.079, -1.258 + 0.349 * q]), [0.317, 0.019, 0.161], 0.006)
  }
}

function heatExchange(s: Shop) {
  const { g, m } = s
  const x = -3.168
  // Coolant lines are shielded below the ring. A split, replaceable guard
  // lets the technicians remove the hose without stripping the nozzle array.
  for (let i = 0; i < 4; i++) {
    const h = 0.358 + 0.149 * i
    formedTube(
      g,
      i === 1 ? copper : tin,
      [
        [x - 0.133, h, -1.554],
        [x + 0.062, h, -1.554],
        [x + 0.062, h, 1.866],
        [x - 0.161, h, 1.866],
      ],
      0.025,
      0.076,
      10,
    )
    for (const z of [-1.134, 0.106, 1.482]) {
      g.band(dry, [x + 0.062, h, z], -0.028, 0.031, 0.04, 0.022, 0.004, 12, front)
      g.box(blue, [x - 0.026, h, z], [0.161, 0.052, 0.077], 0.009)
    }
  }
  for (const z of [-0.719, 0.589]) {
    const p: V = [x + 0.074, 0.549, z]
    presswork(s, rock, p, [X, Y, Z], 0.704, 0.841, 0.073, 0.034, 0.009, tin)
    cornerBolts(s, add(p, [0.0365, 0, 0]), [X, Y, Z], 0.639, 0.762, 0.011)
    for (let i = 0; i < 8; i++) {
      const h = 0.319 + 0.067 * i
      g.box(i > 5 ? gunmetal : m.inlay, [x + 0.111, h, z], [0.023, 0.032, 0.643], 0.006)
    }
  }
  // A retractable optical head hangs from the tunnel's inner race.
  const mast: V = [-1.231, 3.521, 0.251]
  g.turn(
    m.frame,
    mast,
    [
      [-0.261, 0.092],
      [-0.131, 0.093],
      [-0.082, 0.146],
      [0.301, 0.163],
    ],
    19,
    up,
  )
  presswork(s, m.inlay, add(mast, [0, -0.307, 0.023]), front, 0.429, 0.227, 0.411, 0.062, 0.011, tin)
  for (const a of sides) {
    const lens = add(mast, [a * 0.093, -0.306, 0.231])
    g.band(black, lens, -0.021, 0.036, 0.067, 0.028, 0.006, 15, front)
    g.band(m.glass, lens, -0.004, 0.031, 0.051, 0, 0.009, 17, front)
  }
  strand(
    g,
    dry,
    bezier(
      add(mast, [-0.143, -0.219, 0.027]),
      [-1.416, 3.389, 0.795],
      [-1.815, 3.078, 0.617],
      [-2.611, 3.503, 0.619],
      22,
    ),
    0.021,
    9,
  )
  const vent: V = [3.712, 3.102, -0.348]
  presswork(s, m.trim, vent, [X, Y, Z], 0.468, 3.136, 0.075, 0.054, 0.012)
  for (let j = 0; j < 16; j++) {
    const p = add(vent, [0.036, 0, -1.416 + 0.19 * j])
    g.box(black, p, [0.046, 0.369, 0.149], 0.01)
    g.box(
      shade(gunmetal, 0.979 + 0.078 * Math.cos(j)),
      add(p, [0.024, 0, -0.038]),
      [0.034, 0.297, 0.031],
      0.006,
    )
  }
  scuff(g, [-3.564, 0.454, 2.22], [-3.404, 0.433, 2.22], Z, 0.014, 7)
}

export function bore(s: Shop) {
  tunnel(s)
  hatch(s)
  if (s.fine) heatExchange(s)
}
