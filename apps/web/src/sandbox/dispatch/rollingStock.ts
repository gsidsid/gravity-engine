import { indexRailGlass } from '../citykit/fabric/railGlass'
import { trunkShell, intercityCab } from '../citykit/rail/intercity'
import { trunkRoof } from '../citykit/rail/intercityRoof'
import { cut } from './bores'
import { threshold } from './platforms'
import { type Works, tile } from '../port/kit'
import { legend, label } from '../port/legends'
import type { V } from '../vessel/geometry'
import {
  Rig,
  type XY,
  signs,
  steel,
  iron,
  graphite,
  gasket,
  alloy,
  brass,
  chrome,
  metal,
  glass,
  saloonGlass,
  scan,
  up,
} from '../motorpool/shop'

type Body = 'cab' | 'saloon' | 'tail' | 'reverse'
const polar = { cream: 0xc4d1d2, paint: 0x364e66, line: 0xe16a31, glass: 0x203e4f }
const range = { cream: 0xc2b89e, paint: 0x405657, line: 0xc78c37, glass: 0x253e42 }
type Livery = typeof range

/** Paired induction shoes sit on the actual tracks, offset to the
 * two terminal gauges. The lower recess stays visible behind the skirt. */
function drive(r: Rig, s: number, z: number) {
  const a = s * (r.frost ? 1.68 : 1.859)
  r.box(graphite, a, 0.435, z, 0.872, 0.858, 5.024, 0.126)
  r.cheek(
    steel,
    s,
    2.365 * s,
    [
      [z - 2.348, 0.34],
      [z - 2.149, 0.712],
      [z + 2.172, 0.712],
      [z + 2.36, 0.342],
      [z + 2.171, 0.164],
      [z - 2.174, 0.164],
    ],
    0.433,
    0.034,
    metal,
    0.069,
  )
  if (!r.near) return
  for (const t of signs) {
    const v = z + t * 1.759
    r.socket(iron, [2.362 * s, 0.434, v], [s, 0, 0], 0.219, 0.058)
    r.pipe(alloy, [1.917 * s, 0.657, v], [1.917 * s, 1.081, v], 0.153, 12)
    for (let k = 0; k < 4; k++)
      r.pipe(graphite, [1.917 * s, 0.72 + k * 0.086, v], [1.917 * s, 0.763 + k * 0.086, v], 0.227, 16)
  }
  for (const h of [0.251, 0.392, 0.533]) {
    r.pipe(alloy, [s * 2.371, h, z - 1.344], [s * 2.371, h, z + 1.344], 0.043, 9)
    for (let j = -2; j <= 2; j++)
      r.pipe(
        iron,
        [s * 2.371, h, z + j * 0.586 - 0.034],
        [s * 2.371, h, z + j * 0.586 + 0.034],
        0.052,
        8,
      )
  }
}

function leaf(r: Rig, s: number, z: number, hand: number, l: Livery) {
  const v = z + hand * 0.612
  r.cheek(
    l.paint,
    s,
    s * 2.489,
    [
      [v - 0.604, 1.27],
      [v - 0.604, 3.706],
      [v - 0.454, 3.842],
      [v + 0.468, 3.842],
      [v + 0.604, 3.715],
      [v + 0.604, 1.27],
    ],
    0.058,
    0.014,
    metal,
    0.049,
  )
  // The drive roller remains engaged with the headstock even when
  // the leaf has traversed to the outer edge of its guide.
  r.box(iron, s * 2.432, 3.866, v + 0.154 * hand, 0.098, 0.187, 0.311, 0.021)
  const pane: XY[] = [
    [v - 0.411, 2.312],
    [v - 0.411, 3.528],
    [v + 0.405, 3.528],
    [v + 0.405, 2.193],
    [v - 0.271, 2.193],
  ]
  r.cheek(l.glass, s, s * 2.506, pane, 0.023, 0.004, glass, 0.087)
  if (!r.near) return
  const rim = [...pane, pane[0]].map(([u, y]): V => [s * 2.515, y, u])
  r.hose(gasket, rim, 0.038, 11)
  r.pipe(alloy, [s * 2.547, 1.974, v - 0.323], [s * 2.547, 1.974, v + 0.323], 0.023, 11)
  for (const t of signs) {
    r.screw([2.491 * s, 1.434, v + t * 0.428], [s, 0, 0], 0.022)
    r.pipe(iron, [s * 2.481, 1.974, v + t * 0.288], [s * 2.551, 1.974, v + t * 0.288], 0.037, 11)
  }
  r.box(iron, s * 2.507, 2.436, v + hand * 0.551, 0.061, 2.191, 0.077, 0.021)
  r.strip([s * 2.546, 2.032, v + hand * 0.553], [s * 2.546, 2.457, v + hand * 0.553], [s, 0, 0], 0.032)
  if (hand === s) legend(r.g.g, label.warning, [s * 2.535, 1.714, v], 0.808, 0.202, 0, [0, 0, -s])
  else {
    r.box(iron, 2.494 * s, 1.691, v, 0.044, 0.263, 0.639, 0.041)
    for (let j = -2; j <= 2; j++)
      r.box(steel, 2.522 * s, 1.688 + j * 0.041, v, 0.029, 0.018, 0.538, 0.006)
  }
}

