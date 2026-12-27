// Dry-ring heading machine. Elevated drive sprockets stay off the
// abrasive floor. A narrow front fork anchors the snubbers beneath
// the open quill and leaves both sides accessible for servicing.
import { add, X, Y, Z, type Axes, type V } from '../../vessel/geometry'
import { formedTube } from '../../port/metalwork'
import { stamp } from '../civic/joinery.ts'
import { forge, shade, sides, skin, socketHead, strand, tau } from '../foundry/form.ts'
import { scuff, weld, weep } from '../foundry/wear.ts'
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
  darkPane,
  hatch,
  hose,
  iron,
  lerp,
  line,
  nickel,
  nose,
  oxide,
  primer,
  ready,
  red,
  side,
  stripe,
  transverse,
  trunnion,
  up,
  zinc,
  type Rig,
} from './fabrication.ts'
import { bore, crown, radial, rim } from './cutter.ts'

// Build the chain on the outside parallel of a triangle. The upper idler
// is offset aft so the approach and trailing runs have different slopes.
function crawler(m: Rig, s: number) {
  const { g, fine, paint, trim } = m
  const x = s * 1.022,
    f = side(s)
  const rear: V = [x, 0.244, -1.498],
    apex: V = [x, 0.516, -0.997],
    fore: V = [x, 0.244, -0.238]
  const a = -Math.atan2(0.272, 0.501),
    b = Math.atan2(0.272, 0.759)
  const path: { p: V; t: number; h: number }[] = []
  const line = (start: V, end: V, t: number, n: number) => {
    const dy = end[1] - start[1],
      dz = end[2] - start[2]
    for (let j = 0; j < n; j++) path.push({ p: lerp(start, end, j / n), t, h: Math.hypot(dy, dz) / n })
  }
  const arc = (p: V, first: number, last: number, n: number) => {
    for (let i = 0; i < n; i++)
      path.push({ p, t: first + ((last - first) * i) / n, h: (0.217 * (last - first)) / n })
  }
  line(fore, rear, Math.PI, fine ? 12 : 7)
  arc(rear, Math.PI, tau + a, fine ? 6 : 4)
  line(rear, apex, a, fine ? 6 : 3)
  arc(apex, a, b, fine ? 3 : 2)
  line(apex, fore, b, fine ? 7 : 4)
  arc(fore, b, Math.PI, fine ? 7 : 4)
  const form = fine
    ? [
        [-0.183, 0.178],
        [-0.204, 0.194],
        [-0.198, 0.223],
        [-0.174, 0.226],
        [-0.161, 0.22],
        [0.161, 0.22],
        [0.183, 0.226],
        [0.196, 0.212],
        [0.188, 0.178],
      ]
    : [
        [-0.174, 0.171],
        [-0.198, 0.221],
        [0.199, 0.22],
        [0.178, 0.171],
      ]
  const basis = (t: number): Axes => [X, [0, Math.cos(t), Math.sin(t)], [0, -Math.sin(t), Math.cos(t)]]
  const rows = form.map(([u, r]) => path.map(({ p, t }) => at(p, basis(t), u, r, 0)))
  skin(g, rows, (i, j) => shade(boot, 0.841 + 0.163 * Math.sin(i * 0.471 + j * 0.267)), true)
  skin(g, [rows[rows.length - 1], rows[0]], black, true)
  for (const [i, { p, t, h }] of path.entries()) {
    const ax = basis(t),
      c = at(p, ax, 0, fine ? 0.226 : 0.23, 0)
    g.box(i % 6 ? ash : iron, c, [0.412, 0.028, Math.min(h * 0.65, fine ? 0.054 : 0.08)], 0, ax)
    if (!fine) continue
    const v = at(p, ax, s * 0.207, 0.201, 0)
    g.band(oxide, v, -0.024, 0.013, 0.028, 0, 0.004, 8, f)
    g.band(nickel, v, 0.012, 0.019, 0.014, 0, 0.003, 6, f)
    for (const t of sides)
      g.box(
        i % 5 ? black : iron,
        at(c, ax, t * 0.139, 0.013, 0),
        [0.069, 0.01, Math.min(0.042, h * 0.381)],
        0,
        ax,
      )
  }
  for (const [i, p] of [rear, apex, fore, [x, 0.211, -0.698] as V, [x, 0.211, -1.118] as V].entries()) {
    const r = i < 3 ? 0.181 : 0.145
    const n = fine ? 21 : 7
    g.band(black, p, -0.224, 0.167, r, 0, 0.011, n, f)
    g.band(i === 1 ? trim : iron, p, 0.151, 0.188, r * 0.818, 0, 0.008, n, f)
    g.band(i === 1 ? black : paint, p, 0.183, 0.209, r * 0.647, 0, 0.009, n, f)
    g.band(zinc, p, 0.197, 0.223, r * 0.371, 0, 0.009, 6, f)
    g.band(iron, p, -0.337, -0.168, r * 0.623, 0, 0.009, m.n, f)
    if (!fine) continue
    g.band(oxide, p, 0.191, 0.219, r * 0.701, r * 0.589, 0.004, n, f)
    socketHead(g, at(p, f, 0.223, 0, 0), f[0], 0.023)
    for (let j = 0; j < 5; j++) {
      const a = (tau * j) / 5
      const bolt = at(p, f, 0.207, 0.487 * r * Math.cos(a), 0.487 * r * Math.sin(a))
      g.band(nickel, bolt, -0.013, 0.019, 0.011, 0, 0.002, 6, f)
    }
  }
  // The exposed diagonal load arms fasten directly to the three roller
  // centres. Bottom return rollers are carried on a separate cross tube.
  for (const [i, p] of [rear, fore].entries()) {
    const a = at(p, f, 0.132, 0, 0),
      b = at(apex, f, 0.141, 0, 0)
    g.beam(i ? zinc : iron, a, b, 0.071, 0.084, 0.009)
  }
  g.box(iron, [0.738 * s, 0.306, -0.844], [0.211, 0.301, 1.591], 0.031)
  g.box(paint, [0.725 * s, 0.483, -0.945], [0.219, 0.353, 0.685], 0.019)
  const tow: V = [s * 0.732, 0.211, -1.748]
  g.box(iron, tow, [0.21, 0.173, 0.704], 0.021)
  g.beam(black, add(tow, [0, 0, 0.119]), [s * 0.453, 0.502, -1.58], 0.131, 0.112, 0.009)
  if (!fine) return
  for (const z of [-1.958, -1.762]) {
    const p: V = [s * 0.731, 0.244, z]
    g.band(black, p, -0.057, 0.084, 0.081, 0, 0.011, m.n, up)
    g.band(zinc, p, 0.067, 0.117, 0.054, 0, 0.009, 6, up)
    socketHead(g, add(p, [0, 0.117, 0]), Y, 0.021)
  }
  const guard: V = [x, 0.716, -0.865]
  g.loft(
    iron,
    [
      [-0.873, 0.124, 0.026, 0.006, 0, -0.218],
      [-0.669, 0.181, 0.027, 0.007, 0, -0.188],
      [-0.187, 0.216, 0.031, 0.006, 0, 0.058],
      [0.059, 0.211, 0.034, 0.011, 0, 0.049],
      [0.628, 0.151, 0.029, 0.009, 0, -0.162],
      [0.772, 0.121, 0.021, 0.007, 0, -0.183],
    ],
    guard,
    nose,
  )
  for (const z of [-1.34, -0.538]) {
    const root: V = [x, 0.687, z]
    g.beam(paint, [0.688 * s, 0.419, z], root, 0.057, 0.069, 0.011)
    g.band(oxide, root, -0.116, 0.059, 0.044, 0, 0.006, 12, up)
    socketHead(g, add(root, [0, 0.059, 0]), Y, 0.017)
  }
}

