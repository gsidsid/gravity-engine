// Heat recovery underpass. Air from the return wall is drawn through
// two roof cartridges and down the opposite side behind the orchids.
// Recessed heater cassettes keep exposed roots off the cold concrete.
import { add, type V, Y, Z } from '../../../vessel/geometry'
import { metal, formedTube, gland } from '../../../port/metalwork'
import { type Bed, sides, up, out, shade, blade, polar } from './botany.ts'
import { mistPorts, rosette, emitter, felt, rail } from './misters.ts'
import {
  gasket,
  pipe,
  iron,
  left,
  right,
  facingBack,
  boltGrid,
  dull,
  cloth,
  lip,
  zinc,
} from './marsh.ts'
import { cast, basalt, slag } from '../mineral.ts'
import { socketHead, tau } from '../form.ts'
import { scuff, weep } from '../wear.ts'

const tempered = metal.satin(0x627178)
const scale = metal.grit(0x6c706c)
const frost = metal.ceramic(0x999f99)
const ink = metal.enamel(0x303f47)
const black = metal.satin(0x303434)
const graphite = metal.carbon(0x363d3d)
const wool = metal.cord(0x464948)
const amber = metal.optic(0xcea472)
const brassPlate = metal.turned(0x897358)
const sight = metal.glass(0x344344)
const band = metal.enamel(0x925440)

function walls(b: Bed, s: number) {
  const { g, fine } = b
  const x = s * rail
  const p: V = [x, 0, -0.052]
  // The boots project into the walk. Each tapered front cheek terminates
  // at a black reveal below the beam. Behind them the wall folds inward.
  g.loft(
    graphite,
    [
      [0, 0.467, 1.406, 0.112],
      [0.084, 0.522, 1.467, 0.105],
      [0.176, 0.511, 1.441, 0.117],
    ],
    p,
    up,
  )
  g.loft(
    black,
    [
      [0.157, 0.501, 1.429, 0.091],
      [0.38, 0.559, 1.495, 0.143],
      [0.681, 0.481, 1.46, 0.117],
    ],
    p,
    up,
  )
  if (s < 0) {
    cast(g, scale, [-2.485, 1.934, 1.326], out, 0.619, 3.419, 0.443, fine, {
      ties: [1, 4],
      batter: [0.061, -0.083],
      lot: 371,
    })
    cast(g, basalt, [-1.983, 0.518, 1.407], out, 0.713, 0.619, 0.517, fine, {
      ties: [1, 1],
      batter: [0.023, -0.044],
      lot: 412,
    })
  } else {
    cast(g, slag, [2.149, 1.001, 1.436], out, 1.351, 1.578, 0.567, fine, {
      ties: [2, 2],
      batter: [0.113, 0.049],
      lot: 382,
    })
    cast(g, scale, [2.467, 2.672, 1.324], out, 0.551, 1.872, 0.391, fine, {
      ties: [1, 3],
      batter: [-0.182, 0.018],
      lot: 114,
    })
  }
  cast(g, basalt, [x, 1.892, -1.373], facingBack, 0.962, 3.351, 0.387, fine, {
    ties: [1, 3],
    batter: s === -1 ? [-0.089, 0.027] : [0.045, -0.115],
    lot: s + 317,
  })
  g.loft(
    ink,
    [
      [0.562, 0.433, 1.173, 0.104],
      [1.176, 0.394, 1.225, 0.092, s * 0.062],
      [2.511, 0.341, 1.189, 0.052, s * 0.14],
      [3.217, 0.416, 1.276, 0.036, s * 0.083],
      [3.646, 0.623, 1.319, 0.054, -s * 0.158],
    ],
    p,
    up,
  )
  g.loft(
    graphite,
    [
      [2.69, 0.204, 1.103, 0.03],
      [3.183, 0.318, 1.133, 0.028, -s * 0.107],
      [3.514, 0.56, 1.26, 0.036, -s * 0.355],
      [3.889, 0.662, 1.362, 0.031, -s * 0.481],
    ],
    [x, 0, -0.015],
    up,
  )
  // Boot heat and two lower louvers, facing the central passage.
  const seat: V = [s * 1.863, 0.409, -0.079]
  g.box(tempered, seat, [0.496, 0.411, 1.988], 0.037)
  g.box(gasket, add(seat, [-0.237 * s, 0, 0]), [0.113, 0.231, 1.845], 0.023)
  for (const j of sides)
    g.box(s === 1 ? zinc : iron, add(seat, [-0.294 * s, 0.048 * j, 0]), [0.068, 0.049, 1.776], 0.006)
  const deflector: V = [s * 1.885, 0.696, -0.079]
  g.box(black, deflector, [0.651, 0.254, 2.036], 0.028)
  g.box(tempered, add(deflector, [-0.009 * s, 0.072, 0]), [0.636, 0.163, 1.969], 0.018)
  // Outer return flap. A third support is behind the access shutter.
  const cover: V = [s * 2.727, 1.941, -0.099]
  g.box(black, cover, [0.177, 2.599, 1.963], 0.036)
  const frame = s === 1 ? right : left
  for (const j of sides) {
    const door = add(cover, [0.064 * s, 0.028, 0.45 * j])
    g.box(s === 1 ? ink : iron, door, [0.089, 2.399, 0.867], 0.013)
    g.box(graphite, add(door, [0.026 * s, 0.701, 0.044]), [0.084, 0.511, 0.651], 0.016)
    const count = fine ? 12 : 6
    for (let i = 0; i < count; i++) {
      const h = 0.412 / count
      g.box(
        tempered,
        add(door, [0.064 * s, 0.505 + i * h, 0.043]),
        [0.053, h * 0.513, 0.56],
        fine ? 0.003 : 0,
      )
    }
    if (!fine) continue
    boltGrid(b, add(door, [0.0445 * s, 0, 0]), frame, 0.724, 2.24, 0.016)
    const grip = add(door, [0.021 * s, -0.125, -0.309 * j])
    formedTube(
      g,
      pipe,
      [
        add(grip, [0, 0.171, 0]),
        add(grip, [0.071 * s, 0.171, 0]),
        add(grip, [0.071 * s, -0.171, 0]),
        add(grip, [0, -0.171, 0]),
      ],
      0.014,
      0.031,
      9,
    )
    weep(g, add(door, [0.0445 * s, 1.104, 0.358]), [0, -0.226, 0.006], [s, 0, 0], 0.018, 43 + s + j)
  }
}

