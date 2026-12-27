// Desert walk under a reclaimed aggregate conveyor. Hollow side girders
// carry a run of folded dust pans. They drain down the original slope
// to a grit separator, leaving a loose-leaf canopy over the passage.
import { add, mul, unit, cross, type V, type Axes, X, Y, Z } from '../../../vessel/geometry'
import { metal, formedTube, gland } from '../../../port/metalwork'
import { type Bed, blade, earth, up, out, sides, shade, between } from './botany.ts'
import { emitter, rosette, rail, mistPorts } from './misters.ts'
import { boltGrid, pipe, iron, brass, left, facingBack, zinc, gasket, cloth, lip } from './marsh.ts'
import { cast, basalt } from '../mineral.ts'
import { bezier, strand, socketHead, tau, skin } from '../form.ts'
import { scuff, weep } from '../wear.ts'

const dust = metal.grit(0x756657)
const sand = metal.grit(0x8e8069)
const charcoal = metal.carbon(0x393634)
const slag = metal.grit(0x5e5449)
const raw = metal.enamel(0x774833)
const shutter = metal.enamel(0x57473e)
const tyre = metal.elastic(0x34302e)
const sash = metal.cord(0x504138)
const brick = metal.ceramic(0x845138)
const spool = metal.turned(0x785f44)
const flint = metal.satin(0x48433e)
const burnished = metal.satin(0x736456)
const dim = metal.optic(0xba8450)
const glass = metal.glass(0x383832)
const dx: V = unit([1, -0.309, 0])
const dy = cross(Z, dx)
const axes: Axes = [dx, dy, Z]
const start: V = [-0.014, 3.318, 0.014]
function reach(x: number, y: number, z: number): V {
  return add(add(add(start, mul(dx, x)), mul(dy, y)), mul(Z, z))
}

