// Dry-side freight lift. A removable pair of splayed legs steadies the
// tall portal when it stands out on an unfinished slab. Nearly all moving
// parts run in open air. Heavy plant travels below the reeving clear of
// the dust. Only the transfer controls have a canopy.
import { add, X, Y, Z, type V } from '../../vessel/geometry'
import { formedTube } from '../../port/metalwork'
import { stamp } from '../civic/joinery.ts'
import { forge, shade, sides, socketHead, strand, tau, vertical } from '../foundry/form.ts'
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
import { lip, station } from './landing.ts'

const mastX = 1.183
const footZ = [-1.169, 1.418]
function plinth(m: Rig) {
  const { g, fine, paint, trim } = m
  for (const s of sides) {
    const x = s * mastX
    const f = side(s)
    for (const z of footZ) {
      const v: V = [x, 0, z]
      g.box(black, add(v, [0, 0.049, 0]), [0.526, 0.098, 0.767], 0.021)
      g.loft(
        iron,
        [
          [0.037, 0.219, 0.341, 0.029],
          [0.119, 0.247, 0.339, 0.034],
          [0.377, 0.157, 0.182, 0.036],
        ],
        v,
        vertical,
      )
      for (const t of sides)
        for (const q of sides) {
          const u = add(v, [t * 0.193, 0, q * 0.279])
          g.band(oxide, u, 0.058, 0.167, 0.041, 0, 0.004, m.n, up)
          if (fine) {
            g.band(zinc, u, 0.15, 0.191, 0.028, 0, 0.004, 6, up)
            socketHead(g, add(u, [0, 0.191, 0]), Y, 0.014)
          }
        }
      const saddle = add(v, [0, 0.388, 0])
      g.box(paint, saddle, [0.351, 0.196, 0.382], 0.019)
      g.band(iron, saddle, -0.209, 0.211, 0.116, 0, 0.017, m.round, transverse)
      g.band(trim, saddle, 0.157, 0.226, 0.086, 0, 0.006, m.n, f)
      if (!fine) continue
      g.band(nickel, saddle, 0.207, 0.253, 0.046, 0, 0.008, 6, f)
      socketHead(g, at(saddle, f, 0.253, 0, 0), f[0], 0.023)
      for (const t of sides) {
        const p = add(saddle, [0, -0.134, 0.172 * t])
        g.beam(
          iron,
          add(p, [-0.127, 0, -0.064 * t]),
          add(p, [0.131, 0.009, 0.063 * t]),
          0.074,
          0.068,
          0.006,
        )
        g.band(black, p, 0.137, 0.207, 0.047, 0, 0.006, 14, f)
        socketHead(g, at(p, f, 0.207, 0, 0), f[0], 0.019)
      }
    }
    const heel: V = [x, 0.423, -1.146],
      head: V = [x, 6.152, -1.118]
    g.beam(paint, heel, head, 0.147, 0.119, 0.013)
    for (const t of sides) {
      g.beam(iron, add(heel, [0, 0, t * 0.086]), add(head, [0, 0, t * 0.086]), 0.064, 0.213, 0.007)
    }
    g.box(chrome, [s * 1.059, 3.223, -0.931], [0.106, 5.431, 0.089], 0.006)
    g.box(zinc, [s * 1.094, 3.251, -0.978], [0.083, 5.417, 0.137], 0.009)
    const p: V = [s * 1.272, 0.39, 1.42],
      q: V = [s * 1.268, 5.618, -1.111]
    // A tapered pair of flanges, with an open diagonal web between.
    const u = add(p, [s * 0.046, 0.041, 0.136]),
      v = add(q, [s * 0.058, -0.14, 0.391])
    g.beam(paint, p, q, 0.113, 0.12, 0.012)
    g.pipe(iron, u, v, 0.051, m.n)
    const cells = 9
    for (let j = 0; j < cells; j++) {
      const a = lerp(p, q, j / cells),
        b = lerp(u, v, (j + 0.37) / cells),
        c = lerp(p, q, (j + 1) / cells)
      g.beam(j % 2 ? zinc : oxide, a, b, 0.052, 0.054)
      g.beam(iron, b, c, 0.041, 0.046)
      if (!fine) continue
      const stud = at(b, f, 0.007, 0, 0)
      g.band(iron, stud, -0.044, 0.069, 0.047, 0, 0.004, 10, f)
      socketHead(g, at(stud, f, 0.069, 0, 0), f[0], 0.017)
    }
    g.beam(black, add(heel, [0, -0.216, 0]), add(p, [0, -0.185, 0]), 0.079, 0.123, 0.007)
    g.pipe(iron, add(heel, [0, -0.139, 0]), add(p, [0, -0.113, 0]), 0.024, m.n)
    const hub = add(q, [-0.044 * s, -0.054, 0])
    trunnion(m, hub, transverse, 0.135, 0.143)
    if (!fine) continue
    for (const j of [0.138, 0.597, 0.78]) {
      const c = lerp(heel, head, j)
      g.box(zinc, c, [0.238, 0.219, 0.287], 0.021)
      for (const t of sides) {
        const a = at(c, f, 0.119, 0.047 * t, 0.029)
        socketHead(g, a, f[0], 0.024)
        weep(g, a, [0.001, -0.105, 0], f[0], 0.046, t + 132)
      }
    }
    const lower = lerp(p, q, 0.112)
    const upper = lerp(p, q, 0.403)
    g.pipe(black, lower, upper, 0.094, 12)
    for (let j = 0; j < 8; j++) {
      const a = lerp(lower, upper, (j + 0.067) / 8)
      g.pipe(j % 2 ? iron : trim, a, lerp(lower, upper, (j + 0.72) / 8), 0.102, 12)
    }
  }
  // Hoisting load bypasses the detachable leg heels through this crossbeam.
  g.box(black, [0, 0.203, -1.181], [2.316, 0.251, 0.451], 0.038)
  g.box(iron, [0, 0.401, -1.261], [2.38, 0.231, 0.667], 0.026)
  g.box(oxide, [0, 0.523, -1.254], [2.069, 0.069, 0.649], 0.014)
}