// Heat exchangers sit in a continuous beam. The top side can be opened
// into the service zone above without taking down the heated grow bays.
function plenum(b: Bed) {
  const { g, fine } = b
  const p: V = [-0.081, 3.819, -0.027]
  g.loft(
    black,
    [
      [-0.309, 2.473, 1.239, 0.144],
      [-0.224, 2.648, 1.366, 0.139],
      [0.118, 2.726, 1.414, 0.113],
      [0.242, 2.658, 1.379, 0.116],
    ],
    p,
    up,
  )
  g.loft(
    tempered,
    [
      [-0.101, 2.697, 1.382, 0.077],
      [-0.058, 2.72, 1.452, 0.073],
      [0.168, 2.749, 1.497, 0.052],
      [0.191, 2.668, 1.47, 0.061],
    ],
    p,
    up,
  )
  // Raised cowl over the intake side. The roof deck steps down at
  // the centreline to uncover the two long filter access hatches.
  g.loft(
    graphite,
    [
      [3.93, 0.996, 1.401, 0.104],
      [4.192, 1.012, 1.359, 0.126],
      [4.453, 0.817, 1.211, 0.099, -0.16, 0.054],
    ],
    [-1.588, 0, -0.021],
    up,
  )
  g.box(iron, [-1.784, 4.443, -0.089], [1.543, 0.093, 2.346], 0.026)
  for (const i of sides) {
    const p: V = [0.985, 4.076, 0.638 * i]
    g.box(graphite, p, [2.826, 0.196, 1.231], 0.037)
    g.box(i === -1 ? pipe : ink, add(p, [0, 0.093, 0]), [2.731, 0.068, 1.175], 0.019)
    const edge = add(p, [0, 0.127, 0])
    for (const k of sides) {
      g.box(tempered, add(edge, [0, 0, k * 0.447]), [2.602, 0.037, 0.134], 0.008)
      if (!fine) continue
      for (let j = -2; j <= 2; j++) socketHead(g, add(edge, [0.581 * j, 0.0185, k * 0.447]), Y, 0.014)
    }
  }
  const hatch: V = [-0.77, 3.914, 1.461]
  g.box(black, hatch, [2.038, 0.294, 0.086], 0.019)
  g.box(graphite, add(hatch, [0, 0.023, 0.048]), [1.946, 0.201, 0.076], 0.011)
  for (let j = 0; j < 4; j++)
    g.box(iron, add(hatch, [0, -0.044 + 0.042 * j, 0.081]), [1.871, 0.023, 0.042], 0.004)
  for (let i = 0; i < 5; i++) {
    const z = 1.014 - 0.504 * i
    g.box(i === 3 ? tempered : ink, [-0.092, 3.498, z], [2.581, 0.089, 0.432], 0.014)
    for (const s of sides) {
      const p: V = [s * 1.273, 3.435, z]
      g.box(gasket, p, [0.292, 0.123, 0.467], 0.009)
      g.box(iron, add(p, [0, -0.052, 0]), [0.206, 0.054, 0.421], fine ? 0.006 : 0)
      g.box(amber, add(p, [0, -0.077, 0]), [0.122, 0.021, 0.328], fine ? 0.004 : 0)
    }
  }
  if (!fine) return
  for (let j = -3; j <= 3; j++) {
    const p: V = [-1.79, 4.464, 0.293 * j]
    g.box(zinc, p, [1.653, 0.066, 0.107], 0.009)
    for (const s of sides) socketHead(g, add(p, [0.707 * s, 0.033, 0]), Y, 0.012)
  }
  const panel: V = [1.217, 3.917, 1.495]
  g.box(ink, panel, [1.258, 0.236, 0.093], 0.016)
  const front = add(panel, [0, 0, 0.0465])
  boltGrid(b, front, out, 1.151, 0.162, 0.015)
  scuff(g, add(front, [0.171, 0.084, 0]), add(front, [0.32, 0.089, 0]), Z, 0.009, 971)
  g.box(gasket, front, [0.891, 0.126, 0.032], 0.006)
  for (let j = -4; j <= 4; j++)
    g.box(j === 3 ? band : zinc, add(front, [j * 0.091, 0, 0.018]), [0.056, 0.062, 0.013], 0.004)
}