function girder(b: Bed) {
  const { g, fine } = b
  for (const s of sides) {
    const z = s * 1.032
    const heel = reach(-2.318, 0, z)
    const toe = reach(2.422, 0, z)
    for (const t of sides) {
      const h = t * 0.153
      const beam = reach(0.023, h, z)
      g.box(flint, beam, [4.859, 0.117, 0.179], 0.011, axes)
      g.box(
        s === -1 ? pipe : raw,
        reach(0, h + 0.059 * t, z),
        [4.883, 0.028, 0.203],
        fine ? 0.006 : 0,
        axes,
      )
    }
    for (let j = 0; j < 12; j++) {
      const x = -2.21 + 0.386 * j
      const t = j % 2 === 1 ? -1 : 1
      g.beam(
        iron,
        reach(x - 0.186, 0.139 * t, z + t * 0.026),
        reach(x + 0.186, -0.139 * t, z + t * 0.026),
        0.077,
        0.11,
        fine ? 0.011 : 0,
      )
      const p = reach(x - 0.17, 0.124 * t, z + s * 0.089)
      g.box(j === 4 || j === 10 ? shutter : charcoal, p, [0.152, 0.143, 0.049], fine ? 0.009 : 0, axes)
      if (!fine) continue
      socketHead(g, add(p, [0, 0, 0.0245 * s]), [0, 0, s], 0.021)
      if (j % 4 !== 0) continue
      const mark = reach(x, 0.16, z + 0.0895 * s)
      scuff(g, mark, add(mark, mul(dx, 0.143)), [0, 0, s], 0.009, 711 + j)
    }
    for (const [j, p] of [heel, toe].entries()) {
      g.box(flint, p, [0.299, 0.422, 0.293], 0.029, axes)
      g.band(tyre, p, -0.194, 0.201, 0.121, 0, 0.013, fine ? 19 : 8, out)
      g.band(brass, p, s * 0.183 - 0.044, s * 0.183 + 0.044, 0.084, 0, 0.009, 8, out)
      if (!fine) continue
      socketHead(g, add(p, [0, 0, s * 0.227]), [0, 0, s], 0.032)
      const q = add(p, mul(dx, j === 1 ? -0.346 : 0.339))
      g.box(shutter, q, [0.117, 0.499, 0.251], 0.009, axes)
      for (const t of sides)
        socketHead(g, add(add(q, mul(dy, t * 0.173)), [0, 0, 0.1255 * s]), [0, 0, s], 0.019)
    }
  }
  // A gap under each pan releases water from the trailing edge. The
  // stepped lips stiffen a thin metal sheet against a transverse gust.
  // Leave alternating half bays open where the dry cultivars need sun.
  const pans = [
    [0.517, 1.176, 0.041],
    [0.473, 0.68, -0.538],
    [0.331, 0.56, 0.536],
    [0.471, 1.039, -0.192],
    [0.634, 0.851, 0.324],
    [0.46, 0.528, -0.538],
    [0.604, 0.786, 0.466],
    [0.489, 1.223, 0.046],
  ]
  let x = -2.043
  for (const [i, [length, depth, shift]] of pans.entries()) {
    const y = 0.164 + 0.047 * Math.sin(i * 1.71)
    const jitter = 0.066 * Math.cos(i * 2.657) + shift
    g.box(i % 3 === 0 ? shutter : flint, reach(x, y, 0), [0.131, 0.176, 2.24], fine ? 0.012 : 0, axes)
    const skinOrigin = reach(x + length * 0.5, y, -0.019 + jitter)
    const w = length * 0.5 - 0.012
    g.loft(
      i === 2 || i === 6 ? raw : i % 2 === 1 ? burnished : iron,
      [
        [-w, 0.032, depth, 0.014, -0.041],
        [-w + 0.084, 0.026, depth + 0.043, 0.008, 0.044],
        [w - 0.063, 0.021, depth - 0.039, 0.006, 0.036],
        [w, 0.019, depth + 0.016, 0.004, -0.021],
      ],
      skinOrigin,
      axes,
    )
    if (fine)
      for (const t of sides) {
        const p = reach(x + 0.061, y + 0.067, jitter + (depth - 0.196) * t)
        g.box(iron, p, [0.217, 0.04, 0.131], 0.006, axes)
        socketHead(g, add(p, mul(dy, 0.02)), dy, 0.018)
      }
    x += length + 0.033
  }
  // Insulated spray line on the leeward stringer. Formed clamps share
  // a datum with their own tap cover and the centre of the pipe.
  for (const s of sides) {
    const hose = (x: number) => reach(x, -0.218, 0.696 * s)
    g.pipe(s === 1 ? cloth : flint, hose(-2.28), hose(2.369), 0.049, fine ? 11 : 6)
    for (let i = 0; i < 4; i++) {
      const x = -1.803 + i * 1.213
      const p = hose(x)
      g.beam(flint, p, reach(x, -0.178, 0.993 * s), 0.084, 0.106, fine ? 0.009 : 0)
      g.band(burnished, p, -0.071, 0.078, 0.068, 0.043, 0.008, fine ? 13 : 7, axes)
      if (i === 0 || i === 3) emitter(b, add(p, [0, -0.061, 0]))
      if (fine) gland(g, hose(x + 0.152), dx, 0.048, 11)
    }
  }
}

