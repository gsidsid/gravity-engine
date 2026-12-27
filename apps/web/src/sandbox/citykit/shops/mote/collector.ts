import { formedTube, metal } from '../../../port/metalwork'
import { X, Y, Z, add, mul, roll, type V } from '../../../vessel/geometry'
import { socketHead, bezier, strand, shade } from '../../foundry/form.ts'
import { scuff, weep } from '../../foundry/wear.ts'
import { black, up, front, sides, type Shop } from '../joinery.ts'
import { tin, dry, copper, presswork, side, cornerBolts, numerals, rivet } from '../bench.ts'
import { word } from '../signs.ts'

const earth = metal.grit(0x83543c)
const shadeStone = metal.grit(0x695642)
const soot = metal.grit(0x362b23)
const rust = metal.satin(0x6a4735)
const zinc = metal.satin(0x6b6661)
const casing = metal.carbon(0x35322d)
const vane = metal.enamel(0x464c49)
const lacing = metal.cord(0x302922)

function chimney(s: Shop) {
  const { g, m, fine } = s
  const c: V = [0.417, 0, -0.373]
  // Porous wind catcher on a high, open neck. A dark throat shades the
  // wet cartridge. Separate shutters leave the outlet path visible.
  g.loft(
    shadeStone,
    [
      [2.583, 0.949, 1.174, 0.209],
      [2.844, 0.873, 1.111, 0.112],
      [3.251, 0.651, 0.952, 0.093],
      [3.314, 0.656, 0.941, 0.047],
    ],
    c,
    up,
  )
  presswork(s, casing, add(c, [0, 3.291, 0]), up, 1.469, 1.996, 0.176, 0.143, 0.021, rust)
  g.loft(
    soot,
    [
      [3.315, 0.356, 0.677, 0.074],
      [3.98, 0.397, 0.547, 0.083],
    ],
    c,
    up,
  )
  for (const a of sides)
    for (const b of sides) {
      g.beam(
        earth,
        add(c, [0.581 * a, 3.288, 0.814 * b]),
        add(c, [0.494 * a, 3.987, 0.749 * b]),
        0.117,
        0.129,
        0.011,
      )
    }
  for (let i = 0; i < 4; i++) {
    const y = 3.421 + 0.127 * i
    const d = 0.061 - i * 0.013
    for (const a of sides) {
      g.box(
        i === 2 ? rust : vane,
        add(c, [0, y, (0.706 + d) * a]),
        [1.101, 0.066, 0.23],
        0.013,
        roll(0.39 * a),
      )
      g.box(i === 1 ? rust : zinc, add(c, [(0.482 + d) * a, y, 0]), [0.184, 0.044, 1.427], 0.009)
    }
  }
  presswork(s, earth, add(c, [0, 3.954, 0]), up, 1.424, 1.953, 0.152, 0.113, 0.019, soot)
  presswork(s, casing, add(c, [0, 4.036, 0]), up, 0.237, 1.772, 0.048, 0.037, 0.007, zinc)
  if (!fine) return
  for (const a of sides) {
    const x = 0.417 + a * 0.407
    for (let k = 0; k < 5; k++) {
      const z = -1.097 + k * 0.351
      socketHead(g, [x, 3.379, z], Y, 0.017)
    }
    g.beam(iron, [x - 0.082 * a, 3.924, 0.541], [x - 0.024 * a, 3.249, 0.58], 0.047, 0.077, 0.009)
  }
  // A pressure gauge mounted upstream of the outlet.
  g.box(zinc, [0.417, 3.124, 0.546], [0.379, 0.237, 0.196], 0.019)
  g.band(casing, [0.417, 3.124, 0.621], -0.047, 0.073, 0.089, 0, 0.006, 21, front)
  g.band(m.glass, [0.417, 3.124, 0.688], -0.008, 0.016, 0.068, 0, 0.004, 21, front)
  g.beam(m.glow, [0.417, 3.124, 0.701], [0.39, 3.16, 0.707], 0.006, 0.007)
}
const iron = metal.satin(0x55504b)

