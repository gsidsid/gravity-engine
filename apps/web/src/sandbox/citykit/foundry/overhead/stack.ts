// A directional warning line pitched progressively toward the lower track.
// The cabinet sides taper towards the rear pivot so neighbours can turn
// without touching. The separate inverter and brine loop carry the ice load.
import { add, mul, sub, Z, type V, type Axes, type Shell } from '../../../vessel/geometry'
import { metal, formedTube, milled } from '../../../port/metalwork'
import { stamp } from '../../civic/joinery.ts'
import {
  bezier,
  coordinate,
  front,
  lateral,
  seal,
  sides,
  socketHead,
  steel,
  strand,
  vertical,
} from '../form.ts'
import { weep, scuff } from '../wear.ts'
import {
  aft,
  boltRing,
  bronze,
  charcoal,
  cold,
  dog,
  down,
  heat,
  kingpin,
  left,
  lettering,
  loom,
  mill,
  nut,
  zinc,
} from './hardware.ts'
import { focus, piston, soundMount } from './wave.ts'

const frost = metal.ceramic(0xa0a4a2)
const hush = metal.elastic(0x272b31)
const duct = metal.satin(0x373f48)
const line = metal.enamel(0x415562)
const strake = metal.enamel(0x555d60)
const amber = metal.grit(0x8f5935)
const black = metal.carbon(0x1c2328)
const lead = metal.cord(0x394346)
const skew = -1.062

type Cabinet = { p: V; axis: Axes; h: number; row: number }
function curve() {
  const boxes: Cabinet[] = []
  for (const [row, dip, h] of [
    [0, 0.075, 0.211],
    [1, 0.262, 0.251],
    [2, 0.476, 0.248],
    [3, 0.734, 0.304],
  ]) {
    const axis = focus(0, dip)
    const above = boxes[row - 1]
    const p: V = above
      ? sub(sub(above.p, mul(above.axis[2], above.h + 0.031)), mul(axis[2], h + 0.031))
      : [skew, 6.349, 1.113]
    boxes.push({ row, axis, h, p })
  }
  return boxes
}
const at = (c: Cabinet, d: number, x = 0, y = 0) => coordinate(c.p, c.axis, d, x, y)
const pivot = (c: Cabinet, s: number) => at(c, -0.433, s * 1.286)

function enclosure(g: Shell, c: Cabinet, fine: boolean) {
  const { p, axis, h, row } = c
  g.loft(
    row === 2 ? strake : line,
    [
      [-0.861, 1.054, h - 0.137, 0.044],
      [-0.792, 1.139, h - 0.115, 0.06],
      [-0.223, 1.171, h - 0.034, 0.063],
      [-0.08, 1.177, h - 0.012, 0.046],
    ],
    p,
    axis,
  )
  g.loft(
    charcoal,
    [
      [-0.099, 1.173, h - 0.016, 0.041],
      [-0.073, 1.182, h - 0.007, 0.041],
      [-0.042, 1.174, h - 0.011, 0.04],
      [-0.037, 1.149, h - 0.021, 0.035],
    ],
    p,
    axis,
  )
  g.box(black, at(c, -0.034), [0.027, 2.229, 2 * h - 0.079], 0.008, axis)
  for (const s of sides) {
    // Sacrificial front rub rail, locking shoe and the tapering cheek.
    g.box(
      row === 3 ? duct : strake,
      at(c, -0.021, 0, s * (h - 0.024)),
      [0.128, 2.272, 0.038],
      0.008,
      axis,
    )
    g.loft(
      row === 2 ? frost : duct,
      [
        [-0.692, 0.036, h - 0.103, 0.012],
        [-0.628, 0.074, h - 0.091, 0.019],
        [-0.137, 0.083, h - 0.02, 0.017],
        [0.013, 0.079, h - 0.014, 0.021],
        [0.048, 0.069, h - 0.037, 0.017],
      ],
      at(c, 0, s * 1.129),
      axis,
    )
    const q = pivot(c, s),
      ax = s === 1 ? lateral : left
    g.band(dog, q, -0.177, 0.037, 0.097, 0, fine ? 0.006 : 0, fine ? 20 : 7, ax)
    g.band(hush, q, -0.082, -0.045, 0.134, 0.089, fine ? 0.009 : 0, fine ? 20 : 7, ax)
    g.box(zinc, q, [0.081, 0.181, 0.233], fine ? 0.012 : 0)
    kingpin(g, add(q, [0.045 * s, 0, 0]), ax, 0.096, fine, steel)
    g.box(hush, at(c, -0.837, s * 0.771), [0.082, 0.387, 0.109], 0.008, axis)
    g.band(steel, at(c, -0.873, s * 0.771), -0.059, 0, 0.05, 0, fine ? 0.006 : 0, fine ? 17 : 6, axis)
    g.band(
      duct,
      at(c, -0.889, s * 0.771),
      -0.103,
      0.004,
      0.037,
      0,
      fine ? 0.006 : 0,
      fine ? 12 : 6,
      axis,
    )
    if (!fine) continue
    for (const t of sides) {
      const y = t * (h - 0.079)
      socketHead(g, at(c, 0.048, s * 1.129, y), axis[0], 0.017)
      socketHead(g, at(c, 0.043, s * 0.944, t * (h - 0.024)), axis[0], 0.012)
    }
    for (let k = 0; k < 5; k++) {
      const d = -0.989 + 0.011 * k
      g.band(k === 4 ? heat : seal, at(c, d, s * 0.771), -0.003, 0.004, 0.044, 0.034, 0.0016, 14, axis)
    }
  }
}