function lintel(m: Rig) {
  const { g, fine, paint } = m
  // Concave lower flange kept clear of the rope on both sides.
  const cap: V = [0, 6.194, -1.207]
  g.loft(
    paint,
    [
      [-1.403, 0.119, 0.239, 0.029],
      [-1.262, 0.158, 0.321, 0.037],
      [-0.806, 0.157, 0.296, 0.026],
      [-0.289, 0.098, 0.182, 0.028, 0, -0.027],
      [0.413, 0.104, 0.174, 0.031, 0, -0.032],
      [0.909, 0.157, 0.302, 0.028],
      [1.28, 0.15, 0.299, 0.023],
      [1.411, 0.109, 0.216, 0.016],
    ],
    cap,
    transverse,
  )
  g.box(iron, [0, 6.309, -1.21], [2.727, 0.13, 0.403], 0.017)
  g.box(black, [0, 6.364, -1.21], [0.652, 0.078, 0.298], 0.012)
  for (const s of sides) {
    const f = side(s)
    const shoulder: V = [s * 0.976, 5.962, -1.309]
    g.box(iron, shoulder, [0.209, 0.491, 0.277], 0.014)
    g.beam(black, [s * 1.177, 5.104, -1.171], [s * 0.411, 6.186, -1.261], 0.117, 0.136, 0.009)
    g.beam(zinc, [s * 1.091, 5.356, -1.164], [s * 0.527, 6.152, -1.123], 0.058, 0.089, 0.006)
    const z = -1.147
    const hub: V = [s * 0.879, 5.781, z]
    g.band(black, hub, -0.143, 0.147, 0.401, 0, 0.021, m.big, transverse)
    g.band(nickel, hub, -0.069, 0.073, 0.433, 0.352, 0.015, m.big, transverse)
    for (const t of sides) {
      const face = side(t)
      g.band(oxide, hub, 0.028, 0.094, 0.454, 0.369, 0.007, m.big, face)
      g.band(iron, hub, 0.109, 0.169, 0.324, 0, 0.018, m.round, face)
      g.band(paint, hub, 0.154, 0.189, 0.221, 0, 0.024, m.round, face)
      g.band(zinc, hub, 0.168, 0.271, 0.124, 0, 0.011, m.n, face)
      g.beam(
        iron,
        at(hub, face, 0.218, 0, -0.044),
        at(hub, face, 0.216, 0.038, 0.46),
        0.083,
        0.112,
        0.007,
      )
      if (!fine) continue
      g.band(black, hub, 0.237, 0.294, 0.089, 0, 0.009, 10, face)
      g.band(bronze, hub, 0.268, 0.307, 0.066, 0, 0.007, 6, face)
      socketHead(g, at(hub, face, 0.307, 0, 0), face[0], 0.034)
      for (let j = 0; j < 9; j++) {
        const a = (tau * j) / 9
        const c = at(hub, face, 0.169, 0.276 * Math.cos(a), 0.276 * Math.sin(a))
        g.band(black, c, -0.019, 0.014, 0.039, 0, 0.005, 12, face)
        socketHead(g, at(c, face, 0.014, 0, 0), face[0], 0.014)
      }
    }
    const c: V = [s * 0.879, 5.781, z]
    const n = fine ? 32 : 9
    const rope = Array.from({ length: n + 1 }, (_, j): V => {
      const a = (Math.PI * j) / n
      return add(c, [0, 0.438 * Math.sin(a), 0.438 * Math.cos(a)])
    })
    rope.unshift([s * 0.879, 3.761, -0.709])
    rope.push([s * 0.879, 0.89, -1.585])
    strand(g, cold, rope, 0.028, fine ? 11 : 6)
    if (!fine) continue
    // Plates lock the five-piece crosshead around the mast ends.
    for (const t of sides) {
      const b = add(cap, [s * 1.257, 0.114, t * 0.176])
      g.band(black, b, -0.014, 0.061, 0.092, 0, 0.011, 14, up)
      g.band(zinc, b, 0.029, 0.091, 0.057, 0, 0.006, 6, up)
      socketHead(g, add(b, [0, 0.091, 0]), Y, 0.018)
    }
    g.band(zinc, shoulder, 0.021, 0.165, 0.119, 0, 0.011, 18, f)
    socketHead(g, at(shoulder, f, 0.165, 0, 0), f[0], 0.043)
  }
}