/** Both sliding leaves on one hand share an actuator and a transform.
 * The hardware is handed in world space by the pose, even on the tail. */
export function doors(g: Works, ice: boolean, hand: number, near: boolean) {
  const start = g.g.pos.length / 3
  const l = ice ? polar : range
  const r = new Rig(g, 'carrier', {
    site: ice ? 'frost' : 'range',
    detail: near ? 'near' : 'road',
    paint: l.cream,
  })
  for (const t of signs) leaf(r, 1, threshold * t, hand, l)
  indexRailGlass(g, start, ice)
}

function passage(r: Rig, s: number, z: number, l: Livery) {
  // Trim all overlapping shells, including the cab shoulder. The opposite
  // doors stay locked. The full-width vehicle floor is above the bogies.
  const a = s > 0 ? -1.976 : -2.801,
    b = s > 0 ? 2.801 : 1.976
  cut(r.g, [a, 1.146, z - 1.146], [b, 3.887, z + 1.146])
  r.box(steel, s * 0.216, 1.174, z, 4.592, 0.154, 2.356, 0.018)
  r.box(graphite, s * 0.219, 3.875, z, 4.631, 0.154, 2.387, 0.018)
  r.box(iron, -1.936 * s, 2.51, z, 0.188, 2.746, 2.399, 0.067)
  for (const t of signs) {
    const v = z + 1.153 * t
    r.box(iron, s * 0.237, 2.508, v, 4.57, 2.797, 0.138, 0.033)
    r.box(gasket, 2.393 * s, 2.533, v, 0.114, 2.762, 0.203, 0.042)
    if (!r.near) continue
    r.box(l.paint, s * 0.11, 2.518, z + t * 1.018, 3.712, 2.413, 0.167, 0.073)
    r.box(steel, s * 0.206, 1.491, z + t * 0.919, 3.544, 0.183, 0.111, 0.024)
    r.box(l.line, s * 0.105, 2.254, z + t * 0.906, 3.651, 0.128, 0.108, 0.021)
    r.hose(
      alloy,
      [
        [s * 1.718, 1.252, z + t * 0.787],
        [s * 1.718, 2.763, z + t * 0.787],
        [s * 1.689, 2.859, z + t * 0.787],
        [s * 1.596, 2.907, z + t * 0.787],
        [-1.341 * s, 2.907, z + t * 0.787],
        [-1.503 * s, 2.941, z + t * 0.787],
        [-1.548 * s, 3.087, z + t * 0.787],
        [-1.548 * s, 3.864, z + t * 0.787],
      ],
      0.041,
      13,
    )
    r.pipe(brass, [1.718 * s, 1.271, z + t * 0.787], [1.718 * s, 1.446, z + t * 0.787], 0.07, 16)
    for (const k of [-1, 1]) {
      const x = s * (0.144 + 1.055 * k)
      r.box(iron, x, 2.61, z + t * 0.911, 0.972, 1.92, 0.099, 0.036)
      r.box(l.cream, x, 2.714, z + t * 0.862, 0.91, 1.661, 0.078, 0.029)
    }
    r.strip([-1.614 * s, 3.777, z + 0.47 * t], [2.256 * s, 3.777, z + 0.47 * t], [0, -1, 0], 0.129)
    r.strip([-1.336 * s, 1.267, z + 0.832 * t], [2.341 * s, 1.267, z + 0.832 * t], up, 0.067, scan)
  }
  // With the outer leaves open, the opposite pressure doors are visible
  // through the whole passage even beyond the near mesh handoff. Keep
  // their three seated layers, dropping the grip and plaque at distance.
  for (const t of signs) {
    const v = z + t * 0.452
    r.box(l.paint, -1.786 * s, 2.471, v, 0.149, 2.509, 0.876, 0.079)
    r.box(gasket, -1.689 * s, 2.633, v, 0.092, 1.337, 0.641, 0.088)
    r.cheek(
      l.glass,
      s,
      -1.631 * s,
      [
        [v - 0.263, 2.043],
        [v - 0.263, 3.22],
        [v + 0.261, 3.22],
        [v + 0.261, 2.043],
      ],
      0.043,
      0.013,
      glass,
      0.084,
    )
    if (!r.near) continue
    r.pipe(alloy, [-1.577 * s, 1.934, v - 0.248], [-1.577 * s, 1.934, v + 0.248], 0.03, 10)
    for (const k of signs)
      r.pipe(iron, [-1.728 * s, 1.934, v + k * 0.216], [-1.566 * s, 1.934, v + k * 0.216], 0.041, 10)
  }
  if (!r.near) return
  r.box(iron, -1.627 * s, 3.515, z, 0.218, 0.419, 1.528, 0.056)
  legend(r.g.g, label.warning, [-1.468 * s, 3.516, z], 1.257, 0.296, 0.32, [0, 0, -s])
  r.g.roof(tile.grating, 0.749 * s, 1.259, z, 1.85, 1.335, 0x929b9d)
  r.g.lamp([0.839 * s, 3.447, z], 0xffedc3, 3.791, -0.77)
}