function row(b: Bed, s: number, index: number, h: number, z: number, spread: number) {
  const { fine, g } = b
  const x = s * (1.591 + index * 0.013)
  const p: V = [x, h, z]
  const rack = add(p, [0.214 * s, -0.147, 0])
  const cell = add(p, [0.112 * s, -0.047, 0])
  g.loft(
    black,
    [
      [-0.212, 0.211, 0.239, 0.032, 0.087 * s],
      [-0.091, 0.397, 0.329, 0.042],
      [0.014, 0.453, 0.354, 0.036],
    ],
    rack,
    up,
  )
  g.box(tempered, rack, [0.939, 0.094, 0.72], 0.016)
  g.box(felt, cell, [0.572, 0.161, 0.559], 0.016)
  const face = add(cell, [-s * 0.271, -0.016, 0])
  g.box(wool, face, [0.097, 0.184, 0.557], 0.013)
  g.box(iron, add(face, [-0.036 * s, -0.021, 0]), [0.071, 0.08, 0.593], fine ? 0.011 : 0)
  g.box(frost, add(face, [-0.061 * s, -0.003, 0]), [0.041, 0.046, 0.433], fine ? 0.006 : 0)
  for (const t of sides) {
    const slot = add(rack, [0.084 * s, 0.012, 0.261 * t])
    g.beam(pipe, slot, add(slot, [0.281 * s, -0.267, 0]), 0.077, 0.072, 0.006)
    if (!fine) continue
    socketHead(g, add(face, [-0.0715 * s, -0.025, t * 0.241]), [-s, 0, 0], 0.013)
  }
  for (let j = 0; j < 5; j++) {
    const v = 2.38 * j + 0.92 * index - 0.217 * s
    const c = add(cell, polar(v, 0.174, 0.077))
    const h = 0.048 + 0.017 * Math.sin(v * 3.74)
    g.turn(
      shade(felt, 1.211 + 0.188 * Math.sin(v)),
      c,
      [
        [-0.026, 0],
        [0.014, 0.087],
        [h, 0.062],
        [h + 0.018, 0],
      ],
      fine ? 12 : 6,
      up,
    )
    for (let i = 0; i < (fine ? 5 : 3); i++) {
      const a = 2.399 * i + v
      blade(
        b,
        b.leaves[(i + j) % 3],
        b.leaves[0],
        c,
        a,
        0.194 + 0.096 * Math.sin(3.61 * v + i),
        0.073 + 0.123 * Math.cos(i + v),
        0.086,
        0.026,
        0.396,
        fine && i === 1,
      )
    }
  }
  rosette(
    b,
    p,
    s === 1 ? Math.PI - (z > 0 ? 0.254 : 0.006) : z > 0 ? 0.146 : -0.189,
    index + 1 + 3 * s,
    spread,
  )
}