function chassis(m: Rig) {
  const { g, fine, trim } = m
  for (const s of sides) crawler(m, s)
  g.loft(
    black,
    [
      [-1.854, 0.412, 0.112, 0.037, 0, 0.49],
      [-1.631, 0.707, 0.174, 0.056, 0, 0.417],
      [-0.214, 0.694, 0.164, 0.038, 0, 0.391],
      [0.427, 0.543, 0.142, 0.039, 0, 0.344],
      [0.621, 0.311, 0.119, 0.026, 0, 0.306],
    ],
    [0, 0, 0],
    nose,
  )
  for (const z of [-1.453, -0.238]) g.pipe(zinc, [-0.957, 0.263, z], [0.957, 0.263, z], 0.089, m.n)
  for (const s of sides) {
    // Two relieved fork arms leave an open throat under the drum.
    const ankle: V = [s * 0.391, 0.162, 1.032]
    const heel: V = [s * 0.546, 0.293, 0.036]
    g.beam(trim, heel, ankle, 0.164, 0.134, 0.019)
    g.band(iron, ankle, -0.162, -0.067, 0.169, 0, 0.014, m.round, up)
    g.band(black, ankle, -0.089, 0.057, 0.119, 0, 0.008, m.n, up)
    g.band(zinc, ankle, 0.039, 0.129, 0.133, 0, 0.011, m.n, up)
    g.band(oxide, ankle, 0.094, 0.181, 0.087, 0, 0.009, 6, up)
    if (!fine) continue
    socketHead(g, add(ankle, [0, 0.181, 0]), Y, 0.041)
    const p = lerp(heel, ankle, 0.494)
    trunnion(m, p, transverse, 0.091, 0.121)
    for (let j = 0; j < 4; j++) {
      const u = add(ankle, [0, -0.057 + j * 0.021, 0])
      g.band(nickel, u, 0, 0.013, 0.126, 0.112, 0.003, 12, up)
    }
    const stop = add(p, [0, 0.093, 0])
    g.box(iron, stop, [0.194, 0.076, 0.226], 0.011)
    cylinder(m, stop, [s * 0.348, 0.57, 0.057], 0.067)
  }
  g.box(iron, [0, 0.566, -0.906], [1.548, 0.216, 1.476], 0.039)
  g.box(zinc, [0, 0.661, -0.791], [1.331, 0.096, 1.398], 0.021)
}

export function alluvial(m: Rig) {
  chassis(m)
  transmission(m)
  compressor(m)
  extraction(m)
  dustBag(m)
  lever(m)
  relief(m)
  crown(m)
}