function headstock(b: Bed) {
  const { g, fine } = b
  const p: V = [-2.138, 0, -0.058]
  g.loft(
    charcoal,
    [
      [0, 0.646, 1.304, 0.133],
      [0.137, 0.689, 1.404, 0.129],
      [0.291, 0.662, 1.379, 0.109],
    ],
    p,
    up,
  )
  g.loft(
    slag,
    [
      [0.19, 0.661, 1.379, 0.104],
      [0.541, 0.729, 1.484, 0.123],
      [0.841, 0.618, 1.441, 0.106],
      [1.016, 0.529, 1.376, 0.107],
    ],
    p,
    up,
  )
  // Battered anchor wall. Its outer flank carries two long folded
  // tension straps keyed under the flared foundation.
  cast(g, dust, [-2.738, 1.668, -0.031], left, 2.554, 2.373, 0.467, fine, {
    batter: [0.551, 0.419],
    ties: [2, 3],
    lot: 293,
  })
  for (const s of sides) {
    const shoe: V = [-2.476, 0.524, 1.203 * s]
    const joint = reach(-2.318, 0, s * 1.032)
    const end = add(joint, [-0.039, 0.374, 0])
    g.beam(flint, shoe, end, 0.259, 0.204, 0.016)
    g.beam(shutter, add(shoe, [0.117, 0, 0]), add(joint, [0.152, -0.019, 0]), 0.157, 0.139, 0.013)
    const brace: V = [-1.654, 0.832, 0.786 * s]
    g.beam(iron, brace, add(joint, [0, -0.141, -0.052 * s]), 0.141, 0.114, 0.017)
    g.beam(
      shutter,
      add(shoe, [0.119, 0.357, -0.028 * s]),
      add(brace, [0, 0.568, 0]),
      0.166,
      0.177,
      0.017,
    )
    g.box(charcoal, add(end, [0, -0.071, 0]), [0.463, 0.319, 0.443], 0.031)
    g.box(spool, add(end, [0, 0.084, 0]), [0.486, 0.067, 0.469], 0.017)
    const pin = add(end, [0, -0.061, 0.238 * s])
    g.band(iron, pin, -0.069, 0.061, 0.096, 0, 0.009, fine ? 17 : 8, out)
    if (fine) socketHead(g, add(pin, [0, 0, 0.065 * s - 0.004]), [0, 0, s], 0.021)
  }
  const a = reach(-2.36, 0.296, 0)
  g.box(iron, a, [0.228, 0.261, 2.354], 0.023, axes)
  g.box(tyre, [-2.326, 0.392, -1.279], [0.333, 0.316, 0.296], 0.019)
  const die: V = [-2.781, 1.809, -0.149]
  g.box(lip, die, [0.159, 1.783, 0.636], 0.027)
  g.box(flint, add(die, [-0.076, 0, 0]), [0.069, 1.656, 0.56], 0.019)
  g.box(gasket, add(die, [-0.089, 0.067, 0]), [0.051, 1.241, 0.413], 0.016)
  for (let i = -6; i <= 6; i++)
    g.box(
      i === -4 ? brick : iron,
      add(die, [-0.102, 0.066 + 0.087 * i, 0]),
      [0.039, 0.046, 0.348],
      fine ? 0.006 : 0,
    )
  boltGrid(b, add(die, [-0.1105, 0, 0]), left, 0.446, 1.54, 0.021)
}