export function portal(m: Rig) {
  plinth(m)
  lintel(m)
  winding(m)
  sling(m)
  pallet(m)
  controls(m)
  protect(m)
}

// Two drums share a short differential. The curb-side end is flanged
// directly to a brake.
function winding(m: Rig) {
  const { g, fine, paint, trim } = m
  const c: V = [0, 0.881, -1.238]
  g.band(nickel, c, -1.171, 1.178, 0.141, 0, 0.009, m.round, transverse)
  for (const s of sides) {
    const hub = add(c, [s * 0.747, 0, 0])
    g.band(iron, hub, -0.227, 0.22, 0.306, 0, 0.017, m.big, transverse)
    g.band(line, hub, -0.162, 0.157, 0.33, 0, 0.014, m.big, transverse)
    const k = side(s)
    for (const t of sides) {
      const f = side(t)
      g.band(oxide, hub, 0.153, 0.191, 0.387, 0, 0.009, m.big, f)
      g.band(black, hub, 0.183, 0.248, 0.271, 0, 0.021, m.round, f)
      g.band(zinc, hub, 0.228, 0.261, 0.173, 0, 0.014, m.n, f)
      const flange = at(hub, f, 0.226, 0, -0.156)
      g.box(iron, flange, [0.087, 0.482, 0.302], 0.023)
      if (!fine) continue
      for (let j = 0; j < 9; j++) {
        const a = (tau * j) / 9
        const v = at(hub, f, 0.191, 0.316 * Math.cos(a), 0.316 * Math.sin(a))
        socketHead(g, v, f[0], 0.017)
      }
    }
    const slab = add(hub, [0, -0.284, 0.243])
    g.box(paint, slab, [0.525, 0.274, 0.413], 0.023)
    hatch(m, add(slab, [0, 0, 0.201]), nose, 0.373, 0.201, black, s < 0 ? 'R' : 'L')
    if (!fine) continue
    const coil = Array.from({ length: 257 }, (_, i): V => {
      const u = i / 256
      return at(
        hub,
        k,
        -0.134 + 0.272 * u,
        0.343 * Math.sin(tau * u * 8),
        0.343 * Math.cos(tau * u * 8),
      )
    })
    strand(g, cold, coil, 0.0178, 9)
    const p = at(hub, k, 0.244, 0, 0)
    g.band(trim, p, -0.037, 0.071, 0.166, 0, 0.011, 14, k)
    g.band(iron, p, 0.051, 0.13, 0.103, 0, 0.011, 14, k)
    socketHead(g, at(p, k, 0.13, 0, 0), k[0], 0.041)
    // Brake return exits through an iron shoe above the drum.
    const shoe = add(hub, [0.196 * s, 0.296, -0.011])
    g.box(iron, shoe, [0.169, 0.172, 0.433], 0.019)
    for (const q of sides) {
      const p = add(shoe, [0, 0.086, q * 0.124])
      g.band(zinc, p, -0.044, 0.092, 0.043, 0, 0.007, 8, up)
      socketHead(g, add(p, [0, 0.092, 0]), Y, 0.022)
    }
    hose(
      m,
      shoe,
      add(shoe, [-0.122 * s, 0.404, 0]),
      [s * 0.331, 1.609, -1.491],
      [s * 0.212, 1.209, -1.319],
      0.022,
    )
  }
  g.loft(
    paint,
    [
      [-0.451, 0.226, 0.243, 0.049],
      [-0.324, 0.353, 0.382, 0.083],
      [0.211, 0.313, 0.401, 0.092],
      [0.426, 0.25, 0.183, 0.031],
    ],
    c,
    transverse,
  )
  const boss = add(c, [0, 0, 0.313])
  g.band(black, boss, -0.121, 0.163, 0.349, 0, 0.028, m.big, nose)
  g.band(iron, boss, 0.091, 0.241, 0.306, 0, 0.021, m.round, nose)
  g.band(zinc, boss, 0.217, 0.279, 0.193, 0, 0.015, m.round, nose)
  g.band(primer, boss, 0.231, 0.311, 0.133, 0, 0.009, 8, nose)
  const stack = add(c, [-0.017, 0.406, -0.021])
  g.band(iron, stack, -0.162, 0.379, 0.237, 0, 0.018, m.round, up)
  g.band(paint, stack, 0.316, 0.477, 0.258, 0, 0.021, m.round, up)
  g.band(black, stack, 0.457, 0.516, 0.193, 0, 0.016, m.n, up)
  for (let j = 0; j < (fine ? 11 : 4); j++) {
    const h = -0.047 + j * (fine ? 0.034 : 0.097)
    g.band(j % 3 ? zinc : oxide, stack, h, h + (fine ? 0.017 : 0.041), 0.263, 0.217, 0.003, m.n, up)
  }
  hatch(m, [0, 0.882, -1.626], aft, 0.396, 0.37, iron, 'L2')
  if (!fine) return
  const cover = add(boss, [0, 0, 0.311])
  g.band(iron, cover, -0.019, 0.037, 0.094, 0, 0.011, 8, nose)
  socketHead(g, add(cover, [0, 0, 0.037]), Z, 0.053)
  for (let j = 0; j < 11; j++) {
    const a = (tau * j) / 11
    const v = at(boss, nose, 0.241, 0.25 * Math.cos(a), 0.25 * Math.sin(a))
    g.band(oxide, v, -0.017, 0.019, 0.029, 0, 0.006, 10, nose)
    socketHead(g, add(v, [0, 0, 0.019]), Z, 0.014)
  }
  for (const s of sides) {
    const p: V = [s * 0.091, 1.632, -1.186]
    formedTube(
      g,
      black,
      [p, add(p, [s * 0.274, 0.116, 0.123]), [s * 0.371, 1.251, -0.911], [s * 0.207, 1.062, -0.752]],
      0.033,
      0.106,
      11,
    )
  }
}

