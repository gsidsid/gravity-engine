// Export-yard gantry. Wide pneumatic tyres keep the travelling frame
// afloat on uncured fill. The high front beam carries a reeved spreader,
// stabilized on a pair of push-pull stays to prevent the pane twisting.
import { add, mul, X, Y, Z, type Axes, type V } from '../../vessel/geometry'
import { formedTube } from '../../port/metalwork'
import { stamp } from '../civic/joinery.ts'
import { forge, shade, sides, skin, socketHead, strand, tau } from '../foundry/form.ts'
import { scuff, weep } from '../foundry/wear.ts'
import {
  aft,
  amber,
  ash,
  at,
  black,
  boot,
  bronze,
  chalk,
  chrome,
  cold,
  cylinder,
  hatch,
  hose,
  iron,
  lerp,
  line,
  nickel,
  nose,
  oxide,
  primer,
  red,
  side,
  stripe,
  transverse,
  trunnion,
  up,
  zinc,
  type Rig,
} from './fabrication.ts'
import { vacuum } from './seal.ts'

const wheelbase = [-1.766, 0.847]
function flotation(m: Rig, s: number, z: number) {
  const { g, fine, paint } = m,
    f = side(s)
  const hub: V = [s * 1.435, 0.591, z]
  // Wide casing, bead, manually changeable rim wedges and a sunken hub.
  const outline = [
    [-0.23, 0.313],
    [-0.269, 0.34],
    [-0.274, 0.411],
    [-0.267, 0.47],
    [-0.246, 0.51],
    [-0.218, 0.541],
    [-0.176, 0.553],
    [-0.092, 0.56],
    [0.111, 0.56],
    [0.191, 0.55],
    [0.224, 0.54],
    [0.25, 0.516],
    [0.264, 0.487],
    [0.269, 0.442],
    [0.273, 0.396],
    [0.265, 0.357],
    [0.248, 0.328],
    [0.23, 0.312],
  ]
  const steps = fine ? 44 : 14
  const bands = fine ? outline : outline.filter((_, k) => [0, 2, 5, 7, 8, 10, 14, 17].includes(k))
  const rows = bands.map(([d, r]) =>
    Array.from({ length: steps }, (_, i) => {
      const a = (tau * i) / steps
      return at(hub, f, d, r * Math.cos(a), r * Math.sin(a))
    }),
  )
  skin(g, rows, (i, k) => shade(boot, 0.9 + 0.14 * Math.sin(3.126 * k + i * 0.239)), true)
  skin(g, [rows[rows.length - 1], rows[0]], boot, true)
  const cleats = fine ? 28 : 16
  for (let k = 0; k < cleats; k++) {
    // Centreline of one tread falls exactly on the contact plane.
    const a = (tau * k) / cleats - Math.PI / 2
    const r: V = [0, Math.sin(a), -s * Math.cos(a)]
    const t: V = [0, Math.cos(a), s * Math.sin(a)]
    const profile: Axes = [f[0], t, r]
    const p = add(hub, mul(r, 0.566))
    if (fine) {
      for (const q of sides) {
        const stock = (k + q) % 7 === 0 ? ash : black
        g.loft(
          stock,
          [
            // The loaded block lies flat across a finite patch. Off the
            // ground the outer shoulder rolls away from the centre rib.
            [-0.119, 0.038, 0.021, 0.007, 0.041 * q],
            [-0.022, 0.037, 0.025, 0.007, -0.012 * q],
            [0.052, 0.038, k === 0 ? 0.025 : 0.0237, 0.007, -0.027 * q],
            [0.121, 0.031, 0.022, 0.008, -0.047 * q],
          ],
          add(p, mul(f[0], q * 0.114)),
          profile,
        )
      }
    } else {
      g.box(black, p, [0.469, 0.155, 0.05], 0, profile)
    }
  }
  const rim = fine ? 32 : 10
  g.band(iron, hub, -0.261, 0.187, 0.347, 0, 0.007, rim, f)
  g.turn(
    paint,
    hub,
    [
      [0.159, 0.299],
      [0.234, 0.323],
      [0.263, 0.349],
      [0.27, 0.349],
      [0.28, 0.302],
      [0.276, 0.287],
      [0.243, 0.265],
      [0.217, 0.254],
      [0.203, 0.227],
      [0.207, 0],
    ],
    rim,
    f,
  )
  g.band(zinc, hub, 0.197, 0.235, 0.202, 0, 0.017, rim, f)
  g.band(m.trim, hub, 0.216, 0.289, 0.147, 0, 0.009, rim, f)
  g.band(iron, hub, 0.264, 0.306, 0.091, 0, 0.009, 8, f)
  g.band(black, hub, -0.458, -0.225, 0.149, 0, 0.011, m.n, f)
  // Dust deflector hangs only over the work side of each tyre.
  const p: V = [s * 1.384, 1.233, z]
  g.loft(
    iron,
    [
      [-0.533, 0.211, 0.016, 0.006, 0, -0.199],
      [-0.313, 0.306, 0.022, 0.005, 0, -0.037],
      [-0.162, 0.347, 0.028, 0.009, 0, 0.003],
      [0.244, 0.324, 0.027, 0.009, 0, -0.009],
      [0.463, 0.246, 0.021, 0.008, 0, -0.111],
    ],
    p,
    nose,
  )
  for (const t of sides) {
    const root = add(p, [s * 0.147, -0.051, 0.261 * t])
    g.beam(iron, root, [s * 0.881, 1.052, z + 0.37 * t], 0.043, 0.076, 0.006)
    if (!fine) continue
    g.pipe(oxide, root, add(root, [0, 0.061, 0]), 0.033, 12)
    socketHead(g, add(root, [0, 0.061, 0]), Y, 0.019)
  }
  // Rolled hems along the fender crown. Perforations and a sprung
  // retaining bar trap the hanging neoprene between two thin flanges.
  for (const t of sides) {
    g.beam(black, add(p, [t * 0.239, -0.184, -0.501]), add(p, [t * 0.338, 0.009, -0.147]), 0.038, 0.029)
    g.beam(zinc, add(p, [t * 0.334, 0.019, -0.149]), add(p, [t * 0.295, 0.009, 0.298]), 0.032, 0.025)
    g.beam(black, add(p, [t * 0.287, 0.01, 0.302]), add(p, [t * 0.198, -0.149, 0.455]), 0.03, 0.024)
  }
  const apron = add(p, [s * 0.021, -0.151, 0.648])
  if (!fine) {
    g.beam(iron, add(p, [0, -0.089, 0.419]), apron, 0.033, 0.395)
    g.box(boot, add(apron, [0.004, -0.269, 0]), [0.446, 0.563, 0.026])
    g.box(iron, apron, [0.51, 0.071, 0.061])
    return
  }
  g.beam(zinc, add(p, [-0.193, -0.09, 0.412]), add(apron, [-0.181, 0, 0]), 0.039, 0.036, 0.004)
  g.beam(zinc, add(p, [0.192, -0.091, 0.414]), add(apron, [0.167, 0, 0]), 0.041, 0.04, 0.006)
  g.box(iron, apron, [0.511, 0.067, 0.087], 0.01)
  g.loft(
    boot,
    [
      [-0.562, 0.009, 0.207, 0.005, 0.016, 0.018],
      [-0.441, 0.011, 0.231, 0.004, 0.009, 0.013],
      [-0.151, 0.012, 0.229, 0.007, -0.007],
      [0.019, 0.012, 0.229, 0.006],
    ],
    apron,
    up,
  )
  for (let j = -3; j <= 3; j++) {
    const a = add(apron, [0.071 * j, 0, 0.0435])
    socketHead(g, a, Z, 0.012)
    if (j % 3)
      g.beam(
        ash,
        add(apron, [0.07 * j, -0.176, 0.003]),
        add(apron, [0.07 * j + 0.013, -0.485, 0.021]),
        0.012,
        0.012,
      )
    else weep(g, a, [0.002, -0.024, 0], Z, 0.017, j + 41)
  }
  // Anti-slip saddles above the two maintenance steps.
  for (let k = -2; k <= 2; k++) {
    g.beam(
      k === 0 ? oxide : black,
      add(p, [0.041 * k, 0.03, -0.112]),
      add(p, [0.041 * k - 0.009, 0.019, 0.238]),
      0.012,
      0.023,
      0.002,
    )
  }
  const scratch = add(p, [s * 0.229, 0.021458, 0.136])
  scuff(g, scratch, add(scratch, [-0.081 * s, 0.001633, -0.051]), Y, 0.021, Math.round(z * 163) + s)
  g.band(oxide, hub, 0.256, 0.283, 0.342, 0.322, 0.005, rim, f)
  g.band(ash, hub, 0.262, 0.275, 0.431, 0.418, 0.002, rim, f)
  g.band(ash, hub, 0.254, 0.274, 0.472, 0.449, 0.002, rim, f)
  g.band(chrome, hub, 0.294, 0.322, 0.059, 0, 0.005, 8, f)
  socketHead(g, at(hub, f, 0.322, 0, 0), f[0], 0.035)
  for (let j = 0; j < 10; j++) {
    const t = (tau * j) / 10
    const a = at(hub, f, 0.231, 0.173 * Math.cos(t), 0.173 * Math.sin(t))
    g.band(oxide, a, -0.015, 0.012, 0.022, 0, 0.003, 8, f)
    g.band(nickel, a, 0.009, 0.039, 0.017, 0, 0.003, 6, f)
    const b = at(hub, f, 0.272, 0.307 * Math.cos(t), 0.307 * Math.sin(t))
    g.band(zinc, b, -0.022, 0.014, 0.027, 0, 0.003, 8, f)
    g.band(black, b, 0.009, 0.024, 0.015, 0, 0.002, 6, f)
  }
  for (let j = 0; j < 14; j++) {
    const t = (tau * (j + 0.33)) / 14
    const center = at(hub, f, 0.265, 0.387 * Math.cos(t), 0.387 * Math.sin(t))
    g.pipe(ash, center, add(center, mul(f[0], 0.013)), 0.013, 6)
  }
}