function escarpment(s: Shop) {
  const { g, fine } = s
  // Dry-laid retaining walls taper toward the intake. The low left parapet
  // reveals the chain drive. The taller right wall encloses a water cellar.
  g.loft(
    earth,
    [
      [0.078, 0.212, 1.91, 0.137],
      [0.417, 0.204, 1.807, 0.093],
      [0.813, 0.183, 1.689, 0.069],
      [1.146, 0.121, 1.537, 0.048],
    ],
    [-2.651, 0, -0.042],
    up,
  )
  g.loft(
    shadeStone,
    [
      [0.804, 0.202, 0.829, 0.076],
      [1.677, 0.169, 0.848, 0.042],
      [2.319, 0.117, 0.776, 0.061],
      [2.881, 0.174, 0.862, 0.048],
    ],
    [-2.642, 0, -1.095],
    up,
  )
  g.loft(
    earth,
    [
      [0.069, 0.206, 1.736, 0.071],
      [0.436, 0.196, 1.719, 0.054],
      [1.881, 0.132, 1.391, 0.073],
      [2.491, 0.143, 1.728, 0.061],
      [3.011, 0.179, 1.647, 0.044],
    ],
    [2.671, 0, -0.281],
    up,
  )
  for (const a of sides) {
    const x = a * 2.667
    const p: V = [x, 0, -0.991]
    g.box(casing, add(p, [0, 1.778, -0.524]), [0.361, 2.168, 0.524], 0.031)
    g.box(vane, add(p, [0, 2.812, -0.632]), [0.394, 0.303, 0.646], 0.019)
    if (fine) {
      for (let i = 0; i < 6; i++) {
        g.box(
          i === 1 ? rust : tin,
          add(p, [a * 0.183, 1.143 + 0.194 * i, -0.519]),
          [0.076, 0.116, 0.367],
          0.009,
        )
      }
      const outside = 2.879 * a
      for (let i = 0; i < 9; i++) {
        const v = -1.323 + 0.336 * i
        g.box(
          shade(earth, 0.716 + 0.118 * Math.sin(3.56 * i)),
          [a * 2.801, 0.366, v],
          [0.163, 0.408, 0.316],
          0.013,
        )
        scuff(
          g,
          [outside + 0.0035 * a, 0.348, v - 0.083],
          [outside + 0.0035 * a, 0.375, v + 0.082],
          mul(X, a),
          0.018,
          i,
          soot,
        )
      }
    }
  }
  // Recycled vent housing braced over the open conveyor.
  g.loft(casing, [
    [-2.801, 0.101, 1.143, 0.027, 2.847, -0.838],
    [-1.796, 0.133, 1.248, 0.026, 2.771, -0.799],
    [-0.237, 0.131, 1.328, 0.044, 2.711, -0.719],
    [1.514, 0.181, 1.444, 0.047, 2.794, -0.519],
    [2.784, 0.212, 1.672, 0.058, 2.849, -0.288],
  ])
  const p: V = [-2.609, 0, 1.391]
  g.turn(
    zinc,
    p,
    [
      [0.785, 0.089],
      [1.24, 0.083],
      [2.588, 0.064],
      [2.759, 0.071],
      [2.778, 0],
    ],
    fine ? 16 : 7,
    up,
  )
  g.beam(casing, [-2.61, 2.557, 1.41], [-2.617, 2.772, -0.247], 0.121, 0.134, 0.014)
  for (let i = 0; i < 7; i++) {
    const x = -2.392 + i * 0.341
    g.beam(i === 3 ? rust : iron, [x, 2.804, -0.152], [x, 2.671, 1.502], 0.073, 0.112, 0.011)
    g.box(
      shade(vane, 0.821 + 0.127 * Math.cos(2.677 * i)),
      [x, 2.742, 0.726],
      [0.298, 0.036, 1.746],
      0.009,
      roll(0.079),
    )
  }
  if (fine) {
    for (let i = 0; i < 4; i++) {
      const y = 1.284 + 0.291 * i
      g.band(black, p, y - 0.052, y + 0.052, 0.091, 0.056, 0.009, 15, up)
      g.beam(zinc, [-2.608, y, 1.389], [-2.631, y + 0.271, -0.337], 0.032, 0.037, 0.004)
    }
    const relief: V = [2.759, 1.517, -0.324]
    presswork(s, black, relief, side, 1.601, 1.692, 0.214, 0.104, 0.019, zinc)
    for (let j = 0; j < 11; j++)
      g.box(
        j % 3 ? rust : tin,
        add(relief, [0.109, -0.634 + 0.113 * j, 0.017]),
        [0.051, 0.068, 1.522],
        0.011,
      )
    for (let j = 0; j < 8; j++) {
      const x = -2.517 + 0.232 * j
      g.beam(rust, [x, 3.156, -1.821], [x, 2.736, -0.201], 0.049, 0.137, 0.006)
    }
    formedTube(
      g,
      copper,
      [
        [2.717, 0.067, 0.852],
        [2.717, 2.317, 0.852],
        [2.717, 2.317, 1.266],
        [2.717, 2.666, 1.266],
      ],
      0.047,
      0.096,
      12,
    )
  }
}