// Low open freight floor. A cranked side bail takes the pull into the
// middle of the platform, free of the cargo area. The rope terminates
// in a bolted wedge socket above a pinned balance beam.
function sling(m: Rig) {
  const { g, fine, paint, trim } = m
  for (const s of sides) {
    const f = side(s)
    const crown: V = [s * 0.879, 3.817, -0.709]
    const rocker: V = [s * 1.017, 3.512, -0.651]
    const toe: V = [s * 1.031, 2.561, 0.601]
    g.loft(
      iron,
      [
        [-0.294, 0.101, 0.097, 0.016],
        [-0.139, 0.089, 0.087, 0.013],
        [0.043, 0.041, 0.052, 0.006],
      ],
      crown,
      up,
    )
    g.band(zinc, crown, -0.031, 0.063, 0.065, 0, 0.006, m.n, up)
    trunnion(m, rocker, transverse, 0.113, 0.132)
    g.beam(trim, rocker, toe, 0.112, 0.104, 0.009)
    g.beam(iron, add(rocker, [0, -0.079, 0]), [s * 1.017, 2.599, -0.629], 0.113, 0.128, 0.009)
    g.beam(paint, lerp(rocker, toe, 0.356), [s * 1.036, 2.423, -0.289], 0.099, 0.067, 0.011)
    for (const y of [2.398, 3.336]) {
      const axle: V = [s * 1.048, y, -0.779]
      g.box(iron, add(axle, [0, 0, 0.072]), [0.182, 0.33, 0.234], 0.017)
      g.band(boot, axle, -0.069, 0.079, 0.127, 0, 0.008, m.round, transverse)
      g.band(zinc, axle, -0.087, 0.083, 0.113, 0, 0.006, m.round, transverse)
      g.band(black, axle, -0.103, 0.107, 0.069, 0, 0.008, m.n, transverse)
      if (fine) {
        socketHead(g, at(axle, f, s > 0 ? 0.107 : 0.103, 0, 0), f[0], 0.029)
        for (const q of sides) {
          const p = add(axle, [s * 0.102, 0.164 * q, 0.08])
          g.box(oxide, p, [0.103, 0.082, 0.161], 0.011)
          socketHead(g, at(p, f, 0.0515, 0, 0), f[0], 0.018)
        }
      }
    }
    g.box(iron, [s * 1.033, 2.906, -0.571], [0.157, 0.996, 0.153], 0.016)
    if (!fine) continue
    for (const q of sides) {
      const p = add(crown, [0, -0.168, 0.044 * q])
      g.band(oxide, p, -0.132, 0.108, 0.036, 0, 0.006, 8, f)
      socketHead(g, at(p, f, 0.108, 0, 0), f[0], 0.018)
    }
    formedTube(
      g,
      cold,
      [
        add(crown, [0, 0.369, 0]),
        add(crown, [-0.084 * s, 0.202, -0.027]),
        add(crown, [-0.096 * s, -0.146, 0.011]),
        add(crown, [0, -0.266, 0.019]),
      ],
      0.023,
      0.077,
      11,
    )
    for (const y of [0.104, 0.201]) {
      const point = add(crown, [-0.043 * s, y, 0])
      g.box(zinc, point, [0.147, 0.051, 0.081], 0.01)
      socketHead(g, add(point, [0, 0.001, 0.0405]), Z, 0.013)
    }
    trunnion(m, toe, transverse, 0.086, 0.086, iron)
    const p = lerp(rocker, toe, 0.553),
      q = lerp(rocker, toe, 0.886)
    g.pipe(trim, p, q, 0.085, 9)
    for (let i = 0; i < 4; i++) {
      const a = lerp(p, q, i * 0.246 + 0.021)
      g.pipe(zinc, a, lerp(p, q, i * 0.246 + 0.156), 0.092, 9)
    }
  }
}