function bulkhead(b: Bed) {
  const { g, fine } = b,
    n = fine ? 23 : 9
  const p: V = [2.204, 0, -0.053]
  g.loft(
    charcoal,
    [
      [0, 0.582, 1.349, 0.164],
      [0.093, 0.635, 1.418, 0.126],
      [0.236, 0.613, 1.395, 0.111],
    ],
    p,
    up,
  )
  g.loft(
    basalt,
    [
      [0.16, 0.614, 1.374, 0.172],
      [0.342, 0.677, 1.449, 0.149],
      [0.594, 0.661, 1.438, 0.137],
    ],
    p,
    up,
  )
  const column: V = [2.28, 0.498, -0.037]
  g.turn(
    shutter,
    column,
    [
      [-0.088, 0],
      [-0.037, 0.566],
      [0.298, 0.612],
      [1.433, 0.585],
      [1.884, 0.552],
      [2.143, 0.39],
      [2.143, 0],
    ],
    n,
    up,
  )
  g.band(brick, column, 0.441, 1.382, 0.618, 0.562, 0.009, n, up)
  for (const h of [0.226, 0.683, 1.462, 1.915]) {
    g.band(flint, column, h - 0.063, h + 0.067, 0.624, 0.526, 0.013, n, up)
    if (fine) g.band(spool, column, h - 0.026, h + 0.028, 0.629, 0.571, 0.009, n, up)
  }
  for (const s of sides) {
    const face: V = [2.213, 1.287, 1.362 * s]
    cast(g, s === 1 ? slag : sand, face, s === 1 ? out : facingBack, 1.193, 1.874, 0.393, fine, {
      batter: s === 1 ? [0.377, 0.01] : [0.014, 0.241],
      ties: [2, 2],
      lot: s + 271,
    })
    const hinge = reach(2.422, 0, s * 1.032)
    g.loft(
      iron,
      [
        [-0.793, 0.327, 0.236, 0.037],
        [-0.209, 0.224, 0.191, 0.017],
        [0.078, 0.192, 0.191, 0.018],
      ],
      hinge,
      up,
    )
    g.beam(
      shutter,
      add(p, [-0.424, 0.372, 0.933 * s]),
      add(hinge, [-0.018, 0.007, 0]),
      0.153,
      0.167,
      0.021,
    )
    g.box(flint, add(hinge, [0, -0.192, -s * 0.365]), [0.283, 0.246, 0.821], 0.017)
  }
  const lid = reach(2.412, 0.043, 0)
  g.box(flint, lid, [0.546, 0.256, 2.174], 0.021, axes)
  g.box(raw, reach(2.417, 0.186, 0), [0.501, 0.104, 2.153], 0.014, axes)
  g.band(gasket, column, 2.016, 2.363, 0.287, 0, 0.026, n, up)
  g.box(iron, [2.341, 0.387, -1.362], [0.371, 0.311, 0.236], 0.016)
}

export function gantry(b: Bed) {
  girder(b)
  headstock(b)
  bulkhead(b)
  mistPorts(b, -1.178)
  sling(b)
  pockets(b)
  separator(b)
  returns(b)
  runners(b)
}