function vestibule(r: Rig, s: number, z: number, l: Livery, board: boolean) {
  if (board) passage(r, s, z, l)
  else {
    r.box(gasket, s * 2.364, 2.57, z, 0.121, 2.858, 2.523, 0.091)
    for (const h of signs) leaf(r, s, z, h, l)
  }
  r.box(alloy, s * 2.517, 1.188, z, 0.43, 0.132, 2.585, 0.038)
  r.box(l.line, s * 2.524, 3.943, z, 0.276, 0.121, 2.287, 0.024)
  if (board) {
    r.box(iron, s * 2.472, 4.039, z, 0.307, 0.114, 4.613, 0.022)
    r.box(alloy, s * 2.628, 4.027, z, 0.073, 0.081, 4.439, 0.014)
    for (const t of signs) {
      r.box(steel, s * 2.394, 3.981, z + t * 2.24, 0.461, 0.248, 0.134, 0.023)
      if (r.near) r.screw([s * 2.639, 3.973, z + t * 2.24], [s, 0, 0], 0.029)
    }
  }
  if (!r.near) return
  for (const t of signs) {
    r.pipe(chrome, [s * 2.422, 1.069, z + 1.138 * t], [s * 2.697, 1.069, z + 1.138 * t], 0.032, 9)
    r.box(iron, s * 2.659, 1.041, z + 0.565 * t, 0.121, 0.092, 1.173, 0.022)
  }
}

/** Split reflective glazing under a continuous eave. Exposed gasket,
 * structural mullion, sill and anti-drip rail stay on separate planes. */