function pallet(m: Rig) {
  const { g, paint, trim, fine } = m
  const platen: V = [0, 2.471, 0.27]
  g.loft(
    iron,
    [
      [-0.997, 0.957, 0.103, 0.028],
      [-0.847, 1.106, 0.16, 0.042],
      [0.791, 1.132, 0.166, 0.031],
      [1.014, 1.049, 0.153, 0.042],
    ],
    platen,
    nose,
  )
  // Floor is split around two roller beds. The roller crests may rise
  // five millimetres above the plain deck.
  for (const x of [-0.831, 0, 0.831]) {
    g.box(black, [x, 2.649, 0.36], [x ? 0.421 : 0.551, 0.162, 1.854], 0.014)
  }
  for (const s of sides) {
    const x = s * 0.451
    g.box(boot, [x, 2.614, 0.313], [0.357, 0.096, 1.814], 0.017)
    for (let j = 0; j < 11; j++) {
      const c: V = [x, 2.678, -0.41 + j * 0.154]
      g.band(j % 3 ? shade(nickel, 0.738) : oxide, c, -0.173, 0.174, 0.057, 0, 0.006, m.n, transverse)
      if (!fine) continue
      for (const q of sides) {
        const f = side(q)
        g.band(iron, c, 0.109, 0.133, 0.059, 0, 0.003, 9, f)
        g.band(chrome, c, 0.158, 0.192, 0.039, 0, 0.004, 12, f)
      }
    }
    g.box(trim, [s * 1.072, 2.584, 0.363], [0.081, 0.257, 1.839], 0.016)
    const f = side(s)
    for (const z of [-0.492, 0.501, 1.119]) {
      const shoe: V = [s * 0.958, 2.372, z]
      g.loft(
        black,
        [
          [-0.183, 0.079, 0.113, 0.014],
          [-0.064, 0.136, 0.187, 0.027],
          [0.201, 0.114, 0.176, 0.029],
        ],
        shoe,
        f,
      )
      g.band(oxide, shoe, 0.161, 0.209, 0.087, 0, 0.009, m.n, f)
      if (fine) {
        g.band(zinc, shoe, 0.189, 0.233, 0.063, 0, 0.006, 6, f)
        socketHead(g, at(shoe, f, 0.233, 0, 0), f[0], 0.024)
      }
    }
  }
  for (const z of [-0.477, 0.163, 0.713, 1.154]) {
    g.box(paint, [0, 2.306, z], [2.12, 0.172, 0.124], 0.016)
    if (fine)
      for (let j = -3; j <= 3; j++) {
        const c: V = [j * 0.233, 2.225, z]
        g.box(iron, c, [0.114, 0.072, 0.169], 0.011)
        socketHead(g, add(c, [0, -0.036, 0]), [0, -1, 0], 0.018)
      }
  }
  // A short fold-down apron. Exposed toggles, driven by the winding
  // shaft underneath the pallet, pull it tight on the landing.
  const hinge: V = [0, 2.535, 1.311]
  g.band(black, hinge, -1.091, 1.084, 0.113, 0, 0.008, m.n, transverse)
  g.box(paint, [0, 2.567, 1.535], [2.031, 0.24, 0.456], 0.017)
  g.box(black, [0, 2.676, 1.522], [1.971, 0.108, 0.464], 0.009)
  lip(m, 2.097, 0.098, 0.224)
  for (const s of sides) {
    const f = side(s)
    g.band(iron, hinge, 0.856, 1.123, 0.13, 0, 0.017, m.round, f)
    g.band(trim, hinge, 1.097, 1.157, 0.094, 0, 0.009, m.n, f)
    g.box(iron, [s * 1.004, 2.654, 1.53], [0.123, 0.234, 0.439], 0.016)
    if (!fine) continue
    g.band(nickel, hinge, 1.129, 1.19, 0.057, 0, 0.008, 6, f)
    socketHead(g, at(hinge, f, 1.19, 0, 0), f[0], 0.031)
    const claw: V = [s * 0.783, 2.453, 1.68]
    const p = add(claw, [0, -0.193, -0.563])
    trunnion(m, claw, transverse, 0.069, 0.073)
    g.pipe(iron, p, claw, 0.054, 12)
    g.pipe(nickel, lerp(p, claw, 0.191), lerp(p, claw, 0.617), 0.071, 14)
    for (let j = 0; j < 8; j++) {
      const start: V = [s * 0.855, 2.729, -0.412 + j * 0.205]
      g.box(zinc, start, [0.114, 0.017, 0.072], 0.005)
      g.box(black, add(start, [0, 0.003, 0]), [0.063, 0.014, 0.032], 0.004)
    }
  }
  for (let j = -6; j <= 6; j++) {
    const p: V = [0.123 * j, 2.731, 1.53]
    g.box(j % 3 ? bronze : iron, p, [0.054, 0.014, 0.291], 0.004)
    if (fine) scuff(g, add(p, [-0.011, 0.007, -0.084]), add(p, [0.001, 0.007, 0.095]), Y, 0.011, j + 36)
  }
}