// A redundant ore bucket hung off paired slings. A suspended bed can
// swing independently of the lower trench during the dry wind season.
// The pressed skin wraps through the underside into both narrow lips.
function sling(b: Bed) {
  const { g, fine } = b,
    n = fine ? 15 : 7
  const c: V = [-1.726, 2.214, 0.029]
  const at = (x: number, y: number, z: number) => add(c, [x, y, z])
  const profile = [
    [-0.402, 0.124],
    [-0.381, 0.198],
    [-0.289, 0.201],
    [-0.291, 0.124],
    [-0.239, -0.077],
    [-0.151, -0.166],
    [0.103, -0.166],
    [0.197, -0.083],
    [0.295, 0.093],
    [0.311, 0.167],
    [0.373, 0.163],
    [0.36, 0.053],
    [0.271, -0.12],
    [0.14, -0.221],
    [-0.17, -0.221],
    [-0.286, -0.127],
  ]
  const sections = [-1.161, -1.109, -0.614, 0.403, 0.992, 1.149, 1.188]
  const rows = sections.map((z, i) =>
    profile.map(([x, y]) => at(x * (i === 0 || i === 6 ? 0.964 : 1), y, z)),
  )
  skin(
    g,
    rows.map((row) => row.slice(0, 10)),
    flint,
    false,
    true,
  )
  skin(
    g,
    rows.map((row) => row.slice(9, 11)),
    spool,
    false,
    true,
  )
  skin(
    g,
    rows.map((row) => [...row.slice(10), row[0]]),
    (i, j) => shade(raw, 0.891 + 0.193 * Math.cos(i * 3.64 + j * 0.482)),
    false,
    true,
  )
  g.loft(
    earth,
    [
      [-0.183, 0.153, 1.161, 0.028],
      [0.107, 0.301, 1.159, 0.043],
    ],
    c,
    up,
  )
  for (const s of sides) {
    const end = at(-0.013, 0.012, s * 1.169)
    g.loft(
      charcoal,
      [
        [-0.218, 0.149, 0.071, 0.019],
        [-0.078, 0.307, 0.079, 0.017],
        [0.052, 0.369, 0.071, 0.013],
        [0.189, 0.406, 0.065, 0.013],
      ],
      end,
      up,
    )
    const row = s * 1.037
    const base = at(0, -0.011, row)
    const pin = reach(-1.49, -0.22, row)
    const p = add(base, [0, 0.096, 0])
    g.box(flint, p, [0.884, 0.134, 0.106], 0.011)
    g.box(flint, pin, [0.217, 0.261, 0.258], 0.013, axes)
    g.band(tyre, pin, -0.172, 0.161, 0.11, 0, 0.009, n, out)
    g.band(brass, pin, -0.192, 0.178, 0.071, 0, 0.009, 8, out)
    for (const t of sides) {
      const foot = add(p, [0.413 * t, 0, 0])
      const q = add(pin, [0.054 * t, 0, 0])
      g.pipe(sash, foot, q, 0.023, fine ? 10 : 6)
      g.pipe(brass, between(foot, q, 0.036), between(foot, q, 0.144), 0.043, 8)
      g.band(iron, foot, -0.081, 0.089, 0.076, 0, 0.009, n, out)
      if (fine) {
        socketHead(g, add(foot, [0, 0, 0.085 * s + 0.004]), [0, 0, s], 0.019)
        const bolt = add(end, [t * 0.249, 0.104, s * 0.069])
        g.band(flint, bolt, -0.017, 0.019, 0.034, 0, 0.006, 9, out)
        socketHead(g, add(bolt, [0, 0, s * (s === 1 ? 0.019 : 0.017)]), [0, 0, s], 0.017)
      }
    }
  }
  for (const z of [-0.581, 0.489]) {
    const clamp = at(-0.387, 0.072, z)
    g.box(spool, clamp, [0.073, 0.253, 0.117], 0.006)
    g.beam(iron, clamp, at(-0.596, 0.074, z), 0.061, 0.072, 0.009)
  }
  rosette(b, at(0.069, 0.117, -0.45), -0.135, 5, 0.872)
  rosette(b, at(-0.142, 0.115, 0.418), 0.326, 11, 0.819)
  if (!fine) return
  for (let j = 0; j < 5; j++) {
    const z = -0.978 + 0.486 * j
    const a = at(0.311, -0.083, z),
      strap = at(-0.288, -0.11, z)
    formedTube(g, flint, [a, at(0.151, -0.238, z), at(-0.163, -0.238, z), strap], 0.017, 0.06, 9)
  }
}

function pockets(b: Bed) {
  const { g, fine } = b
  const bed: V = [-1.929, 0.971, 0.049]
  g.loft(
    tyre,
    [
      [-0.274, 0.463, 1.286, 0.129],
      [-0.025, 0.509, 1.301, 0.107],
      [0.128, 0.486, 1.273, 0.078],
    ],
    bed,
    up,
  )
  g.loft(
    earth,
    [
      [0.031, 0.41, 1.206, 0.106],
      [0.171, 0.393, 1.168, 0.091],
    ],
    bed,
    up,
  )
  for (const s of sides) {
    const f = add(bed, [0.031, 0.136, s * 1.201])
    g.box(shutter, f, [0.901, 0.112, 0.213], 0.017)
    if (fine) for (const t of sides) socketHead(g, add(f, [0.34 * t, 0.056, 0]), Y, 0.016)
  }
  rosette(b, add(bed, [0.119, 0.172, -0.524]), -0.346, 13, 0.64)
  rosette(b, add(bed, [0.173, 0.172, 0.649]), 0.531, 7, 0.741)
  // Old jar recessed between the buttresses. The root wrap only needs
  // to project through the front of the ceramic jacket.
  const jar: V = [1.754, 1.006, 0.235]
  g.turn(
    brick,
    jar,
    [
      [-0.34, 0],
      [-0.34, 0.144],
      [-0.247, 0.21],
      [-0.091, 0.276],
      [0.059, 0.308],
      [0.106, 0.278],
      [0.157, 0.251],
      [0.198, 0.267],
      [0.211, 0.247],
      [0.197, 0.224],
      [0.155, 0.206],
    ],
    fine ? 29 : 9,
    up,
  )
  g.band(earth, jar, 0.146, 0.18, 0.221, 0, 0.013, fine ? 19 : 9, up)
  g.band(spool, jar, -0.102, -0.021, 0.32, 0.221, 0.012, fine ? 23 : 8, up)
  g.band(iron, jar, 0.151, 0.186, 0.282, 0.223, 0.009, fine ? 23 : 8, up)
  g.box(iron, add(jar, [0.186, -0.394, 0]), [0.699, 0.173, 0.461], 0.026)
  rosette(b, add(jar, [0, 0.189, 0]), Math.PI - 0.358, 15, 0.839)
  for (let j = 0; j < 12; j++) {
    const x = 0.316 * Math.sin(j * 4.77),
      z = 0.889 * Math.cos(j * 3.923)
    const y = 0.166
    const p = add(bed, [x, y, z])
    for (let k = 0; k < 6; k++) {
      const a = k * 2.39999 + j
      blade(
        b,
        b.leaves[(j + k) % 3],
        b.leaves[0],
        p,
        a,
        0.172 + 0.081 * Math.cos(a),
        0.194 + 0.093 * Math.sin(k + 2.93 * j),
        0.111,
        0.026,
        0.311,
        fine && k === 0,
      )
    }
  }
}

