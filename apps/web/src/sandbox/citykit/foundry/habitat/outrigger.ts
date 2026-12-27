import { Y, Z, add, sub, mul, unit, type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { front, shade, sides, skin, strand, vertical } from '../form.ts'
import { cast } from '../mineral.ts'
import {
  bone,
  copper,
  gun,
  hide,
  ink,
  iron,
  oil,
  oxide,
  screw,
  stencil,
  tin,
  union,
} from '../household/hardware.ts'
import { scuff, weep } from '../wear.ts'
import { block, flap, ironstone, pine, rub, zinc, type Bench } from './trim.ts'
import { canvas, linen, pulley, rag, stay, towel, tray } from './cloth.ts'

const umber = metal.enamel(0x674231)
const basaltic = metal.grit(0x513c33)
const earth = metal.grit(0x915c3b)

/** A radial airing rack with a long fixed spine and three movable arms.
 * The spacers on the pivot set the stack order when the arms fold away. */
function fan(b: Bench) {
  const { g, n, fine, tube } = b
  const mast: V = [-1.642, 0, -0.362]
  g.band(ink, mast, 0.209, 3.178, 0.076, 0, 0.006, n + 4, vertical)
  for (const y of [0.616, 1.871, 3.021]) {
    g.band(gun, mast, y - 0.054, y + 0.054, 0.109, 0.069, 0.009, n, vertical)
    g.box(ink, [-1.649, y, -0.637], [0.237, 0.094, 0.545], 0.008)
    screw(b, [-1.649, y, -0.3645], Z, 0.021)
  }
  for (let j = 0; j < 4; j++) {
    const y = 2.708 - 0.126 * j
    const p: V = [mast[0], y, mast[2]]
    const q: V = [1.236 - 0.434 * j, y - 0.138, 0.093 + j * 0.315]
    const d = sub(q, p),
      t = unit(d)
    g.band(j === 2 ? oxide : iron, p, -0.057, 0.057, 0.143, 0.067, 0.006, n, vertical)
    g.beam(ink, p, q, 0.079, 0.058, 0.006)
    const out = add(q, mul(t, -0.693))
    g.pipe(gun, out, add(q, mul(t, 0.015)), 0.049, n)
    union(b, out, t, 0.035)
    g.box(gun, q, [0.123, 0.113, 0.091], 0.011)
    screw(b, add(q, [0, 0, 0.0455]), Z, 0.019)
    const at = (u: number): V => add(add(p, mul(d, u)), [0, -0.061, 0])
    g.pipe(iron, at(0.091), at(0.977), 0.013, n)
    for (const u of [0.136, 0.941]) g.box(zinc, add(at(u), [0, 0.031, 0]), [0.052, 0.107, 0.056], 0.005)
    if (!j) stay(b, [-1.638, 3.089, -0.363], add(q, [-0.062, 0, 0]), 0.016)
    else if (j === 1) towel(b, at, 0.481, 0.929, 1.329, canvas, 14)
    else if (j === 2) towel(b, at, 0.209, 0.622, 1.102, linen, 11)
    else towel(b, at, 0.451, 0.872, 0.782, rag, 19)
  }
  // A sheltered winch with an actual cable bent round the upper sheave.
  const w: V = [-1.72, 1.428, 0.573]
  g.box(ink, add(w, [0, 0.053, -0.214]), [0.311, 0.41, 0.415], 0.023)
  pulley(b, w, 0.151)
  const p: V = [-1.757, 2.932, 0.409]
  g.box(ink, [-1.803, 2.941, 0.312], [0.203, 0.204, 0.191], 0.009)
  g.box(gun, [-1.676, 1.819, -0.478], [0.188, 2.49, 0.116], 0.019)
  for (const x of [-1.669, -1.968])
    g.beam(iron, [x, 2.941, 0.381], [-1.936, 2.91, 0.121], 0.041, 0.058, 0.007)
  pulley(b, p, 0.127)
  tube(
    hide,
    [
      [-1.864, 1.428, 0.573],
      [-1.871, 2.889, 0.408],
      [-1.774, 3.073, 0.409],
      [-1.621, 3.044, 0.255],
      [-1.622, 3.032, -0.37],
    ],
    0.015,
    0.083,
  )
  g.beam(iron, add(w, [0, 0, 0.061]), add(w, [0.214, -0.151, 0.086]), 0.039, 0.037, 0.004)
  g.pipe(tin, add(w, [0.204, -0.147, 0.08]), add(w, [0.204, -0.147, 0.28]), 0.018, n)
  g.pipe(oil, add(w, [0.204, -0.147, 0.121]), add(w, [0.204, -0.147, 0.288]), 0.027, n)
  if (fine) scuff(g, [-1.848, 1.638, 0.5665], [-1.749, 1.64, 0.5665], Z, 0.009, 21)
}

/** The triangular shade is tethered at three points. Strain creases
 * radiate from the free corner. Reinforced seams follow the load paths. */
function fly(b: Bench) {
  const { g, n, fine } = b
  const u = fine ? 43 : 15,
    v = fine ? 31 : 12
  const at = (i: number, j: number): V => {
    const x = i / u,
      t = j / v,
      w = 0.197 + 1.627 * x
    const y =
      2.872 + 0.305 * x - 0.317 * t - 0.187 * Math.sin(Math.PI * t * x) - 0.133 * Math.sin(x * Math.PI)
    return [
      -0.263 + 2.118 * x - 0.169 * x * t,
      y + 0.031 * Math.sin(t * 16 + x * 6) * x,
      -0.801 + t * w,
    ]
  }
  const points = Array.from({ length: v + 1 }, (_, j) =>
    Array.from({ length: u + 1 }, (_, i) => at(i, j)),
  )
  skin(
    g,
    points,
    (i, j) => shade(i / v > 0.923 || j / u > 0.932 ? hide : canvas, 0.84 + 0.125 * Math.cos(i * 0.458)),
    false,
    true,
  )
  skin(
    g,
    points.map((row) => row.map((p) => add(p, [0, -0.012, 0]))),
    hide,
  )
  for (const j of [0, v]) strand(g, ink, points[j], 0.023, n)
  for (const i of [0, u])
    strand(
      g,
      ink,
      points.map((r) => r[i]),
      0.023,
      n,
    )
  for (const j of [0, v])
    for (const i of [0, u]) {
      const p = at(i, j)
      g.box(iron, p, [0.113, 0.094, 0.127], 0.008)
      screw(b, add(p, [0, 0.047, 0]), Y, 0.014)
    }
  const end = at(u, v)
  g.beam(gun, [1.828, 0.551, 0.807], end, 0.079, 0.067, 0.007)
  stay(b, [0.834, 3.137, -0.832], end, 0.018)
  g.box(gun, [0.834, 2.787, -0.846], [0.122, 0.782, 0.114], 0.009)
  g.box(iron, [0.834, 3.127, -0.817], [0.177, 0.154, 0.164], 0.016)
  screw(b, [0.834, 3.127, -0.735], Z, 0.022)
  g.beam(ink, [1.253, 2.517, -0.856], [0.828, 3.099, -0.834], 0.067, 0.046, 0.005)
  g.beam(ink, [0.212, 2.329, -0.819], at(0, v), 0.112, 0.112, 0.017)
  if (fine) for (const j of [7, 12, 21]) strand(g, shade(canvas, 1.25), points[j], 0.006, 7)
}

export function swing(b: Bench) {
  const { g, n, fine, tube } = b
  // Three hefty ceramic elbows and a light, easily replaced deck.
  for (const x of [-1.57, -0.178, 1.451]) {
    g.loft(
      ironstone,
      [
        [-1.139, 0.21, 0.292, 0.037, 0, 0.35],
        [-0.644, 0.183, 0.278, 0.046, 0, 0.308],
        [0.961, 0.116, 0.091, 0.026, 0, 0.25],
      ],
      [x, 0, 0],
      front,
    )
    g.box(ink, [x, 0.083, -0.761], [0.424, 0.166, 0.518], 0.018)
    g.box(slate, [x, 0.274, 0.926], [0.303, 0.291, 0.212], 0.012)
    g.box(iron, [x, 0.256, 1.034], [0.224, 0.167, 0.026], 0.005)
    for (const s of sides) screw(b, [x + 0.076 * s, 0.259, 1.047], Z, 0.017)
  }
  block(b, ink, 0, 1.579, -1.185, -0.918, 0.562, 2.602, 0.119)
  for (const y of [0.719, 2.531]) {
    g.box(gun, [0.049, y, -1.044], [3.612, 0.183, 0.208], 0.022)
    for (const x of [-1.536, -0.357, 1.257]) {
      g.box(ink, [x, y, -1.09], [0.225, 0.35, 0.147], 0.008)
      screw(b, [x, y, -1.1635], [0, 0, -1], 0.027)
    }
  }
  cast(g, earth, [-1.948, 1.607, 0.336], front, 0.404, 2.934, 1.182, fine, {
    lot: 177,
    batter: [0.026, 0.031],
    ties: [1, 3],
  })
  cast(g, basaltic, [1.664, 1.792, -0.556], front, 0.679, 3.246, 0.436, fine, {
    lot: 271,
    batter: [0.109, 0.069],
    ties: [1, 4],
  })
  g.box(ink, [-0.019, 0.357, -0.01], [3.933, 0.111, 2.141], 0.024)
  for (let j = -7; j <= 7; j++) {
    const z = j * 0.136
    g.box(shade(pine, 0.632 + 0.08 * (j % 3)), [0, 0.438, z], [3.864, 0.069, 0.12], 0.006)
  }
  block(b, slate, 0.211, 1.414, -1.103, -0.846, 2.33, 2.266, 0.043)
  for (let j = 0; j < 6; j++) {
    const x = -0.714 + j * 0.366
    block(b, j === 1 ? umber : ironstone, x, 1.443, -0.879, -0.783, 0.339, 1.929, 0.025)
    for (const y of [0.655, 1.224, 1.914]) g.box(zinc, [x, y, -0.771], [0.268, 0.029, 0.039], 0.004)
  }
  for (const x of [-1.041, 0.017, 1.312]) g.box(ink, [x, 1.47, -0.806], [0.104, 2.181, 0.191], 0.011)
  // Combined sand guard and drying shelf. Preserve the free tray pocket.
  for (const x of [-1.776, -0.411, 0.762, 1.744]) {
    g.box(gun, [x, 0.873, 0.996], [0.107, 0.93, 0.094], 0.008)
    g.box(ink, [x, 0.649, 1.028], [0.104, 0.181, 0.099], 0.008)
    screw(b, [x, 0.617, 1.0775], Z, 0.019)
  }
  for (const y of [0.583, 0.948, 1.273]) {
    g.pipe(iron, [-1.921, y, 1.024], [1.826, y, 1.024], 0.036, n)
    g.pipe(gun, [1.799, y, -0.763], [1.799, y, 1.051], 0.037, n)
  }
  for (let j = 0; j < 9; j++) {
    const x = -1.462 + j * 0.237
    g.box(j % 3 ? umber : gun, [x, 0.774, 1.015], [0.184, 0.333, 0.031], 0.009)
    if (fine) screw(b, [x, 0.727, 1.0305], Z, 0.011)
  }
  tray(b, ironstone, gun)
  for (const x of [1.049, 1.509]) {
    g.beam(gun, [x, 0.644, 1], [x, 0.282, 0.761], 0.053, 0.044, 0.006)
    g.box(ink, [x, 0.603, 0.879], [0.061, 0.059, 0.246], 0.008)
    g.beam(iron, [x, 1.015, 0.882], [x, 0.941, 1.026], 0.059, 0.053, 0.007)
  }
  // The cable head and copper return rise clear of the folded fan.
  fan(b)
  fly(b)
  tube(
    copper,
    [
      [1.431, 0.393, -0.452],
      [1.431, 2.339, -0.42],
      [1.166, 2.662, -0.519],
      [1.148, 2.677, -0.998],
    ],
    0.027,
    0.059,
  )
  union(b, [1.427, 1.917, -0.421], Y, 0.027)
  flap(b, ink, [1.456, 1.727, -0.585], 0.346, 0.521, 0.13, 0.041)
  stencil(b, '31', [1.456, 1.831, -0.455], front, 0.079, bone)
  if (fine) {
    weep(g, [1.511, 1.823, -0.455], [0.008, -0.199, 0], Z, 0.015, 31)
    rub(b, [1.473, 1.63, -0.455], 0.154, 36)
  }
}
const slate = metal.carbon(0x3b3530)