function deck(m: Rig) {
  const { g, fine, paint } = m
  for (const z of wheelbase) {
    for (const s of sides) flotation(m, s, z)
    g.pipe(zinc, [-1.12, 0.592, z], [1.12, 0.592, z], 0.164, m.round)
    g.band(iron, [0, 0.591, z], -0.297, 0.352, 0.229, 0, 0.024, m.round, transverse)
    for (const s of sides) {
      const p: V = [s * 0.979, 0.596, z]
      g.box(black, p, [0.329, 0.426, 0.482], 0.019)
      g.box(paint, add(p, [0, 0.136, 0]), [0.241, 0.343, 0.542], 0.023)
      if (fine) {
        for (const q of sides) {
          g.band(zinc, p, 0.204, 0.306, 0.066, 0, 0.009, 10, q > 0 ? nose : aft)
          socketHead(g, add(p, [0, 0, q * 0.306]), [0, 0, q], 0.038)
        }
      }
    }
  }
  for (const s of sides) {
    const x = 0.93 * s
    g.box(paint, [x, 0.813, -0.397], [0.29, 0.222, 3.468], 0.023)
    g.box(iron, [x, 0.701, -0.465], [0.317, 0.078, 3.121], 0.009)
    const c: V = [s * 1.103, 0.783, -0.434],
      f = side(s)
    g.box(zinc, c, [0.193, 0.457, 0.759], 0.026)
    hatch(m, at(c, f, 0.096, 0, 0), f, 0.586, 0.302, black, s < 0 ? 'R1' : 'R2')
    if (!fine) continue
    for (const t of sides) {
      const p: V = [s * 1.119, 0.782, -0.448 + 0.568 * t]
      g.box(iron, p, [0.086, 0.286, 0.18], 0.025)
      g.band(oxide, p, 0.038, 0.084, 0.066, 0, 0.006, 14, f)
      socketHead(g, at(p, f, 0.084, 0, 0), f[0], 0.024)
    }
    const a: V = at(c, f, 0.238, -0.213, -0.336)
    const b: V = at(c, f, 0.238, 0.213, -0.336)
    formedTube(
      g,
      zinc,
      [at(c, f, -0.017, -0.213, -0.124), a, b, at(c, f, -0.017, 0.213, -0.124)],
      0.024,
      0.073,
      10,
    )
  }
  for (const z of [-1.402, -0.261, 0.554]) {
    g.box(iron, [0, 0.818, z], [1.847, 0.211, 0.272], 0.016)
  }
  g.loft(
    black,
    [
      [-2.176, 0.859, 0.065, 0.019, 0, 0.916],
      [-2.073, 0.967, 0.114, 0.024, 0, 0.886],
      [0.919, 0.933, 0.099, 0.034, 0, 0.876],
      [1.309, 1.044, 0.102, 0.037, 0, 0.919],
    ],
    [0, 0, 0],
    nose,
  )
}