// The exposed cyclone discharges into a removable silt cup. Its bolted
// cleanout flange and sight tube are in front of the leeward tank.
function separator(b: Bed) {
  const { g, fine } = b,
    n = fine ? 23 : 9
  const pump: V = [2.309, 1.235, 1.359]
  g.loft(
    charcoal,
    [
      [-0.078, 0.381, 0.493, 0.054],
      [0.036, 0.367, 0.487, 0.049],
      [0.081, 0.352, 0.454, 0.076, 0.009, 0.019],
    ],
    pump,
    out,
  )
  const neck = add(pump, [0, 0.108, 0.082])
  g.band(gasket, neck, -0.036, 0.051, 0.284, 0.162, 0.011, n, out)
  g.band(flint, neck, 0.021, 0.079, 0.251, 0.187, 0.009, n, out)
  g.band(shutter, neck, -0.017, 0.083, 0.214, 0, 0.014, n, out)
  g.turn(
    burnished,
    neck,
    [
      [0.062, 0.18],
      [0.097, 0.167],
      [0.119, 0.13],
      [0.124, 0.088],
      [0.133, 0],
    ],
    n,
    out,
  )
  g.band(spool, neck, 0.121, 0.148, 0.071, 0, 0.007, 8, out)
  g.band(tyre, neck, 0.139, 0.157, 0.043, 0, 0.006, 8, out)
  const sump = add(pump, [0, -0.318, 0.092])
  g.box(iron, sump, [0.492, 0.219, 0.163], 0.024)
  g.box(gasket, add(sump, [0, 0, 0.071]), [0.348, 0.124, 0.047], 0.009)
  g.box(glass, add(sump, [0, 0, 0.096]), [0.311, 0.084, 0.027], 0.008)
  for (let j = 0; j < 4; j++)
    g.box(j === 2 ? dim : zinc, add(sump, [-0.117 + 0.054 * j, 0, 0.112]), [0.029, 0.054, 0.01], 0.003)
  const cup = add(pump, [0, -0.598, -0.018])
  g.band(raw, cup, -0.151, 0.127, 0.162, 0, 0.012, n, up)
  g.band(iron, cup, 0.048, 0.12, 0.178, 0.089, 0.009, n, up)
  g.band(glass, cup, -0.081, 0.051, 0.17, 0.129, 0.007, n, up)
  g.band(brass, cup, -0.182, -0.124, 0.118, 0, 0.005, 8, up)
  g.band(iron, cup, 0.107, 0.267, 0.093, 0, 0.007, n, up)
  for (const s of sides) {
    const port = add(pump, [s * 0.324, -0.009, 0.059])
    g.box(burnished, port, [0.099, 0.332, 0.118], 0.014)
    if (!fine) continue
    for (const t of sides) socketHead(g, add(port, [0, 0.121 * t, 0.059]), Z, 0.017)
    weep(g, add(port, [0, 0.098, 0.059]), [0.007, -0.206, 0], Z, 0.021, 781 + s)
  }
  // A separate riser lets the tall end purge grit from both trays.
  const column: V = [2.697, 1.087, 0.726]
  g.band(flint, column, -0.664, 1.344, 0.071, 0, 0.008, n, up)
  for (let j = 0; j < 3; j++) {
    const p = add(column, [0, 0.703 * j - 0.396, 0])
    g.box(iron, add(p, [-0.031, 0, 0.144]), [0.201, 0.139, 0.337], 0.017)
    g.band(brass, p, -0.049, 0.051, 0.112, 0.064, 0.008, 8, up)
    if (fine) socketHead(g, add(p, [0.0695, 0, 0.19]), X, 0.017)
  }
  const foot: V = [2.648, 0.508, 0.833]
  formedTube(g, pipe, [[2.348, 0.388, -1.37], [2.348, 0.388, 0.833], foot, column], 0.051, 0.109, n)
  formedTube(
    g,
    cloth,
    [column, [2.697, 2.404, 0.726], [2.322, 2.404, 0.726], reach(2.332, -0.213, 0.696)],
    0.047,
    0.063,
    n,
  )
  if (!fine) return
  for (let j = 0; j < 9; j++) {
    const a = (tau * j) / 9
    const pos = add(neck, [0.223 * Math.cos(a), 0.223 * Math.sin(a), 0.079])
    socketHead(g, pos, Z, 0.015)
  }
  socketHead(g, add(neck, [0, 0, 0.157]), Z, 0.024)
  boltGrid(b, add(pump, [0.009, 0.019, 0.081]), out, 0.552, 0.778, 0.017)
  const sensor = add(pump, [0.209, 0.428, 0.093])
  g.box(iron, sensor, [0.148, 0.074, 0.049], 0.007)
  for (let j = 0; j < 4; j++)
    g.box(j === 3 ? dim : brass, add(sensor, [-0.037 + j * 0.024, 0, 0.026]), [0.013, 0.033, 0.007])
}