// Replaceable external ring. A pair of synchronized reduction
// stacks put their final pinions at equal contact angles on the rim.
function transmission(m: Rig) {
  const { g, fine, paint, trim } = m
  const n = fine ? 48 : 16
  g.band(iron, bore, -0.314, 0.269, 0.429, 0, 0.031, n, nose)
  g.band(black, bore, 0.163, 0.583, 0.41, 0.342, 0.013, n, nose)
  g.band(nickel, bore, 0.411, 0.513, 0.445, 0.361, 0.011, n, nose)
  g.band(oxide, bore, 0.201, 0.369, 0.557, 0.481, 0.011, n, nose)
  g.band(black, bore, 0.164, 0.216, 0.517, 0.426, 0.011, n, nose)
  for (let j = 0; j < 32; j++) {
    const a = (j * tau) / 32,
      f = radial(a),
      p = at(bore, f, 0.291, 0.554, 0)
    g.loft(
      j % 3 ? zinc : iron,
      [
        [-0.024, 0.035, 0.094, 0],
        [0.024, 0.033, 0.093, 0],
        [0.057, 0.019, 0.089, 0],
      ],
      p,
      rim(a),
    )
    if (j % 4 === 0) {
      const web = at(bore, f, 0.307, 0.437, 0)
      g.box(j % 8 ? iron : paint, web, [0.183, 0.176, 0.121], 0.009, f)
      if (fine) {
        const boss = at(web, f, 0.089, 0.017, 0)
        g.band(black, boss, -0.033, 0.036, 0.056, 0, 0.007, 14, nose)
        g.band(nickel, boss, 0.031, 0.057, 0.037, 0, 0.004, 6, nose)
        socketHead(g, add(boss, [0, 0, 0.057]), Z, 0.016)
      }
    }
  }
  for (const s of sides) {
    const a = s > 0 ? -tau / 16 : Math.PI + tau / 16
    const wheel = at(bore, radial(a), 0.296, 0.787, 0)
    g.band(black, wheel, -0.146, 0.159, 0.173, 0, 0.017, m.round, nose)
    g.band(iron, wheel, 0.147, 0.216, 0.128, 0, 0.009, m.n, nose)
    g.band(trim, wheel, 0.186, 0.248, 0.082, 0, 0.007, m.n, nose)
    g.band(zinc, wheel, -0.413, -0.123, 0.223, 0, 0.027, m.round, nose)
    for (let j = 0; j < 11; j++) {
      const t = (tau * (j + 0.5)) / 11 + a + Math.PI
      const f = radial(t),
        p = at(wheel, f, 0, 0.171, 0)
      g.loft(
        j % 3 ? iron : oxide,
        [
          [-0.021, 0.034, 0.108, 0],
          [0.038, 0.027, 0.103, 0],
          [0.055, 0.017, 0.095, 0],
        ],
        p,
        rim(t),
      )
    }
    const bearing = add(wheel, [s * 0.011, -0.237, -0.269])
    g.box(paint, bearing, [0.313, 0.352, 0.243], 0.017)
    const support: V = [s * 0.417, 0.402, 0.309]
    g.beam(iron, support, bearing, 0.177, 0.162, 0.019)
    // Inboard seal runs dry behind a replaceable black dust wiper.
    g.band(iron, wheel, -0.686, -0.377, 0.142, 0, 0.013, m.n, nose)
    g.band(black, wheel, -0.371, -0.226, 0.258, 0, 0.017, m.round, nose)
    if (!fine) continue
    socketHead(g, add(wheel, [0, 0, 0.248]), Z, 0.039)
    trunnion(m, support, transverse, 0.111, 0.143)
    for (let j = 0; j < 7; j++) {
      const t = (tau * j) / 7
      const p = at(wheel, radial(t), 0.216, 0.106, 0)
      g.band(black, p, -0.017, 0.012, 0.015, 0, 0.003, 8, nose)
    }
    const cap = add(wheel, [s * 0.168, 0.093, -0.137])
    g.box(iron, cap, [0.168, 0.165, 0.195], 0.013)
    g.band(oxide, cap, 0.071, 0.114, 0.052, 0, 0.006, 8, nose)
    socketHead(g, add(cap, [0, 0, 0.114]), Z, 0.023)
  }
  // Under the main bearing a cross-member carries a detachable catch
  // tray, keeping broken teeth off the crawler belt.
  g.box(black, [0, 0.468, 0.257], [1.39, 0.077, 0.319], 0.014)
  for (const s of sides) {
    const rail: V = [s * 0.667, 0.482, 0.318]
    g.box(iron, rail, [0.113, 0.122, 0.548], 0.009)
    g.pipe(paint, rail, [s * 0.447, 0.558, 0.029], 0.087, m.n)
    if (fine) {
      g.box(zinc, add(rail, [0, 0.053, 0.213]), [0.127, 0.147, 0.132], 0.017)
      socketHead(g, add(rail, [0, 0.053, 0.279]), Z, 0.034)
    }
  }
  if (!fine) return
  for (let j = 0; j < 12; j++) {
    const a = (tau * (j + 0.5)) / 12
    const p = at(bore, radial(a), 0.513, 0.421, 0)
    g.band(iron, p, -0.013, 0.023, 0.021, 0, 0.004, 10, nose)
    socketHead(g, add(p, [0, 0, 0.023]), Z, 0.012)
  }
}