function slats(g: Shell, c: Cabinet, x: number, w: number, n: number, fine: boolean) {
  const { axis, h } = c
  const h0 = h - 0.061
  for (let k = 0; k < n; k++) {
    const q = x + w * ((k + 0.5) / n - 0.5)
    g.beam(
      k === 0 ? zinc : duct,
      at(c, -0.025, q, -h0),
      at(c, 0.044, q, h0),
      0.024,
      0.044,
      fine ? 0.003 : 0,
    )
    if (fine)
      g.beam(k === n - 2 ? bronze : dog, at(c, 0.009, q, -h0), at(c, 0.073, q, h0), 0.008, 0.024, 0.002)
  }
  for (const s of sides) {
    g.box(duct, at(c, 0.013, x, s * h0), [0.14, w, 0.023], fine ? 0.004 : 0, axis)
    g.box(hush, at(c, 0.026, x + s * w * 0.499), [0.118, 0.032, 2 * h0], fine ? 0.004 : 0, axis)
  }
}

function grille(g: Shell, c: Cabinet, fine: boolean) {
  const { axis, h, row } = c
  const driver = (x: number, r: number, screen = true) =>
    piston(g, at(c, -0.009, x), axis, r, fine, screen)
  if (row === 0) {
    // Short throw into the upper landing. Two spreading vane packs sit
    // either side of a screened tweeter.
    for (const s of sides) slats(g, c, s * 0.623, 0.807, 12, fine)
    driver(0, 0.143)
  } else if (row === 1) {
    for (const s of sides) driver(0.778 * s, 0.189)
    for (const s of sides) slats(g, c, s * 0.27, 0.433, 6, fine)
  } else if (row === 2) {
    // Ice hood with one half closed. The exposed side shows its transfer
    // heater and a woven mesh protecting the long mid-range slot.
    slats(g, c, -0.489, 1.015, 10, fine)
    g.box(duct, at(c, 0.069, 0.536), [0.076, 0.994, 0.382], 0.025, axis)
    g.loft(
      strake,
      [
        [0.068, 0.487, 0.185, 0.032],
        [0.122, 0.468, 0.165, 0.041],
        [0.142, 0.437, 0.16, 0.033],
      ],
      at(c, 0, 0.536),
      axis,
    )
    for (const s of sides) {
      g.box(hush, at(c, 0.137, 0.536, s * 0.078), [0.028, 0.82, 0.038], 0.008, axis)
      g.box(zinc, at(c, 0.154, 0.557, s * 0.078), [0.011, 0.751, 0.014], 0.003, axis)
    }
    for (const x of [0.197, 0.846]) {
      const a = at(c, 0.057, x, 0.185)
      g.band(mill, a, -0.069, 0.069, 0.041, 0, 0.006, fine ? 19 : 8, lateral)
      g.band(seal, a, -0.031, 0.021, 0.046, 0.032, 0.004, fine ? 19 : 8, lateral)
    }
    if (fine) {
      for (let j = 0; j < 7; j++) {
        const y = -0.161 + 0.053 * j
        g.pipe(dog, at(c, 0.079, -0.991, y), at(c, 0.079, 0.016, y), 0.007, 7)
      }
      for (const s of sides) socketHead(g, at(c, 0.142, 0.536 + s * 0.4), axis[0], 0.014)
      scuff(g, at(c, 0.142, 0.257, 0.123), at(c, 0.142, 0.429, 0.132), axis[0], 0.009, 210)
    }
  } else {
    driver(0.204, 0.245, false)
    driver(-0.463, 0.245, false)
    slats(g, c, 0.792, 0.424, 5, fine)
    slats(g, c, -0.899, 0.209, 3, fine)
    // One cage over both long-throw cones. A flat lip has no snow pocket.
    for (const s of sides) {
      g.box(line, at(c, 0.019, -0.128 + s * 0.664), [0.146, 0.034, 2 * h - 0.129], 0.006, axis)
      g.box(dog, at(c, 0.011, -0.128, s * 0.211), [0.113, 1.293, 0.022], 0.006, axis)
    }
    for (let j = 0; j < 7; j++) {
      const y = -0.184 + 0.06133 * j
      g.pipe(hush, at(c, 0.082, -0.8, y), at(c, 0.082, 0.542, y), 0.012, fine ? 11 : 6)
    }
    for (let j = 0; j < 4; j++) {
      const x = -0.681 + 0.367 * j
      g.pipe(
        j === 3 ? bronze : dog,
        at(c, 0.075, x, -0.216),
        at(c, 0.075, x, 0.216),
        0.014,
        fine ? 11 : 6,
      )
    }
  }
  if (!fine) return
  scuff(g, at(c, 0.043, -0.37, h - 0.023), at(c, 0.043, -0.151, h - 0.027), axis[0], 0.012, 298 + row)
}