// Loops leave enough slack in the supply to remove the slung basket.
// Live roots climb the oxide-stained liners between the suspension eyes.
function returns(b: Bed) {
  const { g, fine } = b,
    n = fine ? 12 : 6
  const pump: V = [-rail, 0.487, -1.292]
  const head = reach(-2.214, -0.212, -0.696)
  formedTube(g, pipe, [pump, [-rail, 0.487, -0.756], [-rail, head[1], -0.756], head], 0.042, 0.098, n)
  for (const s of sides) {
    const z = 0.696 * s
    const from = reach(-1.928, -0.219, z)
    const pad: V = [-2.073, 2.402, z]
    g.box(flint, pad, [0.167, 0.156, 0.177], 0.017)
    g.band(spool, pad, 0.011, 0.144, 0.063, 0, 0.007, n, up)
    const a = add(from, [0, -0.198, -0.27 * s])
    const end = add(pad, [0, 0.091, 0])
    strand(g, tyre, bezier(from, a, add(end, [-0.248, 0.256, 0.197 * s]), end, fine ? 24 : 8), 0.027, n)
    const base: V = [-2.331, 1.129, 1.144 * s]
    g.box(flint, base, [0.263, 0.347, 0.233], 0.016)
    const drop = add(base, [0, 0.192, 0])
    g.band(raw, drop, -0.062, 0.114, 0.091, 0, 0.007, n, up)
    g.pipe(iron, drop, add(drop, [0, 0.639, 0]), 0.063, n)
    g.band(iron, drop, 0.415, 0.527, 0.088, 0.049, 0.006, n, up)
    const joint = add(drop, [0, 0.548, 0])
    g.pipe(brass, joint, add(joint, [0, 0, 0.137 * s]), 0.044, 8)
    g.band(flint, joint, 0.103 * s - 0.029, 0.103 * s + 0.027, 0.062, 0, 0.005, 8, out)
    if (!fine) continue
    const p = add(joint, [0, 0, s * 0.136])
    socketHead(g, p, [0, 0, s], 0.014)
    for (let i = 0; i < 6; i++) {
      const a = (i * tau) / 6
      g.box(
        iron,
        add(base, [0.077 * Math.cos(a), 0.082 * Math.sin(a), 0.117 * s]),
        [0.022, 0.036, 0.043],
        0.004,
      )
    }
    gland(g, add(drop, [0, 0.263, 0]), Y, 0.062, 13)
    const bar = add(base, [0.048, -0.222, 0.209 * s])
    g.box(iron, bar, [0.419, 0.167, 0.216], 0.016)
    const control = add(bar, [0, 0, 0.109 * s])
    g.box(shutter, control, [0.284, 0.094, 0.041], 0.006)
    for (const t of sides) socketHead(g, add(control, [t * 0.17, 0, -0.001 * s]), [0, 0, s], 0.014)
  }
  const p: V = [-1.966, 0.613, 1.391]
  g.box(iron, p, [0.821, 0.278, 0.134], 0.021)
  const lift = add(p, [0, 0, 0.065])
  g.box(gasket, lift, [0.567, 0.136, 0.052], 0.011)
  formedTube(
    g,
    burnished,
    [
      add(lift, [-0.213, 0, -0.014]),
      add(lift, [-0.213, 0, 0.123]),
      add(lift, [0.213, 0, 0.123]),
      add(lift, [0.213, 0, -0.014]),
    ],
    0.024,
    0.048,
    n,
  )
  boltGrid(b, add(p, [0, 0, 0.067]), out, 0.707, 0.168, 0.017)
  // Cast-in steel angles protect the two sharp concrete arrises.
  for (const s of sides) {
    const angle: V = [-2.723, 1.911, 0.697 * s]
    g.box(flint, angle, [0.118, 1.679, 0.169], 0.012)
    g.box(iron, add(angle, [-0.059, -0.311, 0]), [0.069, 0.367, 0.193], 0.007)
    if (!fine) continue
    for (const j of sides) {
      const p = add(angle, [-0.059, 0.724 * j, 0])
      socketHead(g, p, [-1, 0, 0], 0.023)
      weep(g, p, [0, -0.092, 0.004], [-1, 0, 0], 0.036, 471 + j + s)
    }
    for (let j = 0; j < 3; j++)
      g.box(brass, add(angle, [-0.092, -0.396 + 0.072 * j, 0]), [0.023, 0.044, 0.067], 0.004)
  }
}