export function heatgate(b: Bed) {
  for (const s of sides) walls(b, s)
  plenum(b)
  mistPorts(b, -1.119)
  supply(b)
  checkpoint(b)
  row(b, -1, 0, 1.143, 0.848, 0.793)
  row(b, -1, 1, 1.798, -0.318, 0.86)
  row(b, -1, 2, 2.374, 0.73, 0.818)
  row(b, 1, 0, 1.293, -0.446, 0.81)
  row(b, 1, 1, 2.081, 0.853, 0.898)
  row(b, 1, 2, 2.499, -0.487, 0.714)
}

// The insulated tail runs up from a mud strainer to the crown header.
// Distribution elbows bend down over the banks so no spray nozzle is
// directly over the walking line. All joints are reachable from the bays.
function supply(b: Bed) {
  const { g, fine } = b,
    n = fine ? 13 : 6
  for (const s of sides) {
    const x = s * rail
    const standpipe = s * 1.964
    const run = s * 1.464
    const collector: V = [standpipe, 0.765, -1.366]
    g.band(black, collector, -0.319, 0.32, 0.12, 0, 0.013, n, up)
    g.band(tempered, collector, -0.121, 0.244, 0.137, 0.091, 0.009, n, up)
    g.band(brassPlate, collector, 0.189, 0.253, 0.144, 0.097, 0.009, n, up)
    g.band(iron, collector, 0.281, 0.349, 0.096, 0, 0.006, 8, up)
    formedTube(g, cloth, [[x, 0.386, -1.366], [standpipe, 0.386, -1.366], collector], 0.056, 0.132, n)
    formedTube(
      g,
      pipe,
      [
        collector,
        [standpipe, 3.262, -1.366],
        [run, 3.262, -1.366],
        [run, 3.262, 1.086],
        [run, 3.506, 1.086],
      ],
      0.049,
      0.127,
      n,
    )
    for (const t of sides) {
      const z = 0.693 * t
      const pt: V = [run, 3.262, z]
      g.box(black, pt, [0.182, 0.116, 0.139], 0.011)
      g.beam(iron, [run, 3.304, z], [run, 3.567, z], 0.097, 0.091, 0.009)
      emitter(b, add(pt, [0, -0.046, 0]))
      const clip: V = [standpipe, 1.973 + 0.713 * t, -1.384]
      g.box(lip, clip, [0.286, 0.088, 0.118], 0.011)
      g.band(frost, clip, -0.072, 0.066, 0.079, 0.034, 0.006, n, up)
      if (!fine) continue
      socketHead(g, add(clip, [s * 0.101, 0, -0.059]), facingBack[0], 0.016)
      gland(g, add(pt, [0, 0, t * 0.166]), Z, 0.049, 13)
    }
    if (!fine) continue
    const p = add(collector, [0, 0.081, -0.142])
    g.band(gasket, p, -0.041, 0.033, 0.061, 0, 0.006, n, out)
    g.band(dull, p, -0.053, -0.027, 0.042, 0, 0.004, 8, out)
    socketHead(g, add(p, [0, 0, -0.053]), facingBack[0], 0.018)
    for (let i = 0; i < 6; i++) {
      const a = (tau * i) / 6
      socketHead(g, add(collector, [0.112 * Math.cos(a), 0.253, 0.112 * Math.sin(a)]), Y, 0.011)
    }
  }
}