// A buried section of truss forms a downturned canopy over the line.
// The arched left end is folded just short of the outer service pin.
function cradle(g: Shell, fine: boolean) {
  g.loft(
    duct,
    [
      [-2.651, 0.092, 0.303, 0.041, -0.054, 0.039],
      [-2.583, 0.154, 0.38, 0.062, -0.023, 0.026],
      [-2.209, 0.187, 0.543, 0.072],
      [0.537, 0.22, 0.493, 0.071],
      [0.886, 0.142, 0.431, 0.047, 0.061, -0.075],
      [2.491, 0.142, 0.447, 0.049, 0.061, -0.112],
      [2.626, 0.109, 0.411, 0.06, 0.072, -0.121],
    ],
    [0, 6.846, -0.041],
  )
  for (const s of sides) {
    const p = soundMount(s)
    g.box(line, add(p, [0, -0.039, 0]), [0.612, 0.078, 1.143], 0.018)
    for (const t of sides) {
      const q = add(p, [0, -0.158, t * 0.282])
      g.band(hush, q, -0.174, 0.101, 0.153, 0, fine ? 0.014 : 0, fine ? 28 : 8, vertical)
      g.band(steel, q, -0.081, 0.064, 0.176, 0.141, fine ? 0.009 : 0, fine ? 28 : 8, vertical)
      if (!fine) continue
      for (const n of sides) {
        nut(g, add(p, [n * 0.197, -0.078, 0.426 * t]), down, 0.026, true)
        g.band(heat, q, 0.029 * n, 0.029 * n + 0.017, 0.183, 0.162, 0.004, 21, vertical)
      }
    }
  }
  g.loft(
    strake,
    [
      [-0.136, 1.288, 0.076, 0.031],
      [0.31, 1.483, 0.089, 0.036, -0.013, 0.02],
      [0.811, 1.575, 0.079, 0.022, -0.017, -0.028],
      [1.286, 1.594, 0.077, 0.032, -0.038, -0.086],
      [1.426, 1.515, 0.091, 0.037, -0.064, -0.119],
      [1.467, 1.391, 0.064, 0.024, -0.078, -0.131],
    ],
    [skew, 6.856, 0],
    front,
  )
  g.box(line, [-1.102, 6.69, 1.448], [2.901, 0.131, 0.057], 0.017)
  for (const s of sides) {
    g.beam(
      zinc,
      [skew + 1.286 * s, 6.711, 0.131],
      [skew + 1.286 * s, 6.701, 1.204],
      0.118,
      0.146,
      0.015,
    )
    if (!fine) continue
    for (let j = 0; j < 6; j++)
      socketHead(g, [-1.094 + s * (0.364 + j * 0.197), 6.684, 1.4765], Z, 0.017)
  }
  g.box(hush, [-1.102, 6.692, 1.471], [0.446, 0.118, 0.037], 0.013)
  if (fine) {
    stamp(g, 'B1', [-1.102, 6.689, 1.4895], 0.079, lettering)
    scuff(g, [-2.419, 6.648, 1.4765], [-2.214, 6.659, 1.4765], Z, 0.009, 17)
    weep(g, [-0.138, 6.675, 1.4765], [0, -0.032, 0], Z, 0.019, 7)
  }
}