// Narrow two-cylinder compressor with a head above each of the final
// drive shafts. Compressed air also carries dust to the separator.
function compressor(m: Rig) {
  const { g, fine, trim, paint } = m
  const c: V = [-0.098, 1.018, -0.774]
  g.loft(
    iron,
    [
      [-0.841, 0.456, 0.183, 0.051, 0, -0.099],
      [-0.717, 0.552, 0.31, 0.083],
      [0.154, 0.538, 0.313, 0.081],
      [0.569, 0.457, 0.217, 0.066],
    ],
    c,
    nose,
  )
  for (const s of sides) {
    const p: V = [s * 0.578, 0.939, -0.631]
    g.band(black, p, -0.457, 0.413, 0.242, 0, 0.031, m.round, nose)
    g.band(zinc, p, -0.368, 0.224, 0.276, 0, 0.027, m.round, nose)
    for (let j = 0; j < (fine ? 11 : 4); j++) {
      const z = 0.192 - j * (fine ? 0.051 : 0.129)
      g.band(j % 3 ? iron : oxide, p, z, z + (fine ? 0.023 : 0.044), 0.304, 0.253, 0.004, m.n, nose)
    }
    const endcap = add(p, [0, 0, -0.36])
    g.band(paint, endcap, -0.164, 0.024, 0.293, 0, 0.031, m.round, nose)
    g.band(zinc, endcap, -0.201, -0.149, 0.192, 0, 0.016, m.n, nose)
    const upper = add(c, [0.291 * s, 0.313, -0.049])
    g.beam(black, p, upper, 0.312, 0.411, 0.061)
    g.box(paint, upper, [0.363, 0.284, 0.563], 0.039)
    const top = add(upper, [0, 0.139, 0])
    g.box(trim, top, [0.402, 0.121, 0.541], 0.021)
    g.box(black, add(top, [0, 0.059, 0]), [0.293, 0.073, 0.383], 0.019)
    if (!fine) continue
    for (const q of sides) {
      const bolt = add(top, [0.149 * q, 0.059, -0.182])
      g.band(black, bolt, -0.021, 0.023, 0.032, 0, 0.006, 12, up)
      socketHead(g, add(bolt, [0, 0.023, 0]), Y, 0.021)
    }
    for (let j = 0; j < 5; j++) {
      g.box(
        j === 3 ? oxide : iron,
        add(top, [0, 0.091, 0.063 * j - 0.117]),
        [0.223, 0.049, 0.033],
        0.006,
      )
    }
    const v = add(upper, [-s * 0.126, 0.093, 0.228])
    formedTube(
      g,
      bronze,
      [v, add(v, [s * 0.184, 0.214, 0.094]), [s * 0.411, 1.591, -0.374], [s * 0.451, 1.307, -0.064]],
      0.044,
      0.098,
      11,
    )
    const feed = add(upper, [0.056 * s, 0.062, -0.264])
    hose(
      m,
      feed,
      add(feed, [-0.137 * s, 0.348, -0.209]),
      [s * 0.187, 1.309, -1.619],
      [s * 0.394, 1.057, -1.321],
      0.033,
      s < 0 ? cold : line,
    )
    const plate = add(endcap, [0, 0, -0.201])
    for (let j = 0; j < 5; j++) {
      const a = (j * tau) / 5
      const peg = at(plate, aft, 0, 0.133 * Math.sin(a), 0.133 * Math.cos(a))
      socketHead(g, peg, aft[0], 0.016)
    }
  }
  const tail: V = [0, 0.833, -1.579]
  g.loft(
    black,
    [
      [-0.239, 0.415, 0.177, 0.06],
      [-0.112, 0.491, 0.284, 0.061],
      [0.179, 0.479, 0.279, 0.034],
    ],
    tail,
    nose,
  )
  g.box(paint, add(tail, [0, 0, -0.179]), [0.926, 0.462, 0.163], 0.041)
  hatch(m, add(tail, [0, 0, -0.26]), aft, 0.801, 0.33, iron)
  // Air cleaner tucked under a folded lid, service side reachable above
  // the rear crossmember.
  const air: V = [-0.078, 1.242, -1.491]
  g.band(iron, air, -0.282, 0.279, 0.201, 0, 0.024, m.round, transverse)
  for (const s of sides) {
    const f = side(s)
    g.band(zinc, air, 0.191, 0.283, 0.24, 0, 0.016, m.round, f)
    g.band(trim, air, 0.264, 0.337, 0.181, 0, 0.016, m.n, f)
    if (!fine) continue
    g.band(black, air, 0.321, 0.381, 0.141, 0, 0.011, m.round, f)
    g.band(oxide, air, 0.374, 0.408, 0.084, 0, 0.009, 6, f)
    socketHead(g, at(air, f, 0.408, 0, 0), f[0], 0.038)
  }
  if (!fine) return
  for (let k = 0; k < 12; k++) {
    const x = -0.159 + 0.029 * k
    g.band(k % 4 ? black : oxide, air, x, x + 0.014, 0.218, 0.183, 0.004, 18, transverse)
  }
}