function pass(s: Shop) {
  const { g, m, w, fine } = s
  // Heavy projecting concrete nosing with a replaceable edge. The terminal
  // sits behind the abrasive skirt, clear of falling sand.
  g.loft(
    earth,
    [
      [0.043, 1.421, 0.116, 0.041, 0.897, 2.666],
      [0.723, 1.448, 0.115, 0.037, 0.871, 2.658],
      [1.064, 1.311, 0.176, 0.043, 0.811, 2.658],
      [1.622, 1.205, 0.134, 0.043, 0.776, 2.567],
    ],
    [0, 0, 0],
    front,
  )
  g.beam(ink, [-0.326, 2.394, 1.317], [2.609, 2.636, 1.238], 0.094, 0.127, 0.011)
  const sign: V = [0.522, 2.581, 1.687]
  presswork(s, casing, sign, front, 1.811, 0.416, 0.171, 0.053, 0.011, zinc)
  word(w, 'MOTE', add(sign, [-0.083, 0, 0.0855]), 0.218, metal.grit(0xbba575), fine)
  g.box(m.accent, add(sign, [0.691, 0, 0.084]), [0.037, 0.276, 0.016], 0.004)
  g.box(m.trim, add(sign, [0.779, 0, 0.084]), [0.026, 0.293, 0.021], 0.004)
  presswork(s, ink, [0.416, 2.402, 1.467], up, 1.69, 0.173, 0.104, 0.037, 0.006)
  presswork(s, m.glow, [0.416, 2.344, 1.467], up, 1.547, 0.084, 0.026, 0.019, 0.004)
  w.lamp([0.413, 2.286, 1.441], 0xf6bd73, 0.971, -0.91)
  if (!fine) return
  cornerBolts(s, add(sign, [0, 0, 0.0855]), front, 1.722, 0.341, 0.009)
  weep(g, add(sign, [-0.862, 0.171, 0.0855]), [0.008, -0.318, 0], Z, 0.023, 7)
  for (let j = 0; j < 3; j++) {
    const p: V = [1.577 + j * 0.081, 2.551, 1.612]
    g.box(j === 1 ? rust : tin, p, [0.046, 0.191, 0.079], 0.009)
  }
  const anchor: V = [-0.359, 2.453, 1.578]
  for (let j = 0; j < 3; j++) {
    strand(
      g,
      j === 1 ? tin : lacing,
      bezier(
        anchor,
        [-1.138, 2.199 - 0.071 * j, 1.528],
        [-2.439, 2.202, 1.466],
        [-2.612, 2.604 - j * 0.056, 1.408],
        25,
      ),
      0.013,
      8,
    )
  }
  const control: V = [2.631, 1.632, 1.203]
  presswork(s, iron, control, front, 0.271, 0.613, 0.463, 0.056, 0.012, black)
  presswork(s, dry, add(control, [0, 0.081, 0.229]), front, 0.207, 0.216, 0.047, 0.036, 0.006)
  numerals(s, '09', add(control, [0, 0.084, 0.2525]), 0.084, m.glow)
  for (const a of sides) rivet(s, add(control, [0.079 * a, -0.203, 0.2315]), front, 0.017)
}
const ink = metal.carbon(0x272729)

// A removable tray catches the concentrated run of brine from the cooler.
// Dust flutes drain to the two scuppers on either side of the tower.
function brineTray(s: Shop) {
  const { g, m } = s
  for (const a of sides) {
    for (let j = 0; j < 10; j++) {
      const z = -1.139 + 0.168 * j
      const p: V = [0.417 + 0.388 * a, 4.027, z]
      g.box(soot, p, [0.463, 0.026, 0.128], 0.007)
      g.box(j === 7 ? rust : zinc, add(p, [0.037 * a, 0.019, 0]), [0.281, 0.026, 0.084], 0.006)
    }
    const q: V = [0.417 + 0.896 * a, 3.126, -0.332]
    formedTube(
      g,
      a > 0 ? tin : copper,
      [
        add(q, [-0.246 * a, 0.103, 0]),
        add(q, [0, 0.103, 0]),
        add(q, [0, -0.123, 0]),
        add(q, [0, -0.123, -1.242]),
        add(q, [0, -0.482, -1.242]),
      ],
      0.027,
      0.082,
      11,
    )
    g.band(dry, q, 0.031, 0.091, 0.036, 0.021, 0.003, 12, up)
  }
  for (let i = 0; i < 3; i++) {
    const x = 1.628 + i * 0.328
    const p: V = [x, 2.926, -0.807]
    g.box(m.frame, p, [0.251, 0.237, 1.796], 0.024)
    for (const d of sides)
      g.box(d === 1 ? iron : vane, add(p, [0, 0.121, 0.421 * d]), [0.182, 0.071, 0.749], 0.012)
    for (let j = 0; j < 6; j++) {
      const z = -1.486 + j * 0.273
      g.box(rust, [x, 3.074, z], [0.203, 0.053, 0.037], 0.007)
    }
  }
  const shield: V = [2.676, 2.529, 1.39]
  presswork(s, casing, shield, front, 0.256, 0.354, 0.166, 0.026, 0.007)
  for (let k = 0; k < 5; k++)
    g.box(
      k === 0 ? m.accent : zinc,
      add(shield, [0, -0.119 + 0.057 * k, 0.082]),
      [0.173, 0.027, 0.036],
      0.004,
    )
}

export function collector(s: Shop) {
  chimney(s)
  escarpment(s)
  pass(s)
  if (s.fine) brineTray(s)
}