function saloon(r: Rig, s: number, l: Livery) {
  const panel = (x: number, y: number, z: number, w: number, h: number, d: number, m: number) => {
    r.box(m, x * s, y, z, w, h, d, 0.03)
  }
  panel(2.379, 2.93, 0, 0.102, 1.988, 11.749, gasket)
  panel(2.457, 1.889, 0, 0.203, 0.173, 11.794, l.line)
  panel(2.439, 3.941, 0, 0.211, 0.127, 11.842, iron)
  for (let i = -3; i <= 3; i++) {
    const z = i * 1.649
    const pane: XY[] = [
      [z - 0.779, 2.294],
      [z - 0.779, 3.549],
      [z - 0.647, 3.759],
      [z + 0.728, 3.759],
      [z + 0.771, 3.626],
      [z + 0.771, 2.179],
      [z - 0.601, 2.179],
    ]
    if (r.near) r.cheek(l.glass, s, s * 2.474, pane, 0.076, 0.019, saloonGlass, 0.085)
    else
      r.skin(
        l.glass,
        pane.map(([u, y]): V => [2.474 * s, y, u]),
        [s, 0, 0],
        saloonGlass,
      )
    if (!r.near) continue
    panel(2.467, 2.877, z - 0.837, 0.184, 1.92, 0.086, steel)
    panel(2.526, 3.747, z, 0.123, 0.048, 1.589, alloy)
    panel(2.553, 2.035, z, 0.279, 0.061, 1.619, iron)
    if (i === 1 || i === -2)
      r.strip([2.573 * s, 3.863, z - 0.627], [2.573 * s, 3.863, z + 0.647], [s, 0, 0], 0.024, scan)
    const y0 = r.frost ? 1.102 : 0.923
    r.cheek(
      i === 0 ? l.line : l.paint,
      s,
      2.505 * s,
      [
        [z - 0.798, 1.742],
        [z - 0.798, y0 + 0.111],
        [z - 0.712, y0],
        [z + 0.78, y0],
        [z + 0.78, 1.57],
        [z + 0.548, 1.742],
      ],
      0.153,
      0.026,
      metal,
      0.058,
    )
    for (const t of signs) r.screw([s * 2.508, 1.305, z + 0.611 * t], [s, 0, 0], 0.026)
    if (i % 3 === 0)
      for (let k = 0; k < 6; k++) panel(2.524, 1.177 + k * 0.077, z, 0.059, 0.03, 0.741, graphite)
  }
}

export function carriage(g: Works, ice: boolean, type: Body, near: boolean) {
  const start = g.g.pos.length / 3
  const cab = type !== 'saloon',
    l = ice ? polar : range
  const r = new Rig(g, 'carrier', {
    site: ice ? 'frost' : 'range',
    detail: near ? 'near' : 'road',
    paint: l.cream,
  })
  const front = cab ? 8.372 : 11.214
  trunkShell(r,l,front)
  r.box(iron, 0, 0.937, 0, 4.761, 0.372, 18.73, 0.121)
  for (const s of signs) {
    drive(r, s, 6.051)
    drive(r, s, -6.051)
    saloon(r, s, l)
    r.box(l.paint, 2.342 * s, 1.315, -9.701, 0.277, 0.687, 2.512, 0.067)
    if (!cab) r.box(l.paint, 2.342 * s, 1.315, 9.701, 0.277, 0.687, 2.512, 0.067)
    r.box(l.paint, s * 2.09, 4.189, cab ? -1.319 : 0, 0.582, 0.389, cab ? 18.941 : 21.943, 0.079)
    if (!near) continue
    for (const q of cab ? [-1] : signs) {
      const v = 9.712 * q
      r.cheek(
        l.paint,
        s,
        2.429 * s,
        [
          [v - 1.096, 1.739],
          [v - 1.096, 3.633],
          [v + 0.877, 3.633],
          [v + 1.096, 3.39],
          [v + 1.096, 1.739],
        ],
        0.177,
        0.024,
        metal,
        0.076,
      )
      legend(g.g, label.transit, [2.46 * s, 2.664, v], 1.637, 0.391, 0.23, [0, 0, -s])
      r.strip([2.436 * s, 3.521, v - 0.838], [2.436 * s, 3.521, v + 0.838], [s, 0, 0], 0.041)
    }
  }
  for (const q of cab ? [-1] : signs) {
    r.box(iron, 0, 2.488, 11.352 * q, 3.202, 3.349, 0.247, 0.161)
    r.box(graphite, 0, 2.469, 11.597 * q, 2.376, 3.137, 0.282, 0.107)
    r.pipe(steel, [0, 0.537, q * 9.243], [0, 0.537, q * 11.798], 0.256, 14)
    if (near)
      for (let j = 0; j < 4; j++)
        r.box(steel, 0, 2.451, (11.462 + j * 0.083) * q, 2.667, 3.174, 0.042, 0.018)
  }
  trunkRoof(r, l)
  if (cab) intercityCab(r, l, type === 'tail')
  const side = type === 'tail' || type === 'reverse' ? -1 : 1
  for (const z of [-threshold, threshold]) {
    vestibule(r, -side, z, l, false)
    vestibule(r, side, z, l, true)
  }
  indexRailGlass(g, start, ice)
}