// Open-sided gear guard is attached to the motor castings. The crown
// slides forward through a dry lip in a fixed suction collar, with an
// offset tangential outlet alongside the collector.
function extraction(m: Rig) {
  const { g, fine, paint, trim } = m
  const n = fine ? 48 : 16
  g.band(black, bore, 1.263, 1.402, 0.391, 0.351, 0.009, n, nose)
  g.band(paint, bore, 1.191, 1.346, 0.452, 0.381, 0.013, n, nose)
  g.band(zinc, bore, 1.314, 1.39, 0.431, 0.369, 0.011, n, nose)
  g.band(oxide, bore, 1.364, 1.42, 0.404, 0.352, 0.009, n, nose)
  const boss: V = [0.351, 1.412, 1.26]
  g.band(iron, boss, -0.103, 0.116, 0.137, 0, 0.017, m.round, nose)
  g.band(black, boss, 0.097, 0.152, 0.09, 0, 0.009, m.n, nose)
  // Tangential intake runs high and outboard of the gear guard.
  const drop: V = [0.981, 1.543, -0.174]
  formedTube(
    g,
    black,
    [boss, [0.483, 1.619, 1.367], [0.891, 1.703, 1.143], [1.037, 1.531, 0.417], drop],
    0.089,
    0.171,
    fine ? 14 : 7,
  )
  const tank: V = [0.976, 0, -0.247]
  g.box(iron, [0.896, 0.682, -0.339], [0.489, 0.196, 0.561], 0.019)
  g.band(iron, tank, 0.661, 0.856, 0.22, 0, 0.024, m.round, up)
  g.band(black, tank, 0.829, 0.948, 0.193, 0, 0.017, m.round, up)
  g.turn(
    oxide,
    tank,
    [
      [0.902, 0],
      [0.902, 0.107],
      [0.988, 0.091],
      [1.039, 0.096],
      [1.329, 0.208],
      [1.381, 0.216],
      [1.418, 0.187],
      [1.431, 0],
    ],
    m.round,
    up,
  )
  g.band(trim, tank, 1.357, 1.651, 0.236, 0, 0.021, m.round, up)
  g.band(black, tank, 1.594, 1.683, 0.252, 0, 0.016, m.round, up)
  g.band(iron, tank, 1.648, 1.76, 0.147, 0, 0.021, m.n, up)
  g.band(nickel, tank, 1.741, 1.806, 0.094, 0, 0.009, m.n, up)
  const brace: V = [0.789, 1.278, -0.145]
  g.beam(iron, [0.799, 0.699, -0.139], brace, 0.081, 0.114, 0.009)
  g.beam(black, brace, [0.551, 1.266, -0.36], 0.073, 0.101, 0.008)
  // The stationary wet seal would abrade in grit. Here two skids
  // support the dust collar directly on the extraction bracket.
  for (const s of sides) {
    const p: V = [s * 0.359, 0.889, 1.267]
    const root: V = [s * 0.601, 0.602, 0.474]
    g.beam(iron, root, p, 0.077, 0.097, 0.009)
    g.band(black, p, -0.089, 0.076, 0.087, 0, 0.009, m.n, nose)
    g.band(oxide, p, 0.063, 0.106, 0.057, 0, 0.007, m.n, nose)
    const a = s > 0 ? -0.471 : Math.PI + 0.471
    const guard = at(bore, radial(a), 0.186, 0.766, 0)
    g.loft(
      paint,
      [
        [-0.231, 0.113, 0.146, 0.011],
        [-0.146, 0.169, 0.187, 0.022],
        [0.14, 0.181, 0.204, 0.021],
        [0.237, 0.146, 0.196, 0.014],
      ],
      guard,
      rim(a),
    )
    if (fine) {
      socketHead(g, add(p, [0, 0, 0.106]), Z, 0.023)
      const key = add(guard, [0, 0.013, 0.201])
      g.band(iron, key, -0.041, 0.044, 0.052, 0, 0.006, 12, nose)
      socketHead(g, add(key, [0, 0, 0.044]), Z, 0.024)
    }
  }
  g.turn(
    iron,
    bore,
    [
      [0.067, 0.632],
      [0.082, 0.669],
      [0.226, 0.677],
      [0.263, 0.638],
    ],
    fine ? 32 : 12,
    nose,
    -0.193,
    Math.PI + 0.183,
  )
  for (const s of sides) {
    const p: V = [s * 0.659, 1.138, 0.154]
    g.beam(iron, p, [s * 0.797, 0.934, 0.113], 0.106, 0.131, 0.009)
    if (fine) {
      const link: V = [s * 0.439, 1.609, 0.166]
      const q: V = [s * 0.347, 1.367, -0.098]
      g.pipe(zinc, link, q, 0.043, 9)
      g.band(black, link, -0.114, 0.169, 0.057, 0, 0.006, m.n, nose)
      socketHead(g, add(link, [0, 0, 0.169]), Z, 0.023)
    }
  }
  if (!fine) return
  // Protective spring around the last metre of extraction hose.
  const run: V[] = []
  for (let i = 0; i <= 201; i++) {
    const t = i / 201,
      a = t * tau * 13
    run.push([
      1.006 - 0.078 * t + 0.096 * Math.cos(a),
      1.559 + 0.101 * t + 0.096 * Math.sin(a),
      0.537 + 0.468 * t,
    ])
  }
  strand(g, ash, run, 0.014, 7)
  for (const h of [1.013, 1.377, 1.531]) {
    const r = h > 1.3 ? 0.246 : 0.108
    g.band(iron, tank, h - 0.017, h + 0.023, r, r - 0.031, 0.006, m.round, up)
  }
  g.box(black, [1.199, 1.488, -0.249], [0.091, 0.152, 0.289], 0.011)
  hatch(m, [1.243, 1.488, -0.253], side(1), 0.217, 0.113, iron, 'C2')
  for (let j = 0; j < 9; j++) {
    const a = (tau * j) / 9
    const p = at(tank, up, 1.683, 0.192 * Math.cos(a), 0.192 * Math.sin(a))
    socketHead(g, p, Y, 0.017)
  }
  for (let j = 0; j < 16; j++) {
    const a = (tau * j) / 16
    const p = at(bore, radial(a), 1.39, 0.415, 0)
    g.band(black, p, -0.023, 0.017, 0.021, 0, 0.004, 10, nose)
    socketHead(g, add(p, [0, 0, 0.017]), Z, 0.012)
    if (j < 8) {
      const u = at(bore, radial(a), 0.163, 0.667, 0)
      const f = rim(a)
      g.box(j % 3 ? iron : oxide, u, [0.054, 0.167, 0.082], 0.007, f)
      socketHead(g, at(u, f, 0.027, 0, 0), f[0], 0.017)
    }
  }
}