// Recessed cargo stops and lock bars, crossed bracing on the back wall,
// a screened pendant under the only shade on the whole structure.
function controls(m: Rig) {
  const { g, fine, paint, trim } = m
  g.box(iron, [0, 3.014, -0.519], [2.059, 0.686, 0.117], 0.021)
  g.box(black, [0, 3.323, -0.488], [2.168, 0.127, 0.155], 0.013)
  for (const s of sides) {
    const x = s * 1.053,
      f = side(s)
    g.beam(
      s < 0 ? paint : oxide,
      [s * 0.893, 2.741, -0.406],
      [-s * 0.833, 3.311, -0.406],
      0.071,
      s < 0 ? 0.064 : 0.072,
      0.008,
    )
    const back: V = [x, 3.655, -0.488]
    const front: V = [x, 3.674, 1.162]
    for (const z of [-0.482, 0.297, 1.124]) {
      g.box(paint, [x, 3.157, z], [0.088, 1.097, 0.098], 0.011)
      g.box(zinc, [x, 2.761, z], [0.127, 0.221, 0.126], 0.011)
      if (fine) {
        g.band(oxide, [x, 3.638, z], -0.066, 0.076, 0.069, 0, 0.009, m.n, up)
        socketHead(g, [x, 3.714, z], Y, 0.028)
      }
    }
    formedTube(
      g,
      iron,
      [add(back, [0, -0.263, 0]), back, front, add(front, [0, -0.431, 0])],
      0.047,
      0.147,
      fine ? 14 : 7,
    )
    g.beam(trim, add(back, [0, -0.389, 0]), add(front, [0, -0.408, 0]), 0.073, 0.086, 0.007)
    g.box(iron, [x, 2.889, 0.348], [0.097, 0.336, 1.689], 0.016)
    const shield = add(front, [0, -0.212, -0.041])
    g.box(black, shield, [0.134, 0.584, 0.287], 0.018)
    if (s === 1) station(m, add(shield, [0, 0, 0.143]))
    if (!fine) {
      if (s === -1) {
        g.box(trim, add(shield, [0, 0, 0.14]), [0.158, 0.481, 0.091], 0.019)
        g.pipe(iron, add(shield, [0, -0.129, 0.176]), add(shield, [0, 0.129, 0.311]), 0.034, m.n)
      }
      continue
    }
    const strip = add(front, [0, -0.489, -0.449])
    g.band(black, strip, -0.312, 0.229, 0.059, 0, 0.008, m.n, nose)
    for (let j = 0; j < 6; j++) {
      const z = 0.159 + j * 0.141
      g.band(oxide, [x, 3.665, z], -0.033, 0.044, 0.056, 0, 0.006, 12, nose)
    }
    for (let j = 0; j < 7; j++) {
      const holder: V = [x, 2.91, -0.278 + j * 0.222]
      g.box(j === 5 ? primer : paint, at(holder, f, 0.048, 0, 0), [0.027, 0.266, 0.181], 0.011)
      const p = at(holder, f, 0.0615, 0, 0.081)
      socketHead(g, p, f[0], 0.016)
      weep(g, p, [0, -0.149, 0.003], f[0], 0.026, j + 33)
    }
    const plate = add(shield, [0, 0, 0.14])
    if (s === -1) {
      // Manual pawl disengagement. A spring-loaded pull pin must be
      // released before the lever can tip up through the guard.
      g.box(trim, plate, [0.158, 0.481, 0.091], 0.019)
      const root = add(plate, [0, -0.113, 0.033])
      g.band(black, root, -0.023, 0.112, 0.076, 0, 0.012, 18, nose)
      g.band(zinc, root, 0.093, 0.137, 0.059, 0, 0.009, 12, nose)
      const lever = add(root, [0, 0.247, 0.178])
      g.pipe(iron, add(root, [0, 0, 0.113]), lever, 0.023, 10)
      g.pipe(
        red,
        lerp(add(root, [0, 0, 0.113]), lever, 0.516),
        add(lever, [0, 0.016, 0.005]),
        0.038,
        12,
      )
      g.band(chrome, root, 0.126, 0.156, 0.041, 0, 0.004, 6, nose)
      socketHead(g, add(root, [0, 0, 0.156]), Z, 0.017)
      const pin = add(plate, [0.014, 0.174, 0])
      g.band(iron, pin, 0.037, 0.118, 0.033, 0, 0.006, 10, nose)
      g.band(stripe, pin, 0.101, 0.143, 0.046, 0, 0.009, 14, nose)
      for (const t of sides) {
        const x = t * 0.081
        formedTube(
          g,
          zinc,
          [
            add(plate, [x, -0.191, 0.019]),
            add(plate, [x, -0.183, 0.164]),
            add(plate, [x, 0.182, 0.246]),
            add(plate, [x, 0.207, 0.027]),
          ],
          0.013,
          0.051,
          10,
        )
      }
    }
  }
  const beam: V = [0, 3.605, -0.562]
  g.box(paint, beam, [2.004, 0.101, 0.153], 0.011)
  for (let j = -2; j <= 2; j++) {
    const p = add(beam, [j * 0.346, -0.142, 0])
    g.box(j === -2 ? oxide : iron, p, [0.063, 0.381, 0.072], 0.009)
  }
  const sign: V = [-0.254, 3.124, -0.372]
  g.box(black, sign, [0.892, 0.336, 0.069], 0.017)
  hatch(m, add(sign, [0, 0, 0.032]), nose, 0.756, 0.245, paint, 'F12')
  // The weather hood belongs only to the starboard control box.
  const hood: V = [1.073, 3.914, 1.112]
  g.beam(iron, [1.071, 3.554, 1.034], hood, 0.083, 0.097, 0.011)
  g.loft(
    paint,
    [
      [-0.146, 0.121, 0.086, 0.019, 0, -0.039],
      [0.103, 0.127, 0.048, 0.014],
      [0.281, 0.124, 0.034, 0.013, 0, -0.071],
    ],
    hood,
    nose,
  )
  g.box(amber, add(hood, [0, -0.076, 0.231]), [0.166, 0.068, 0.052], 0.009)
  if (!fine) return
  for (const s of sides) {
    const x = 0.774 * s
    const p: V = [x, 2.923, -0.432]
    g.box(black, p, [0.298, 0.265, 0.151], 0.011)
    for (const t of sides) {
      const u = add(p, [t * 0.073, 0, 0.071])
      g.box(iron, u, [0.101, 0.198, 0.049], 0.007)
      socketHead(g, add(u, [0, 0.047, 0.0245]), Z, 0.018)
    }
    const root: V = [s * 0.52, 3.217, -0.451]
    formedTube(
      g,
      zinc,
      [root, [s * 0.602, 3.358, -0.301], [s * 0.889, 3.524, -0.323], [s * 1.037, 3.458, -0.372]],
      0.022,
      0.074,
      10,
    )
  }
  for (const s of sides) socketHead(g, add(hood, [s * 0.122, 0, 0.078]), [s, 0, 0], 0.016)
}