function frame(g: Shell, boxes: Cabinet[], fine: boolean) {
  for (const s of sides) {
    const x = skew + s * 1.286
    let prev: V = [x, 6.758, 0.652]
    // Linked outriggers carry each cabinet separately so that the pin
    // on the upper speaker never sees the load from the entire stack.
    for (const c of boxes) {
      const p = pivot(c, s)
      g.beam(c.row === 1 ? amber : line, p, prev, 0.113, 0.068, 0.009)
      prev = p
    }
    const foot: V = [x, 5.178, -0.438]
    g.beam(duct, [x, 6.792, -0.316], foot, 0.141, 0.083, 0.008)
    g.beam(strake, foot, pivot(boxes[3], s), 0.092, 0.106, 0.007)
    g.beam(dog, pivot(boxes[1], s), [x, 6.136, -0.349], 0.063, 0.065, 0.007)
    const top: V = [x, 6.678, -0.293]
    g.pipe(steel, pivot(boxes[1], s), top, 0.029, fine ? 16 : 7)
    g.pipe(steel, pivot(boxes[2], s), foot, 0.036, fine ? 16 : 7)
    g.box(dog, foot, [0.123, 0.183, 0.159], 0.011)
    nut(g, add(foot, [s * 0.0615, 0, 0]), s === 1 ? lateral : left, 0.042, fine)
    if (!fine) continue
    for (const j of [0, 1, 2]) {
      const y = 6.612 - 0.589 * j,
        z = -0.329 - 0.043 * j
      g.box(zinc, [x, y, z], [0.098, 0.098, 0.178], 0.006)
      nut(g, [x + s * 0.049, y, z], s === 1 ? lateral : left, 0.027, true)
    }
  }
  // Laminated inspection door on the underside of the last cabinet.
  const c = boxes[3],
    h = c.h
  const u = (d: number, x: number) => at(c, d, x, -h - d * 0.137)
  const q = u(-0.57, 0.063)
  const skin = focus(0, 0.734 + Math.PI * 0.5 + 0.136)
  g.box(duct, q, [0.047, 1.823, 0.422], 0.011, skin)
  g.box(strake, add(q, mul(skin[0], 0.024)), [0.023, 1.719, 0.341], 0.007, skin)
  const a = (x: number, y: number) => coordinate(q, skin, 0.0355, x, y)
  g.box(hush, a(0.538, 0), [0.014, 0.372, 0.203], 0.004, skin)
  g.box(frost, a(-0.636, 0), [0.02, 0.193, 0.142], 0.005, skin)
  if (!fine) return
  for (const s of sides) {
    for (const x of [-0.768, -0.42, 0.021, 0.422, 0.768]) {
      const q = a(x, s * 0.128)
      socketHead(g, q, skin[0], 0.015)
    }
    for (let j = 0; j < 7; j++) {
      const x = 0.384 + 0.05 * j
      g.box(zinc, a(x, 0.048 * s), [0.019, 0.014, 0.067], 0.003, skin)
    }
  }
  stamp(
    g,
    'B13',
    add(a(-0.636, 0), mul(skin[0], 0.01)),
    0.063,
    black,
    mul(skin[1], -1),
    mul(skin[2], -1),
  )
  scuff(g, a(-0.164, 0.072), a(-0.017, 0.087), skin[0], 0.011, 712)
}