// Coarse fines settle into a reinforced fabric canister. Its overwrap
// is cut on a bias, tightened by a bank of draw clamps on the flank.
function dustBag(m: Rig) {
  const { g, fine, paint } = m
  const tank: V = [0.884, 1.091, -1.153]
  g.box(black, add(tank, [0, -0.36, 0]), [0.414, 0.217, 0.661], 0.021)
  g.band(iron, tank, -0.463, 0.426, 0.229, 0, 0.022, m.n, nose)
  const n = fine ? 34 : 12,
    steps = fine ? 28 : 9
  const rows = Array.from({ length: steps + 1 }, (_, j) => {
    const t = j / steps
    return Array.from({ length: n }, (_, i) => {
      const a = (i * tau) / n
      const sag = Math.sin(Math.PI * t)
      const taper = 0.23 + 0.088 * sag + 0.026 * Math.cos(3 * Math.PI * t)
      const r = taper + 0.021 * sag * Math.sin(8 * a + 4 * t) + 0.015 * Math.cos(2 * a - 7 * t)
      return at(tank, nose, -0.526 + 0.911 * t, r * Math.cos(a), r * Math.sin(a) - 0.049 * sag)
    })
  })
  skin(g, rows, (j, i) => shade(ash, 0.821 + 0.227 * Math.sin(i * 0.893 + j * 0.187)), true)
  for (const s of sides) {
    const f = s > 0 ? nose : aft
    const p = at(tank, f, s > 0 ? 0.378 : 0.522, 0, 0)
    g.band(boot, p, -0.061, 0.068, 0.296, 0, 0.024, m.round, f)
    g.band(iron, p, 0.039, 0.091, 0.194, 0, 0.021, m.round, f)
    g.band(oxide, p, 0.083, 0.142, 0.139, 0, 0.014, m.n, f)
    if (!fine) continue
    for (let j = 0; j < 7; j++) {
      const a = (tau * j) / 7
      const v = at(p, f, 0.068, 0.251 * Math.sin(a), 0.251 * Math.cos(a))
      socketHead(g, v, f[0], 0.016)
    }
  }
  const elbow: V = [0.941, 1.639, -0.289]
  const drop: V = [0.864, 1.113, -0.728]
  formedTube(g, cold, [elbow, [0.963, 1.717, -0.594], [0.884, 1.459, -0.706], drop], 0.074, 0.156, m.n)
  const keeper: V = [1.194, 1.083, -1.177]
  g.box(paint, keeper, [0.077, 0.213, 0.553], 0.019)
  if (!fine) return
  for (const s of sides) {
    const c = add(tank, [0, -0.026, s * 0.219 - 0.051])
    g.band(black, c, -0.057, 0.046, 0.32, 0.262, 0.011, 31, nose)
    const shoe = add(c, [0.311, 0, 0])
    g.box(oxide, shoe, [0.091, 0.226, 0.156], 0.014)
    for (const q of sides) socketHead(g, add(shoe, [0.0455, 0.068 * q, 0]), X, 0.018)
  }
  hatch(m, add(keeper, [0.033, 0, 0]), side(1), 0.301, 0.129, black, 'T')
  const screen = add(tank, [0, 0, -0.651])
  g.band(black, screen, -0.016, 0.051, 0.093, 0, 0.011, 14, aft)
  g.band(zinc, screen, 0.031, 0.063, 0.061, 0, 0.006, 6, aft)
  socketHead(g, add(screen, [0, 0, -0.063]), aft[0], 0.024)
}