function protect(m: Rig) {
  const { g, fine, paint, trim } = m
  // Close the open brace ends into broad cheek brackets. Hide the
  // nip where the suspension runs under each sheave.
  for (const s of sides) {
    const f = side(s),
      x = s * 1.288
    const top: V = [x, 5.509, -0.892]
    g.loft(
      iron,
      [
        [-0.261, 0.088, 0.162, 0.021, 0, 0.036],
        [-0.095, 0.093, 0.22, 0.024],
        [0.176, 0.099, 0.136, 0.026, 0, -0.061],
        [0.24, 0.049, 0.083, 0.014, 0, -0.096],
      ],
      top,
      nose,
    )
    const guard: V = [s * 0.877, 5.852, -0.747]
    g.loft(
      black,
      [
        [-0.254, 0.137, 0.088, 0.014, 0, -0.014],
        [-0.124, 0.153, 0.093, 0.01],
        [0.191, 0.169, 0.112, 0.024],
        [0.363, 0.127, 0.14, 0.035, 0, -0.097],
      ],
      guard,
      up,
    )
    if (!fine) continue
    for (const t of sides) {
      const boss = add(top, [0.101 * s, 0.014, -0.137 * t])
      g.band(zinc, boss, -0.026, 0.037, 0.066, 0, 0.009, 12, f)
      socketHead(g, at(boss, f, 0.037, 0, 0), f[0], 0.024)
    }
    hatch(m, add(guard, [0, 0.006, 0.157]), nose, 0.117, 0.399, paint)
    const latch: V = [s * 1.211, 6.202, -0.916]
    g.box(black, latch, [0.27, 0.211, 0.049], 0.011)
    for (const t of sides) {
      const c = add(latch, [t * 0.079, 0.039, 0.0245])
      socketHead(g, c, Z, 0.023)
      weep(g, c, [0.006, -0.126, 0], Z, 0.047, 31 + t)
    }
    weld(g, add(latch, [-0.091, -0.073, 0.0245]), add(latch, [0.09, -0.073, 0.0245]), Z, 0.006, 24)
    // Cast sacrificial bump stops only project underneath the floor,
    // outside the swept region of the two roller beds.
    const c: V = [s * 1.19, 1.335, -1.013]
    forge(
      g,
      paint,
      c,
      up,
      [
        [-0.224, 0.177, 0.139],
        [-0.134, 0.203, 0.147],
        [0.023, 0.189, 0.12],
        [0.114, 0.161, 0.101],
      ],
      18,
    )
    g.band(boot, c, 0.084, 0.214, 0.108, 0, 0.023, 14, up)
    g.band(ash, c, 0.183, 0.241, 0.096, 0, 0.017, 14, up)
    hose(
      m,
      add(c, [0, 0, -0.147]),
      [s * 1.23, 1.782, -1.456],
      [s * 0.566, 1.535, -1.704],
      [s * 0.564, 1.012, -1.29],
      0.024,
    )
  }
  if (!fine) return
  const plate: V = [-0.191, 6.221, -1.012]
  g.box(iron, plate, [0.671, 0.147, 0.109], 0.012)
  g.box(ash, add(plate, [0, 0, 0.051]), [0.557, 0.116, 0.041], 0.009)
  stamp(g, 'B23', add(plate, [0.069, 0, 0.0715]), 0.074, chalk, X, Y, 0.001)
  for (let i = 0; i < 3; i++)
    g.box(i === 2 ? trim : oxide, add(plate, [-0.208 + 0.038 * i, 0, 0.071]), [0.019, 0.067, 0.009])
  const p: V = [0, 0.482, -1.582]
  g.box(black, p, [1.341, 0.193, 0.124], 0.019)
  for (let j = -4; j <= 4; j++) {
    const c = add(p, [0.13 * j, 0, -0.052])
    g.box(j === -2 ? oxide : iron, c, [0.119, 0.159, 0.097], 0.012)
    socketHead(g, add(c, [0, 0.034, -0.0485]), aft[0], 0.014)
  }
  for (const s of sides) {
    const line: V = [s * 0.681, 3.002, -0.514]
    g.box(black, line, [0.463, 0.367, 0.119], 0.014)
    hatch(m, add(line, [0, 0, -0.056]), aft, 0.351, 0.274, iron, s === 1 ? 'T1' : '')
  }
}