function leads(g: Shell, boxes: Cabinet[], fine: boolean) {
  const spine: V = [skew, 5.914, -0.697]
  g.loft(
    line,
    [
      [-0.796, 0.141, 0.117, 0.029],
      [-0.725, 0.187, 0.153, 0.034],
      [0.667, 0.204, 0.147, 0.043],
      [0.744, 0.237, 0.189, 0.038],
      [0.843, 0.23, 0.171, 0.033],
    ],
    spine,
    vertical,
  )
  const crossbar: V = [skew, 5.207, -0.624]
  g.box(duct, crossbar, [2.714, 0.12, 0.129], 0.008)
  for (const s of sides) {
    const x = skew + s * 1.286
    g.beam(strake, [x, 5.174, -0.445], [x, 5.212, -0.627], 0.108, 0.119, 0.007)
    g.beam(line, [skew + s * 0.16, 6.671, -0.675], [x, 6.32, -0.377], 0.119, 0.078, 0.012)
    g.beam(
      zinc,
      [skew + s * 0.126, 6.593, -0.683],
      [skew + s * 0.126, 6.828, -0.349],
      0.113,
      0.094,
      0.013,
    )
    for (const c of boxes) {
      const a = at(c, -0.943, s * 0.771)
      const y = 6.348 - 0.326 * c.row
      const b: V = [skew + s * 0.193, y, -0.718]
      const wire = bezier(
        a,
        add(a, mul(c.axis[0], -1.163)),
        add(b, [s * 0.239, -0.284, 0.005]),
        b,
        fine ? 22 : 7,
      )
      strand(g, c.row === 2 ? lead : loom, wire, 0.026, fine ? 10 : 6)
      g.band(mill, b, -0.06, 0.071, 0.049, 0, fine ? 0.005 : 0, fine ? 17 : 7, s > 0 ? lateral : left)
      g.band(hush, b, 0.023, 0.11, 0.042, 0, fine ? 0.006 : 0, fine ? 16 : 7, s > 0 ? lateral : left)
    }
  }
  g.box(hush, add(spine, [0, 0.041, -0.151]), [0.319, 1.314, 0.043], 0.01)
  g.box(duct, add(spine, [0, 0.041, -0.183]), [0.286, 1.209, 0.032], 0.007)
  for (const y of [5.534, 6.125]) g.box(frost, [skew, y, -0.897], [0.163, 0.09, 0.021], 0.005)
  if (!fine) return
  for (const s of sides)
    for (let j = 0; j < 4; j++)
      socketHead(g, [skew + 0.111 * s, 5.438 + j * 0.343, -0.896], aft[0], 0.014)
  for (let j = 0; j < 6; j++)
    g.box(black, [skew, 6.268 + j * 0.042, -0.899], [0.167, 0.022, 0.017], 0.004)
  for (const y of [5.534, 6.125])
    stamp(g, y > 6 ? 'FC' : 'AC', [skew, y, -0.9075], 0.043, black, aft[1])
  weep(g, [skew + 0.099, 6.111, -0.896], [0.004, -0.094, 0], aft[0], 0.031, 712)
}