// Hanging control on the opposite side from the dust return. The clevis
// turns in a short two-piece post and parks against an impact frame.
function lever(m: Rig) {
  const { g, fine, paint } = m
  const base: V = [-0.962, 0.793, -1.241]
  g.box(iron, base, [0.32, 0.154, 0.462], 0.021)
  g.band(black, base, 0.054, 0.137, 0.134, 0, 0.017, m.round, up)
  g.band(zinc, base, 0.104, 0.421, 0.084, 0, 0.013, m.n, up)
  g.band(paint, base, 0.261, 0.388, 0.107, 0, 0.012, m.round, up)
  const pivot = add(base, [0, 0.376, 0])
  const rest: V = [-0.957, 1.333, -0.622]
  g.beam(iron, pivot, rest, 0.116, 0.12, 0.011)
  g.beam(black, add(pivot, [0, 0.119, 0]), add(rest, [0, 0.088, 0]), 0.063, 0.09, 0.009)
  trunnion(m, pivot, transverse, 0.113, 0.144)
  trunnion(m, rest, transverse, 0.093, 0.16, iron)
  const c = add(rest, [0, 0.112, 0.121])
  g.loft(
    iron,
    [
      [-0.233, 0.132, 0.109, 0.024, 0, -0.03],
      [-0.141, 0.221, 0.179, 0.044, 0, 0.014],
      [0.092, 0.234, 0.207, 0.043, 0, 0.048],
      [0.161, 0.212, 0.191, 0.031, 0, 0.073],
    ],
    c,
    nose,
  )
  const panel = add(c, [0, 0.063, 0.148])
  g.box(black, panel, [0.373, 0.302, 0.104], 0.019)
  const dial = add(panel, [-0.071, 0.054, 0.038])
  g.band(oxide, dial, -0.016, 0.053, 0.093, 0, 0.009, m.n, nose)
  g.band(nickel, dial, 0.037, 0.077, 0.079, 0, 0.009, m.n, nose)
  g.band(chalk, dial, 0.067, 0.083, 0.067, 0, 0.006, m.n, nose)
  const stop = add(panel, [0.104, -0.073, 0.052])
  g.band(stripe, stop, -0.016, 0.023, 0.056, 0, 0.006, m.n, nose)
  g.band(black, stop, 0.019, 0.072, 0.029, 0, 0.006, m.n, nose)
  g.band(red, stop, 0.063, 0.097, 0.042, 0, 0.009, m.n, nose)
  const readout = add(panel, [0.091, 0.058, 0.053])
  g.box(darkPane, readout, [0.123, 0.091, 0.039], 0.006)
  // Two raised toggles can be worked through the same weather shutter.
  for (const s of sides) {
    const p = add(panel, [-0.057 + s * 0.052, -0.077, 0.073])
    g.band(zinc, p, -0.044, 0.029, 0.036, 0, 0.009, m.n, nose)
    const q = add(p, [s * 0.013, 0.022, 0.139])
    g.pipe(chrome, p, q, 0.012, m.n)
    g.band(s > 0 ? boot : primer, q, -0.044, 0.026, 0.023, 0, 0.009, m.n, nose)
  }
  const tube: V = [-0.963, 0.799, -1.467]
  formedTube(
    g,
    black,
    [
      tube,
      [-1.139, 1.116, -1.479],
      [-1.166, 1.34, -1.254],
      [-1.071, 1.574, -0.891],
      add(c, [-0.053, 0.007, -0.138]),
    ],
    0.037,
    0.157,
    m.n,
  )
  const hood = add(c, [0, 0.223, 0.141])
  g.loft(
    paint,
    [
      [-0.239, 0.199, 0.034, 0.007, 0, -0.013],
      [0.071, 0.245, 0.036, 0.011, 0, 0.044],
      [0.204, 0.243, 0.017, 0.009, 0, 0.026],
    ],
    hood,
    nose,
  )
  if (!fine) return
  g.beam(oxide, add(dial, [0, 0, 0.083]), add(dial, [0.039, 0.033, 0.086]), 0.009, 0.007)
  for (let k = 0; k < 11; k++) {
    const a = (k + 0.05) * 0.312
    const p = at(dial, radial(a), 0.083, 0.051, 0)
    g.pipe(k > 8 ? red : iron, p, add(p, [0, 0, 0.006]), 0.004, 6)
  }
  socketHead(g, add(dial, [0, 0, 0.083]), Z, 0.011)
  stamp(g, 'A2', add(readout, [0, 0, 0.0195]), 0.044, ready, X, Y, 0.001)
  const shield = add(c, [-0.207, 0, -0.012])
  hatch(m, shield, side(-1), 0.197, 0.211, paint, 'B')
  for (const s of sides) {
    const p = add(c, [s * 0.198, 0.058, -0.009])
    formedTube(
      g,
      iron,
      [
        p,
        add(p, [s * 0.068, 0.034, 0.109]),
        add(p, [s * 0.081, -0.156, 0.303]),
        add(p, [s * 0.057, -0.184, 0.061]),
      ],
      0.018,
      0.066,
      11,
    )
    const bracket = add(base, [s * 0.119, 0.077, 0.182])
    socketHead(g, bracket, Y, 0.019)
  }
  const spur = add(rest, [0, 0.037, -0.17])
  hose(m, spur, [-0.782, 1.501, -1.109], [-0.639, 0.928, -1.627], [-0.469, 0.669, -1.311], 0.025)
}