function runners(b: Bed) {
  const { g, fine } = b
  for (let j = 0; j < 21; j += fine ? 1 : 2) {
    const z = -0.931 + 0.093 * j
    const a = 2.394 * j
    const p: V = [-1.455 + 0.049 * Math.cos(a), 2.316, z]
    const length = 0.18 + 0.283 * (0.5 + 0.5 * Math.sin(j * 4.689))
    const q = add(p, [0.122, -length * 0.367, 0.132 * Math.sin(a)])
    const end = add(q, [0.031 + 0.092 * Math.cos(j), -length, 0.037 * Math.cos(a)])
    const bez = bezier(p, add(p, [0.227, 0.25, 0]), add(q, [0.032, 0.087, 0]), end, fine ? 12 : 5)
    strand(g, b.leaves[j % 3], bez, 0.009, 6)
    const count = fine ? 6 : 3
    for (let i = 0; i < count; i++) {
      const at = bez[Math.floor(((i + 0.619) / count) * (bez.length - 1))]
      const dir = a + i * 2.396
      const reach = 0.12 + 0.047 * Math.sin(2.13 * j + i)
      blade(b, b.leaves[(i + j) % 3], b.leaves[0], at, dir, reach, -0.134, 0.056, 0.019, 0.513, false)
    }
  }
}