function checkpoint(b: Bed) {
  const { g, fine } = b,
    n = fine ? 17 : 7
  // Thin stainless impact rail and an isolated frost-control module,
  // with a guarded contactor and a recessed Bourdon pressure gauge.
  const p: V = [1.952, 1.167, 1.411]
  g.loft(
    graphite,
    [
      [-0.107, 0.371, 0.441, 0.026],
      [0.031, 0.396, 0.437, 0.032],
      [0.097, 0.379, 0.426, 0.039],
    ],
    p,
    out,
  )
  const front = add(p, [0, 0, 0.101])
  g.box(ink, front, [0.691, 0.793, 0.048], 0.022)
  const glass = add(front, [-0.08, 0.142, 0.023])
  g.box(gasket, glass, [0.421, 0.235, 0.057], 0.016)
  g.box(sight, add(glass, [0, 0.003, 0.021]), [0.367, 0.18, 0.023], 0.012)
  for (let j = 0; j < 5; j++) {
    const h = 0.021 + 0.014 * (5 - j)
    g.box(
      j === 4 ? amber : zinc,
      add(glass, [-0.13 + j * 0.062, 0.041 - h * 0.5, 0.034]),
      [0.034, h, 0.007],
      0.002,
    )
  }
  const dial = add(front, [-0.122, -0.156, 0.018])
  g.band(black, dial, -0.026, 0.034, 0.127, 0, 0.011, n, out)
  g.band(brassPlate, dial, 0.023, 0.05, 0.112, 0.059, 0.007, n, out)
  g.band(sight, dial, 0.042, 0.053, 0.086, 0, 0.004, n, out)
  g.pipe(amber, add(dial, [-0.008, 0, 0.054]), add(dial, [0.047, 0.041, 0.054]), 0.004, 6)
  const lever = add(front, [0.133, -0.179, 0.027])
  g.box(black, lever, [0.169, 0.142, 0.036], 0.009)
  g.box(band, add(lever, [0, 0.021, 0.031]), [0.133, 0.041, 0.074], 0.009)
  const rail: V = [2.557, 0.967, 1.393]
  formedTube(
    g,
    tempered,
    [
      add(rail, [0, 0.733, -0.027]),
      add(rail, [0, 0.733, 0.139]),
      add(rail, [0, -0.413, 0.139]),
      add(rail, [0, -0.413, -0.07]),
    ],
    0.043,
    0.085,
    n,
  )
  for (const j of sides) {
    const clip = add(rail, [0, 0.162 + j * 0.387, 0.076])
    g.box(iron, clip, [0.17, 0.174, 0.196], 0.019)
    g.band(black, add(clip, [0, 0, 0.065]), -0.064, 0.063, 0.073, 0.031, 0.007, n, up)
  }
  // The extraction grille runs vertically on the deep western reveal.
  const slot: V = [-2.478, 1.94, 1.369]
  g.box(black, slot, [0.388, 2.353, 0.217], 0.019)
  g.box(graphite, add(slot, [0, 0, 0.108]), [0.322, 2.219, 0.081], 0.009)
  const count = fine ? 26 : 12
  for (let i = 0; i < count; i++) {
    const h = 1.968 / count
    g.box(
      shade(tempered, 0.914 + 0.099 * Math.cos(i)),
      add(slot, [0, -0.984 + h * (i + 0.5), 0.153]),
      [0.273, h * 0.413, 0.069],
      fine ? 0.004 : 0,
    )
  }
  if (!fine) return
  boltGrid(b, add(front, [0, 0, 0.024]), out, 0.581, 0.68, 0.014)
  scuff(g, add(front, [0.067, 0.338, 0.024]), add(front, [0.258, 0.341, 0.024]), Z, 0.008, 227)
  weep(g, add(front, [0.291, 0.322, 0.024]), [-0.004, -0.243, 0], Z, 0.015, 209)
  for (let i = 0; i < 9; i++) {
    const angle = 2.771 - 0.28 * i
    const dot = add(dial, [0.067 * Math.cos(angle), 0.067 * Math.sin(angle), 0.052])
    g.pipe(i === 0 ? band : dull, dot, add(dot, [0, 0, 0.003]), 0.005, 6)
  }
  for (const s of sides) {
    const tang = add(lever, [0.068 * s, 0, 0.026])
    g.box(iron, tang, [0.021, 0.139, 0.069], 0.006)
    const plate = add(slot, [0, 1.044 * s, 0.149])
    g.box(lip, plate, [0.354, 0.107, 0.054], 0.007)
    for (const j of sides) socketHead(g, add(plate, [j * 0.111, 0, 0.027]), Z, 0.015)
  }
}