// Troughs are removable. The shallow, discontinuous flutes on the quill
// carry abrasive swarf back to the scavenging ring.
function relief(m: Rig) {
  const { g, fine, paint } = m
  for (const s of sides) {
    const c: V = [s * 0.503, 0.438, 0.017]
    g.box(iron, c, [0.276, 0.276, 0.217], 0.027)
    const feed = add(c, [0, 0.082, -0.102])
    g.band(zinc, feed, -0.619, 0.119, 0.091, 0, 0.011, m.n, nose)
    g.band(black, feed, -0.587, -0.19, 0.116, 0, 0.013, m.n, nose)
    const lower: V = [s * 0.362, 0.059, 1.041]
    const peg = add(lower, [-0.061 * s, 0.173, -0.081])
    g.pipe(black, peg, [s * 0.294, 0.277, 0.531], 0.049, m.n)
    g.pipe(paint, [s * 0.294, 0.277, 0.531], [s * 0.418, 0.341, 0.474], 0.061, m.n)
    if (!fine) continue
    const outlet = add(c, [s * 0.113, 0.039, 0.063])
    g.band(black, outlet, -0.018, 0.076, 0.069, 0, 0.006, m.n, side(s))
    socketHead(g, at(outlet, side(s), 0.076, 0, 0), side(s)[0], 0.023)
    const p: V = [s * 1.081, 0.655, -0.597]
    g.box(iron, p, [0.196, 0.181, 0.231], 0.017)
    const f = side(s)
    hatch(m, at(p, f, 0.094, 0, 0), f, 0.161, 0.123, paint)
    const tail: V = [s * 0.592, 0.522, -1.65]
    const q = add(tail, [0, 0.198, -0.038])
    g.beam(iron, q, [s * 0.716, 0.258, -1.789], 0.061, 0.093, 0.011)
    formedTube(
      g,
      oxide,
      [q, add(q, [0.131 * s, 0.112, -0.067]), [s * 0.816, 0.684, -1.73], [s * 0.814, 0.556, -1.613]],
      0.024,
      0.061,
      9,
    )
    const roller: V = [s * 0.661, 0.731, -1.067]
    g.pipe(iron, roller, [s * 0.829, 0.796, -0.611], 0.061, m.n)
  }
  const valve: V = [0, 0.343, 0.58]
  g.box(iron, valve, [0.67, 0.249, 0.196], 0.026)
  g.box(black, add(valve, [0, 0, 0.099]), [0.54, 0.182, 0.069], 0.011)
  if (!fine) return
  for (let j = -3; j <= 3; j++) {
    const p = add(valve, [0.063 * j, 0, 0.133])
    g.box(j === 0 ? oxide : zinc, p, [0.034, 0.129, 0.051], 0.006)
    socketHead(g, add(p, [0, 0.033, 0.0255]), Z, 0.011)
  }
  for (let k = 0; k < 8; k++) {
    const a = (tau * k) / 8,
      f = radial(a)
    const rows = Array.from({ length: 24 }, (_, j) => {
      const t = j / 23,
        v = a + 0.32 * t
      const h = 0.583 + t * 0.602
      return [
        [-0.021, 0.352],
        [-0.017, 0.37],
        [0.006, 0.372],
        [0.021, 0.354],
      ].map(([u, r]) => at(bore, radial(v + u), h, r, 0))
    })
    skin(g, rows, (j, i) => shade(iron, 0.73 + 0.166 * i + 0.082 * Math.cos(0.231 * j)))
    for (const z of [0.579, 1.184]) {
      const p = at(bore, f, z, 0.357, 0)
      g.box(black, p, [0.061, 0.036, 0.056], 0.006, f)
      socketHead(g, at(p, rim(a), 0.018, 0, 0), rim(a)[0], 0.012)
    }
  }
  const cover: V = [0, 0.839, -1.849]
  g.box(black, cover, [0.681, 0.282, 0.103], 0.019)
  for (let j = -4; j <= 4; j++) {
    const v = add(cover, [0.067 * j, 0, -0.052])
    g.box(j === -3 ? oxide : iron, v, [0.044, 0.239, 0.067], 0.009)
    socketHead(g, add(v, [0, 0.081, -0.0335]), aft[0], 0.011)
    weep(g, add(v, [0, 0.081, -0.0335]), [0.002, -0.146, 0], aft[0], 0.027, j + 91)
  }
  const service: V = [0, 0.627, -1.747]
  forge(
    g,
    ash,
    service,
    aft,
    [
      [-0.044, 0.394, 0.106],
      [0.071, 0.421, 0.087],
      [0.124, 0.361, 0.071],
    ],
    21,
  )
  hatch(m, add(service, [0, 0, -0.124]), aft, 0.571, 0.093, iron, 'T22')
  const label: V = [0.409, 0.852, -1.814]
  g.box(paint, label, [0.143, 0.298, 0.087], 0.017)
  weld(g, add(label, [-0.047, 0.118, -0.0435]), add(label, [0.051, 0.111, -0.0435]), aft[0], 0.006, 14)
  // Do not cover the side emergency loop or either gear inspection plate.
  for (const s of sides) {
    const edge: V = [s * 0.697, 0.752, 0.132]
    const flange = add(edge, [s * 0.147, 0, -0.204])
    const support = add(flange, [s * 0.073, -0.124, -0.179])
    g.beam(iron, flange, support, 0.137, 0.104, 0.011)
    trunnion(m, flange, transverse, 0.079, 0.139, iron)
    g.box(black, add(support, [0.007 * s, 0.194, -0.021]), [0.187, 0.416, 0.194], 0.018)
    g.box(oxide, add(support, [0.007 * s, 0.302, 0.061]), [0.207, 0.061, 0.098], 0.011)
    const pin = add(support, [s * 0.1, 0.151, -0.017])
    g.band(iron, pin, -0.026, 0.039, 0.063, 0, 0.007, 12, side(s))
    socketHead(g, add(pin, [s * 0.039, 0, 0]), [s, 0, 0], 0.027)
  }
  const p: V = [0.976, 0.729, -0.105]
  hatch(m, p, nose, 0.227, 0.116, black)
  const strip: V = [0.965, 0.778, -0.061]
  g.box(iron, strip, [0.246, 0.124, 0.071], 0.016)
  scuff(g, add(strip, [-0.076, 0.031, 0.0355]), add(strip, [0.096, 0.019, 0.0355]), Z, 0.023, 23)
  g.box(amber, add(strip, [0, 0, 0.034]), [0.113, 0.041, 0.036], 0.006)
}