// Two stages of counterweight, a diesel-electric winch set and its dust
// separator. Leave the middle lifting cover at its exact service datum.
function winch(m: Rig) {
  const { g, fine, paint, trim } = m
  const rear: V = [0, 1.113, -1.493]
  g.loft(
    iron,
    [
      [-0.761, 0.799, 0.084, 0.024, 0, -0.03],
      [-0.672, 0.994, 0.148, 0.044],
      [-0.455, 1.009, 0.194, 0.043],
      [0.248, 0.978, 0.168, 0.032],
      [0.469, 0.837, 0.081, 0.024],
    ],
    rear,
    nose,
  )
  g.box(black, add(rear, [0, 0.154, 0.099]), [1.73, 0.245, 0.861], 0.064)
  const cover: V = [0, 1.394, -1.402]
  g.box(zinc, cover, [0.629, 0.094, 0.524], 0.023)
  for (const s of sides) {
    const x = s * 0.683,
      c: V = [x, 1.408, -1.501]
    g.box(paint, c, [0.598, 0.47, 0.844], 0.024)
    const drum: V = [x, 1.712, -1.509]
    g.band(iron, drum, -0.26, 0.26, 0.157, 0, 0.014, m.round, transverse)
    g.band(oxide, drum, -0.206, 0.206, 0.18, 0, 0.009, m.round, transverse)
    for (const k of sides) {
      const ax = side(k)
      g.band(black, drum, 0.196, 0.236, 0.231, 0, 0.009, m.round, ax)
      g.band(nickel, drum, 0.225, 0.274, 0.174, 0, 0.017, m.round, ax)
      g.band(trim, drum, 0.268, 0.309, 0.096, 0, 0.009, m.n, ax)
      const dog = add(drum, [k * 0.256, -0.048, 0])
      g.box(iron, dog, [0.044, 0.249, 0.357], 0.024)
      if (fine) {
        g.band(zinc, drum, 0.302, 0.333, 0.052, 0, 0.006, 6, ax)
        socketHead(g, at(drum, ax, 0.333, 0, 0), ax[0], 0.032)
        for (let j = 0; j < 8; j++) {
          const a = (tau * j) / 8
          const p = at(drum, ax, 0.111, 0.136 * Math.sin(a), 0.136 * Math.cos(a))
          g.band(black, p, 0.147, 0.187, 0.017, 0, 0.002, 6, ax)
        }
      }
    }
    const block: V = [x, 1.327, -1.895]
    g.box(black, block, [0.527, 0.376, 0.149], 0.017)
    const louvers = fine ? 10 : 5
    for (let k = 0; k < louvers; k++) {
      const u = x + 0.204 - (k * 0.401) / (louvers - 1)
      g.beam(
        k === 0 ? trim : zinc,
        [u, 1.187, -1.968],
        [u + 0.031, 1.488, -1.984],
        0.041,
        fine ? 0.019 : 0.037,
      )
    }
    if (!fine) continue
    const cable = Array.from({ length: 257 }, (_, j): V => {
      const t = j / 256,
        a = t * 16 * tau
      return at(drum, transverse, -0.171 + t * 0.348, 0.19 * Math.cos(a), 0.19 * Math.sin(a))
    })
    strand(g, cold, cable, 0.0114, 6)
    const f = side(s)
    hatch(m, at(c, f, 0.294, 0.042, -0.047), f, 0.617, 0.28, iron, s === 1 ? 'L1' : '')
    const bracket: V = [s * 0.68, 0.917, -2.214]
    g.box(zinc, bracket, [0.462, 0.27, 0.128], 0.013)
    g.band(black, bracket, 0.031, 0.092, 0.089, 0, 0.009, 18, aft)
    g.band(amber, bracket, 0.079, 0.104, 0.073, 0, 0.009, 21, aft)
    socketHead(g, add(bracket, [s * 0.17, 0, -0.064]), aft[0], 0.024)
    for (const t of sides) socketHead(g, add(cover, [s * 0.254, 0.047, t * 0.195]), Y, 0.014)
  }
  hatch(m, [0, 1.12, -2.253], aft, 0.728, 0.141, paint, 'R10')
  const tower: V = [0.747, 0, -0.754]
  g.band(black, tower, 0.895, 1.244, 0.178, 0, 0.024, m.round, up)
  g.band(oxide, tower, 1.192, 2.236, 0.139, 0, 0.021, m.round, up)
  g.band(iron, tower, 2.047, 2.244, 0.15, 0.121, 0.009, m.round, up)
  g.band(ash, tower, 2.167, 2.239, 0.125, 0, 0.002, m.round, up)
  g.turn(
    iron,
    tower,
    [
      [2.15, 0.129],
      [2.144, 0.18],
      [2.176, 0.181],
      [2.241, 0.157],
      [2.247, 0.123],
    ],
    m.round,
    up,
  )
  if (!fine) return
  for (let i = 0; i < 9; i++) {
    const y = 1.372 + i * 0.059
    g.band(i % 4 === 0 ? trim : iron, tower, y, y + 0.038, 0.156, 0.132, 0.004, 16, up)
  }
  formedTube(
    g,
    oxide,
    [
      [0.768, 1.317, -1.238],
      [0.823, 1.207, -1.012],
      [0.81, 1.217, -0.733],
    ],
    0.063,
    0.093,
    12,
  )
  for (const z of [-1.265, -1.464]) {
    g.pipe(iron, [-0.179, 1.441, z], [0.181, 1.441, z], 0.011, 9)
    for (const s of sides) g.pipe(black, [s * 0.181, 1.408, z], [s * 0.181, 1.473, z], 0.019, 8)
  }
  scuff(g, [-0.085, 1.441, -1.612], [0.172, 1.441, -1.581], Y, 0.014)
}