// The brine heat reservoir is a separate line item. Its narrow end goes
// into the inverter below the ceramic cover. Its dry quick-disconnect and
// taped return hose are both visible from the street.
function heater(g: Shell, fine: boolean) {
  const q: V = [1.714, 6.119, -0.106],
    n = fine ? 32 : 10
  for (const x of [1.117, 2.166]) {
    g.box(dog, [x, 6.702, -0.176], [0.182, 0.341, 0.659], 0.021)
    for (const t of sides) {
      const p: V = [x, 6.59, -0.112 + t * 0.51]
      g.beam(line, p, [x, 6.75, -0.176 + t * 0.248], 0.179, 0.099, 0.014)
      if (fine) nut(g, p, t > 0 ? front : aft, 0.042, true)
    }
  }
  g.loft(
    line,
    [
      [-0.934, 0.271, 0.282, 0.073, 0.125, 0.013],
      [-0.771, 0.453, 0.468, 0.122, 0.019, 0],
      [-0.579, 0.481, 0.544, 0.109, 0.018, 0.026],
      [0.513, 0.465, 0.55, 0.104, 0.018, 0.015],
      [0.673, 0.418, 0.498, 0.078, 0.039, -0.029],
      [0.746, 0.399, 0.484, 0.081, 0.064, -0.041],
    ],
    q,
  )
  const frontPlate: V = [1.712, 6.137, 0.465]
  g.loft(
    frost,
    [
      [-0.129, 0.613, 0.419, 0.064],
      [-0.042, 0.626, 0.44, 0.069],
      [0.011, 0.606, 0.427, 0.067],
      [0.081, 0.544, 0.396, 0.056, 0.044, 0.017],
      [0.136, 0.348, 0.369, 0.044, 0.211, 0.034],
    ],
    frontPlate,
    front,
  )
  g.box(hush, [1.971, 6.174, 0.593], [0.498, 0.536, 0.057], 0.022)
  g.box(line, [1.971, 6.174, 0.623], [0.464, 0.498, 0.036], 0.018)
  for (let j = 0; j < 5; j++) {
    const y = 6.021 + 0.067 * j
    g.box(black, [1.979, y, 0.641], [0.391, 0.039, 0.017], 0.006)
    if (fine) g.beam(mill, [1.781, y + 0.012, 0.649], [2.166, y + 0.012, 0.649], 0.011, 0.019, 0.003)
  }
  g.box(amber, [1.797, 6.376, 0.643], [0.063, 0.071, 0.029], 0.004)
  g.box(cold, [1.924, 6.375, 0.642], [0.149, 0.027, 0.029], 0.004)
  // A wear strip is clamped over the thick ceramic corner.
  const rail: V[] = [
    [2.372, 6.511, 0.261],
    [2.372, 6.617, 0.261],
    [2.372, 6.617, 0.678],
    [2.372, 5.803, 0.678],
    [2.372, 5.803, 0.217],
  ]
  formedTube(g, steel, rail, 0.027, 0.071, fine ? 15 : 7)
  g.box(duct, [1.717, 6.151, -0.633], [1.027, 0.714, 0.142], 0.043)
  for (let j = 0; j < 9; j++) {
    const x = 1.287 + 0.106 * j
    g.loft(
      j === 7 ? heat : dog,
      [
        [-0.212, 0.022, 0.251, 0.013],
        [-0.173, 0.024, 0.316, 0.009],
        [-0.031, 0.037, 0.329, 0.013],
      ],
      [x, 6.143, -0.641],
      front,
    )
  }
  g.band(duct, q, 0.732, 0.814, 0.29, 0, fine ? 0.017 : 0, n, lateral)
  g.band(hush, q, 0.804, 0.843, 0.251, 0, fine ? 0.008 : 0, n, lateral)
  g.band(mill, q, 0.836, 0.868, 0.233, 0, fine ? 0.006 : 0, n, lateral)
  kingpin(g, add(q, [0.876, 0, 0]), lateral, 0.179, fine)
  if (fine) {
    boltRing(g, q, lateral, 0.814, 0.272, 10, 0.012, 0.07)
    for (const s of sides) {
      for (const t of sides) socketHead(g, [1.971 + s * 0.191, 6.174 + t * 0.208, 0.641], Z, 0.013)
      g.box(zinc, [1.526, 6.154 + s * 0.269, 0.601], [0.209, 0.063, 0.079], 0.008)
      for (const t of sides) socketHead(g, [1.526 + t * 0.066, 6.154 + s * 0.269, 0.6405], Z, 0.013)
    }
    scuff(g, [1.782, 5.955, 0.641], [1.934, 5.962, 0.641], Z, 0.013, 429)
    weep(g, [2.163, 6.365, 0.641], [0.004, -0.139, 0], Z, 0.028, 143)
    stamp(g, 'F2', [2.113, 6.369, 0.641], 0.039, lettering)
  }
  const p: V = [1.192, 5.383, -0.162]
  g.band(line, p, -0.111, 1.151, 0.234, 0, 0.031, n, lateral)
  g.band(hush, p, -0.071, 0.738, 0.266, 0.219, 0.016, n, lateral)
  for (const u of [0.066, 0.629]) {
    g.band(steel, p, u - 0.041, u + 0.043, 0.281, 0.253, 0.011, n, lateral)
    g.box(duct, add(p, [u, 0.244, 0]), [0.132, 0.291, 0.191], 0.019)
    g.box(zinc, add(p, [u, 0.283, 0]), [0.14, 0.074, 0.482], 0.009)
    g.beam(dog, add(p, [u, 0.192, 0.19]), add(p, [u, 0.326, 0.371]), 0.044, 0.083, 0.007)
    g.beam(dog, add(p, [u, 0.192, -0.19]), add(p, [u, 0.326, -0.371]), 0.044, 0.083, 0.007)
    if (fine) for (const s of sides) nut(g, add(p, [u, s * 0.176, 0.212]), front, 0.018, true)
  }
  for (const side of sides) {
    const x = side === 1 ? 1.111 : -0.091
    const q = add(p, [x, 0, 0])
    const axis = side === 1 ? lateral : left
    g.band(zinc, q, -0.027, 0.068, 0.273, 0, 0.012, n, axis)
    g.band(heat, q, 0.054, 0.131, 0.164, 0, 0.014, n, axis)
    if (fine) boltRing(g, q, axis, 0.068, 0.203, 8, 0.023, 0.173, dog)
  }
  // Flushed copper through a soldered control body, with extra hose
  // length below it to isolate the inverter from the curved frame.
  const a: V = [1.308, 5.38, 0.049]
  formedTube(
    g,
    bronze,
    [a, [1.308, 5.38, 0.616], [1.308, 5.968, 0.616], [1.308, 5.968, 0.489]],
    0.036,
    0.079,
    fine ? 17 : 8,
  )
  g.band(dog, [1.308, 5.633, 0.616], -0.113, 0.099, 0.081, 0, 0.016, n, vertical)
  g.band(zinc, [1.308, 5.661, 0.616], -0.031, 0.044, 0.092, 0.073, 0.006, n, vertical)
  kingpin(g, [1.308, 5.636, 0.681], front, 0.084, fine, amber)
  const taps: V[] = [
    [1.191, 5.297, -0.224],
    [1.065, 5.459, -0.124],
  ]
  for (const [j, tap] of taps.entries()) {
    const q: V = [-0.922, 5.186 + j * 0.224, -0.723]
    const path = bezier(
      tap,
      [0.389, 4.519 + 0.323 * j, -0.994],
      [0.013, 5.187 + j * 0.192, -1.503],
      q,
      fine ? 33 : 10,
    )
    strand(g, j === 1 ? lead : loom, path, j === 1 ? 0.036 : 0.053, fine ? 16 : 7)
    const p = path[Math.floor(path.length * 0.39)],
      before = path[Math.floor(path.length * 0.39) - 1]
    if (fine) g.pipe(bronze, before, p, j === 1 ? 0.042 : 0.059, 17)
  }
  if (!fine) return
  // Folded end at the joint, separate from the single-band marks above.
  for (const u of [0.409, 0.477, 0.513]) {
    const ring = add(p, [u, 0, 0])
    g.band(lead, ring, -0.012, 0.012, 0.273, 0.263, 0.003, 30, lateral)
  }
  milled(g, hush, [1.471, 6.247, 0.568], 0.333, 0.197, 0.093, 0.029, 0.005)
  milled(g, amber, [1.471, 6.247, 0.613], 0.314, 0.178, 0.022, 0.021, 0.004)
  stamp(g, 'F01', [1.471, 6.253, 0.624], 0.069, lettering)
  for (const s of sides) socketHead(g, [1.471 + s * 0.119, 6.246, 0.624], Z, 0.011)
  weep(g, [1.587, 6.231, 0.624], [0.008, -0.05, 0], Z, 0.018, 15)
  const d: V = [1.542, 6.048, 0.611]
  g.band(line, d, -0.081, 0.031, 0.102, 0, 0.009, 25, front)
  g.band(steel, d, 0.013, 0.048, 0.093, 0.079, 0.003, 25, front)
  g.band(black, d, 0.022, 0.039, 0.083, 0, 0.002, 25, front)
  for (let j = 0; j < 6; j++) {
    const a = (j * Math.PI) / 5
    g.beam(
      j === 1 ? amber : lettering,
      add(d, [0.065 * Math.cos(a), 0.065 * Math.sin(a), 0.039]),
      add(d, [0.055 * Math.cos(a), 0.055 * Math.sin(a), 0.039]),
      0.006,
      0.005,
      0.001,
    )
  }
  g.beam(frost, add(d, [0.018, -0.012, 0.039]), add(d, [-0.041, 0.031, 0.039]), 0.007, 0.009, 0.001)
}

export function lineArray(g: Shell, fine: boolean) {
  const boxes = curve()
  for (const c of boxes) {
    enclosure(g, c, fine)
    grille(g, c, fine)
  }
  cradle(g, fine)
  frame(g, boxes, fine)
  leads(g, boxes, fine)
  heater(g, fine)
}