function bridge(m: Rig) {
  const { g, fine, paint, trim } = m
  const top: V = [0, 3.063, 1.576]
  g.loft(
    iron,
    [
      [-1.216, 0.091, 0.123, 0.016],
      [-1.137, 0.136, 0.181, 0.019],
      [-0.823, 0.139, 0.189, 0.031],
      [0.71, 0.128, 0.168, 0.013],
      [1.147, 0.124, 0.178, 0.014],
      [1.238, 0.094, 0.108, 0.009],
    ],
    top,
    transverse,
  )
  for (const s of sides) {
    const x = 1.027 * s
    const a: V = [x, 1.001, -1.067],
      b: V = [x, 3.053, 1.606]
    const c: V = [x, 1.046, 1.093],
      d: V = [x, 2.717, 1.422]
    const e = lerp(a, b, 0.663)
    g.beam(paint, a, b, 0.124, 0.146, 0.007)
    g.beam(iron, c, d, 0.139, 0.124, 0.009)
    const railA = add(a, [0, 0.37, 0]),
      railB = add(b, [0, 0.124, -0.119])
    g.pipe(iron, railA, railB, 0.039, m.n)
    g.beam(trim, add(a, [0, -0.146, 0]), railA, 0.277, 0.114, 0.008)
    g.box(trim, add(c, [0, -0.117, 0]), [0.323, 0.24, 0.351], 0.027)
    g.box(iron, add(c, [0, 0.019, 0]), [0.197, 0.173, 0.238], 0.016)
    g.beam(m.trim, lerp(c, d, 0.36), e, 0.072, 0.086, 0.007)
    trunnion(m, a, transverse, 0.138, 0.164)
    trunnion(m, b, transverse, 0.127, 0.171)
    trunnion(m, c, transverse, 0.111, 0.131)
    trunnion(m, d, transverse, 0.114, 0.136)
    // Alternating diagonals span the changing depth of the boom.
    for (let j = 0; j < 8; j++) {
      const p = j % 2 === 0 ? railA : a
      const q = j % 2 === 0 ? railB : b
      const r = j % 2 === 0 ? a : railA
      const t = j % 2 === 0 ? b : railB
      g.beam(
        j % 4 === 0 ? oxide : zinc,
        lerp(p, q, j / 8),
        lerp(r, t, (j + 1) / 8),
        0.036,
        j % 2 ? 0.042 : 0.034,
      )
    }
    const damper = lerp(c, d, 0.164)
    const bearing = lerp(a, b, 0.431)
    cylinder(m, damper, bearing, 0.064, paint)
    if (fine) {
      trunnion(m, damper, transverse, 0.079, 0.117)
      trunnion(m, bearing, transverse, 0.071, 0.103)
      const p = lerp(a, b, 0.299),
        q = lerp(a, b, 0.657)
      hose(m, p, add(p, [s * 0.112, -0.179, 0.329]), add(q, [s * 0.092, -0.288, -0.194]), q, 0.019)
      for (let j = 1; j <= 7; j++) {
        const k = j / 8
        const u = lerp(a, b, k)
        g.band(iron, u, -0.101, 0.097, 0.067, 0, 0.005, 14, transverse)
        socketHead(g, add(u, [s * (s > 0 ? 0.097 : 0.101), 0, 0]), [s, 0, 0], 0.015)
      }
      const hinge: V = add(railB, [s * 0.022, -0.004, 0.009])
      g.pipe(zinc, hinge, add(b, [s * 0.017, 0.054, 0]), 0.047, 12)
    }
    const axle: V = [0.718 * s, 3.103, 1.753]
    g.band(black, axle, -0.071, 0.074, 0.139, 0, 0.008, m.round, transverse)
    g.band(bronze, axle, -0.052, 0.054, 0.161, 0.091, 0.005, m.round, transverse)
    g.band(zinc, axle, -0.106, 0.107, 0.056, 0, 0.006, m.n, transverse)
    const haul: V = [s * 0.718, 3.249, 1.743],
      lower: V = [s * 0.718, 2.748, 1.888]
    g.pipe(cold, [s * 0.72, 1.859, -1.604], haul, 0.017, m.n)
    g.pipe(cold, [s * 0.718, 3.117, 1.904], lower, 0.017, m.n)
    if (!fine) continue
    for (const t of sides) {
      const flange = at(axle, transverse, 0.052 * t, 0, -0.059)
      g.box(iron, flange, [0.029, 0.233, 0.249], 0.017)
      socketHead(g, add(axle, [t * (t === 1 ? 0.107 : 0.106), 0, 0]), [t, 0, 0], 0.028)
    }
    const curve = Array.from({ length: 19 }, (_, i): V =>
      add(axle, [0, 0.149 * Math.cos((i * tau) / 72), 0.149 * Math.sin((i * tau) / 72)]),
    )
    strand(g, cold, curve, 0.017, 9)
    const q: V = [s * 0.762, 1.077, -0.763]
    g.beam(iron, add(railA, [0, -0.09, 0]), q, 0.079, 0.071)
    g.pipe(iron, [s * 0.724, 1.321, -1.01], q, 0.042, 12)
  }
  const sign: V = [0, 3.071, 1.766]
  g.box(black, sign, [0.872, 0.225, 0.101], 0.016)
  g.box(trim, add(sign, [0, 0, 0.057]), [0.813, 0.171, 0.058], 0.008)
  if (!fine) return
  for (const s of sides) {
    const spine = add(top, [s * 0.324, 0.136, 0.01])
    g.box(black, spine, [0.619, 0.047, 0.225], 0.012)
    g.box(iron, add(spine, [0, 0.018, 0]), [0.598, 0.037, 0.207], 0.009)
    for (let j = -3; j <= 3; j++) {
      const u = add(spine, [j * 0.064, 0.031, 0])
      g.beam(
        j === -3 ? oxide : boot,
        add(u, [-0.024, 0, -0.073]),
        add(u, [0.024, 0, 0.069]),
        0.018,
        0.028,
        0.003,
      )
    }
    for (const t of sides) socketHead(g, add(spine, [t * 0.266, 0.0365, 0.051]), Y, 0.014)
  }
  stamp(g, 'T23', add(sign, [0, 0, 0.086]), 0.113, chalk, X, Y, 0.0027)
  for (const s of sides) {
    socketHead(g, add(sign, [s * 0.367, 0.016, 0.086]), Z, 0.017)
    weep(g, add(sign, [s * 0.367, 0.016, 0.086]), [0.002, -0.084, 0], Z, 0.037, s + 39)
  }
}

export function straddle(m: Rig) {
  deck(m)
  winch(m)
  bridge(m)
  pack(m)
  vacuum(m)
}

// Longitudinal pump set on four rubber blocks. A double skin over the
// valve chest stops rock chips, but leaves the exhaust bank open to air.
function pack(m: Rig) {
  const { g, fine, paint } = m
  const base: V = [-0.204, 1.278, 0.014]
  for (const s of sides)
    for (const t of sides) {
      const pad = add(base, [s * 0.311, -0.246, t * 0.518])
      g.box(boot, pad, [0.174, 0.211, 0.223], 0.014)
      g.box(zinc, add(pad, [0, 0.077, 0]), [0.184, 0.047, 0.235], 0.009)
      if (fine) socketHead(g, add(pad, [s * 0.063, 0.1, 0]), Y, 0.021)
    }
  g.loft(
    iron,
    [
      [-0.887, 0.292, 0.197, 0.036],
      [-0.722, 0.338, 0.248, 0.047],
      [-0.417, 0.316, 0.252, 0.046],
      [0.584, 0.303, 0.248, 0.051],
      [0.718, 0.269, 0.221, 0.038],
    ],
    base,
    nose,
  )
  // Inlet and scavenging headers. The casting flares at the pressure end.
  for (const s of sides) {
    const f = side(s)
    const flange = add(base, [s * 0.339, 0.118, 0])
    g.band(oxide, flange, -0.827, 0.638, 0.093, 0, 0.009, m.n, nose)
    for (let j = 0; j < 5; j++) {
      const z = -0.613 + j * 0.248
      const head = add(base, [s * 0.172, 0.277, z])
      g.box(black, head, [0.321, 0.231, 0.22], 0.024)
      if (!fine) continue
      forge(
        g,
        j === 0 ? primer : paint,
        head,
        up,
        [
          [0.083, 0.097, 0.14],
          [0.138, 0.099, 0.147],
          [0.149, 0.091, 0.125],
        ],
        16,
      )
      const p = add(flange, [0, 0, z])
      g.band(black, p, -0.051, 0.049, 0.119, 0.071, 0.007, 14, nose)
      formedTube(
        g,
        nickel,
        [
          add(p, [0.059 * s, 0, 0]),
          add(p, [0.074 * s, 0.161, 0.02]),
          add(head, [0.11 * s, 0.181, 0.02]),
          add(head, [0.087 * s, 0.109, 0.005]),
        ],
        0.022,
        0.038,
        9,
      )
      for (const t of sides) {
        const nut = add(head, [0.071 * s, 0.149, 0.068 * t])
        socketHead(g, nut, Y, 0.013)
      }
    }
    // The open flank doubles as an engine cradle.
    const p = add(base, [s * 0.476, 0.415, 0])
    g.beam(iron, add(p, [0, 0, -0.803]), add(p, [0, 0, 0.73]), 0.054, 0.036)
    for (const z of [-0.721, 0.582]) {
      const root = add(p, [0, 0, z])
      g.beam(zinc, add(root, [0.144 * s, -0.784, 0]), root, 0.047, 0.038)
      if (fine) {
        g.band(iron, root, -0.043, 0.026, 0.049, 0, 0.008, 12, f)
        socketHead(g, at(root, f, 0.026, 0, 0), f[0], 0.022)
      }
    }
  }
  // Chipped, offset baffle. Light is admitted through the louvered passes.
  g.loft(
    paint,
    [
      [-0.855, 0.321, 0.026, 0.008, -0.069, -0.037],
      [-0.766, 0.462, 0.043, 0.01, -0.021, 0.006],
      [0.34, 0.479, 0.047, 0.013, 0.007, 0.083],
      [0.713, 0.374, 0.044, 0.011, 0.038, 0.022],
    ],
    add(base, [0, 0.447, 0]),
    nose,
  )
  for (let j = 0; j < 7; j++) {
    const h = j * 0.069
    g.beam(
      j === 2 ? primer : iron,
      add(base, [-0.357, 0.488 + h * 0.077, h - 0.352]),
      add(base, [0.211, 0.529 + h * 0.077, h - 0.327]),
      0.053,
      0.052,
      0.008,
    )
    if (!fine) continue
    g.beam(
      black,
      add(base, [-0.35, 0.481 + h * 0.077, h - 0.318]),
      add(base, [0.217, 0.508 + h * 0.077, h - 0.293]),
      0.025,
      0.038,
    )
  }
  if (fine) {
    formedTube(
      g,
      oxide,
      [add(base, [0.391, 0.133, -0.475]), [0.389, 1.622, -0.577], [0.702, 1.636, -0.742]],
      0.066,
      0.131,
      16,
    )
    formedTube(
      g,
      iron,
      [
        add(base, [-0.321, 0.11, -0.491]),
        [-0.626, 1.648, -0.725],
        [-0.303, 1.728, -0.91],
        [0.304, 1.697, -0.949],
        [0.522, 1.628, -0.895],
        [0.724, 1.571, -0.754],
      ],
      0.054,
      0.143,
      14,
    )
    for (const s of sides) {
      const p: V = [0.434, 1.22, 0.212 + 0.351 * s]
      g.band(zinc, p, -0.291, 0.128, 0.087, 0, 0.012, 14, up)
      g.band(black, p, 0.067, 0.19, 0.077, 0, 0.008, 16, up)
      hose(
        m,
        add(p, [0, 0.146, 0]),
        [0.457, 1.677, 0.11 + 0.199 * s],
        [0.436, 1.618, -0.233 + 0.134 * s],
        [0.127, 1.418, -0.279 + s * 0.099],
        0.025,
        line,
      )
    }
  }
  cooler(m)
  // Remote control panel at the walk-up side, protected against overswing.
  const console: V = [0.674, 1.269, 0.367],
    f = side(1)
  g.box(iron, console, [0.243, 0.654, 0.613], 0.024)
  hatch(m, add(console, [0.121, -0.134, 0]), f, 0.485, 0.284, black, 'B3')
  const board = add(console, [0.101, 0.164, 0])
  g.box(black, board, [0.118, 0.211, 0.539], 0.019)
  for (let j = 0; j < 4; j++) {
    const p = at(board, f, 0.057, -0.185 + j * 0.117, 0.01)
    g.band(zinc, p, -0.023, 0.029, 0.046, 0, 0.006, m.n, f)
    g.band(j === 0 ? red : bronze, p, 0.016, 0.058, 0.034, 0, 0.004, m.n, f)
    if (!fine) continue
    const q = at(p, f, 0.032, 0, -0.021)
    g.pipe(nickel, q, add(q, [0.119, j === 2 ? 0.074 : 0.102, 0.012]), 0.014, 10)
    g.band(
      j === 0 ? red : boot,
      add(q, [0.116, j === 2 ? 0.074 : 0.102, 0.012]),
      -0.054,
      0.054,
      0.028,
      0,
      0.012,
      14,
      nose,
    )
  }
  if (!fine) return
  formedTube(
    g,
    m.trim,
    [
      add(console, [0.031, 0.231, -0.258]),
      add(console, [0.328, 0.279, -0.279]),
      add(console, [0.327, 0.282, 0.28]),
      add(console, [0.046, 0.223, 0.265]),
    ],
    0.024,
    0.076,
    11,
  )
  for (const s of sides)
    hose(
      m,
      add(console, [0, 0.279, 0.172 * s]),
      [0.323, 1.501, 0.448 + s * 0.14],
      [0.551, 1.097, -0.047 + s * 0.143],
      [0.091, 1.264, 0.31 + 0.142 * s],
      0.022,
    )
}

function cooler(m: Rig) {
  const { g, fine, paint } = m
  const c: V = [-0.142, 1.358, 0.836]
  g.box(boot, c, [1.163, 0.736, 0.212], 0.047)
  for (const s of sides) {
    g.box(paint, add(c, [0.556 * s, 0, 0.059]), [0.1, 0.779, 0.323], 0.018)
    const hub = add(c, [0.251 * s, -0.023, 0.14])
    g.band(iron, hub, -0.067, 0.102, 0.239, 0.217, 0.007, m.round, nose)
    g.band(zinc, hub, -0.073, 0.11, 0.073, 0, 0.011, m.n, nose)
    for (let j = 0; j < 7; j++) {
      const a = (tau * j) / 7
      const axis: Axes = [[Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], Z]
      if (fine)
        g.loft(
          oxide,
          [
            [0.053, 0.017, 0.013, 0.004],
            [0.146, 0.039, 0.012, 0.004, -0.012, 0.035],
            [0.213, 0.044, 0.009, 0.003, -0.038, 0.039],
          ],
          hub,
          axis,
        )
      else g.box(oxide, at(hub, axis, 0.132, 0, 0.032), [0.157, 0.047, 0.021], 0, axis)
    }
    if (!fine) continue
    socketHead(g, add(hub, [0, 0, 0.11]), Z, 0.03)
    // Suction-side guard with stepped ring and replaceable cross stays.
    for (let i = 0; i < 4; i++) {
      const r = 0.091 + i * 0.037
      g.band(nickel, hub, 0.106, 0.116, r, r - 0.006, 0, 28, nose)
    }
    for (let j = 0; j < 3; j++) {
      const a = (j * tau) / 3
      g.pipe(
        zinc,
        add(hub, [0.039 * Math.cos(a), 0.039 * Math.sin(a), 0.103]),
        add(hub, [0.228 * Math.cos(a), 0.228 * Math.sin(a), 0.093]),
        0.013,
        10,
      )
    }
    const tank = add(c, [s * 0.546, 0, 0.215])
    for (const t of sides) socketHead(g, add(tank, [0, 0.312 * t, 0.005]), Z, 0.017)
    weep(g, add(tank, [0, 0.312, 0.005]), [0.001, -0.202, 0], Z, 0.027, 53 + s)
  }
  const p = add(c, [0, 0.295, 0.157])
  g.box(iron, p, [1.057, 0.093, 0.137], 0.013)
  if (!fine) {
    for (const x of [-0.872, 0.681]) {
      g.box(iron, [x, 0.931, 1.297], [0.301, 0.161, 0.141])
      g.box(amber, [x, 0.931, 1.371], [0.132, 0.071, 0.037])
    }
    return
  }
  for (let j = 0; j < 8; j++)
    g.box(j % 3 ? stripe : ash, add(p, [j * 0.121 - 0.423, 0, 0.063]), [0.094, 0.052, 0.019])
  for (const x of [-0.872, 0.681]) {
    const toe: V = [x, 0.931, 1.297]
    g.box(zinc, toe, [0.302, 0.157, 0.113], 0.021)
    const light = add(toe, [0, 0, 0.056])
    hatch(m, light, nose, 0.231, 0.113, black)
    g.box(amber, add(light, [0, 0, 0.019]), [0.137, 0.066, 0.037], 0.011)
    for (let j = -2; j <= 2; j++) g.box(iron, add(light, [j * 0.03, 0, 0.037]), [0.007, 0.083, 0.008])
  }
}
