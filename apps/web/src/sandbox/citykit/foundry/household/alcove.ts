import { metal, milled, press } from '../../../port/metalwork'
import {
  X,
  Y,
  Z,
  add,
  mul,
  sub,
  cross,
  unit,
  type V,
  type Axes,
  type Coating,
} from '../../../vessel/geometry'
import type { Bench } from '../../market/craft.ts'
import { letters } from '../../market/signs.ts'
import { front, vertical, lateral, shade, bezier, sides, strand, tau } from '../form.ts'
import { scuff, weep, weld } from '../wear.ts'
import {
  oil,
  iron,
  tin,
  gun,
  ink,
  bone,
  amber,
  bronze,
  hide,
  legend,
  screw,
  conduit,
  hash,
  stencil,
} from './hardware.ts'
import { stuffed, cushion, outlet } from './fabrics.ts'

const dull = metal.satin(0x555e63)
const jacket = metal.ceramic(0x78878c)
const lip = metal.satin(0x9ca3a0)
const flue = metal.carbon(0x293236)
const tab = metal.enamel(0x985c32)
const wool = metal.cord(0x727b7e)
const wedge = metal.enamel(0x3e535b)
const black = metal.elastic(0x171c20)
const screen = metal.glass(0x1a3948)
const filament = metal.optic(0xffbf7c)
const back: V = [0, 0, -1]
const reverse: Axes = [back, [-1, 0, 0], Y]
const right: Axes = [X, [0, 0, -1], Y]

type Point = [number, number]
const outer: Point[] = [
  [-1.115, 0.128],
  [0.912, 0.128],
  [1.209, 0.301],
  [1.209, 1.289],
  [0.793, 1.707],
  [-0.827, 1.707],
  [-1.227, 1.438],
  [-1.227, 0.244],
]
const inner: Point[] = [
  [-0.966, 0.459],
  [0.967, 0.459],
  [1.028, 0.548],
  [1.028, 1.142],
  [0.728, 1.468],
  [-0.745, 1.468],
  [-1.034, 1.28],
  [-1.034, 0.551],
]

/** A folded jamb is described by one run through the outer bend,
 * front reveal, heating gasket, raw liner, and rear kick. Each strip
 * shares the actual neighbouring corners even at the unequal mitres. */
function reveal(b: Bench) {
  const { g, fine } = b
  const shape = (z: number, t: number) =>
    inner.map(([x, y], i): V => [x + (outer[i][0] - x) * t, y + (outer[i][1] - y) * t, z])
  const profile: [z: number, t: number, m: Coating][] = [
    [-0.488, 0.9, flue],
    [-0.473, 0.98, dull],
    [-0.437, 1, dull],
    [0.26, 1, jacket],
    [0.299, 0.978, dull],
    [0.304, 0.958, flue],
    [0.351, 0.958, wedge],
    [0.386, 0.872, jacket],
    [0.397, 0.762, jacket],
    [0.397, 0.287, jacket],
    [0.386, 0.232, lip],
    [0.38, 0.202, black],
    [0.399, 0.193, flue],
    [0.418, 0.159, ink],
    [0.418, 0.111, iron],
    [0.406, 0.084, gun],
    [0.387, 0.081, oil],
    [0.361, 0.05, black],
    [0.322, 0, dull],
    [-0.405, 0, metal.enamel(0x515d60)],
    [-0.415, 0.04, tin],
    [-0.423, 0.037, oil],
    [-0.423, 0.068, dull],
    [-0.476, 0.068, dull],
    [-0.488, 0.116, flue],
  ]
  const loops = profile.map(([z, t]) => shape(z, t))
  for (let i = 0; i < loops.length; i++) {
    const j = (i + 1) % loops.length
    const a = loops[i],
      d = loops[j]
    for (let k = 0; k < a.length; k++) {
      const l = (k + 1) % a.length
      const out = cross(sub(a[l], a[k]), sub(d[k], a[k]))
      g.face([a[k], a[l], d[l], d[k]], profile[j][2], out)
    }
  }
  const plate = shape(-0.462, 0.122),
    face = shape(-0.413, 0.122)
  g.face(plate, dull, back)
  g.face(face, flue, Z)
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8
    g.face([plate[i], plate[j], face[j], face[i]], dull, cross(sub(plate[j], plate[i]), Z))
  }
  if (fine) {
    const at = shape(0.397, 0.485)
    for (let i = 0; i < at.length; i++) {
      const a = at[i],
        d = sub(at[(i + 1) % at.length], a)
      const m = 1 + Math.floor(Math.hypot(...d) / 0.26)
      for (let k = 0; k < m; k++) {
        const p = add(a, mul(d, (k + 0.5) / m))
        screw(b, p, Z, 0.0081)
        if (k % 3 === 1) weep(g, p, [0.001, -0.033, 0], Z, 0.007, 66 * i + k)
      }
    }
  }
  outlet(b)
}

function skids(b: Bench) {
  const { g, fine, n } = b
  for (const s of sides) {
    const x = s * 0.842
    g.loft(
      black,
      [
        [0, 0.183, 0.417, 0.025],
        [0.01, 0.19, 0.436, 0.03],
        [0.055, 0.19, 0.436, 0.03],
        [0.062, 0.183, 0.428, 0.028],
      ],
      [x, 0, -0.017],
      vertical,
    )
    g.loft(
      iron,
      [
        [0.047, 0.154, 0.422, 0.019],
        [0.056, 0.179, 0.434, 0.024],
        [0.099, 0.177, 0.435, 0.028],
        [0.154, 0.127, 0.396, 0.037],
      ],
      [x, 0, -0.021],
      vertical,
    )
    for (const t of sides) {
      const z = -0.026 + t * 0.393
      g.box(wedge, [x, 0.119, z], [0.231, 0.136, 0.131], 0.011)
      g.box(ink, [x, 0.119, z + t * 0.061], [0.196, 0.078, 0.021], 0.005)
      for (const j of sides) screw(b, [x + j * 0.076, 0.115, z + t * 0.0715], [0, 0, t], 0.008)
    }
  }
  g.box(flue, [-0.027, 0.115, -0.05], [1.498, 0.089, 0.67], 0.016)
  const c: V = [-0.132, 0.303, 0.398]
  milled(g, black, c, 1.062, 0.186, 0.039, 0.023, 0.007, fine ? 5 : 1)
  milled(g, wedge, add(c, [0, 0, 0.02]), 1.022, 0.164, 0.038, 0.022, 0.006, fine ? 5 : 1)
  const throat = add(c, [0.021, 0, 0.039])
  press(
    g,
    gun,
    throat,
    [
      [-0.016, 0.893, 0.145, 0.021],
      [0.009, 0.893, 0.145, 0.021],
      [0.016, 0.873, 0.131, 0.017, tin],
      [0.016, 0.859, 0.118, 0.014],
      [0.004, 0.844, 0.105, 0.013, black],
    ],
    fine ? 5 : 1,
  )
  g.box(ink, add(throat, [0, 0, 0.005]), [0.855, 0.114, 0.012], 0.004)
  for (let j = 0; j < 19; j++) {
    const d = 0.043 * (j - 9)
    g.box(oil, add(throat, [d, 0, 0.013]), [0.016, 0.105, 0.017], 0.003)
    g.box(iron, add(throat, [d, 0, 0.022]), [0.008, 0.099, 0.011], 0.002)
  }
  for (const s of sides) {
    for (const t of sides) screw(b, add(c, [s * 0.488, t * 0.061, 0.039]), Z, 0.0051)
    if (fine) {
      weep(g, add(c, [s * 0.49, 0.061, 0.039]), [0.002, -0.082, 0], Z, 0.009, s * 82)
      scuff(g, add(c, [s * 0.469, -0.041, 0.039]), add(c, [s * 0.433, -0.068, 0.039]), Z, 0.0023, 77)
    }
  }
  g.band(dull, [0.614, 0.293, 0.386], -0.013, 0.037, 0.081, 0, 0.007, n * 2, front)
  g.band(flue, [0.614, 0.293, 0.422], -0.011, 0.026, 0.061, 0, 0.006, n * 2, front)
  g.band(iron, [0.614, 0.293, 0.446], -0.005, 0.028, 0.047, 0, 0.004, 6, front)
  g.box(oil, [0.614, 0.293, 0.474], [0.048, 0.011, 0.003], 0.001)
}

function bag(b: Bench) {
  const { g, fine } = b
  const pad = stuffed(b, metal.cord(0x73706a), {
    center: [-0.007, 0.533, 0.012],
    size: [1.97, 0.153, 0.784],
    quality: [76, 58],
    round: 6,
    height(u, v, h) {
      return (
        h *
        (0.002 * Math.cos(29 * u + 4 * v) +
          0.004 * Math.sin(6 * u - 5 * v) -
          0.006 * Math.sin(9 * v) ** 6)
      )
    },
    dye(u, v) {
      return 0.899 + 0.111 * Math.cos(v * 78) + 0.079 * Math.cos(32 * u + v)
    },
  })
  for (const s of sides) {
    pad.welt((s * pad.n) / 8, black, 0.0035)
    pad.welt((s * pad.n) / 4, wool, 0.0031)
  }
  cushion(b, [-0.779, 0.649, -0.014], [0.334, 0.143, 0.697], metal.cord(0xa59479), 771)
  // A folded thermal cover with separate, inflated channels. Distinct
  // from the felted sheets and the tensioned cotton of the open frames.
  const x = 0.759
  const quilt = stuffed(b, metal.cord(0x465660), {
    center: [x, 0.637, 0.032],
    size: [0.42, 0.091, 0.715],
    quality: [41, 48],
    round: 4.3,
    height(u, v, h) {
      return h * (0.005 * Math.sin(32 * v + u) + 0.005 * Math.cos(15 * u - 6 * v))
    },
  })
  for (const s of sides) quilt.welt((s * quilt.n) / 4, wool, 0.0033)
  for (let j = 0; j < 7; j++) {
    const z = -0.249 + j * 0.093
    const shadeC = shade(wool, 0.84 + 0.18 * hash(j, 53))
    stuffed(b, shadeC, {
      center: [x, 0.706, z],
      size: [0.416, 0.083, 0.1],
      quality: [38, 24],
      round: 2.67,
      seed: 52 + j,
      height(u, v, h) {
        return (
          h * (0.009 * Math.cos(u * 4 + j * 0.17) - 0.006 * Math.sin(13 * u - 4 * v) ** 4) +
          0.005 * Math.cos(13 * u + j * 0.4 + 3 * v)
        )
      },
      dye(u, v) {
        return 0.96 + 0.103 * Math.sin(14 * u + 1.1 * v) - 0.21 * Math.abs(v) ** 7
      },
    })
  }
  if (fine) {
    for (const s of sides) {
      for (let j = 0; j < 8; j++) {
        const z = -0.278 + j * 0.089
        g.pipe(ink, [x + 0.189 * s, 0.653, z], [x + 0.211 * s, 0.704, z + 0.026], 0.0025, 6)
      }
    }
  }
}

export function alcove(b: Bench) {
  reveal(b)
  skids(b)
  bag(b)
  liner(b)
  latch(b)
  exchange(b)
}

function liner(b: Bench) {
  const { g, n, fine, tube } = b
  // Insulated liner with a shallow light cove and an angled head vent.
  for (let i = 0; i < 4; i++) {
    const x = -0.689 + 0.458 * i
    g.box(black, [x, 0.99, -0.397], [0.45, 0.582, 0.048], 0.02)
    milled(
      g,
      i === 1 ? dull : wedge,
      [x, 0.986, -0.374],
      0.431,
      0.545,
      0.025,
      0.032,
      0.005,
      fine ? 5 : 1,
    )
    milled(g, flue, [x, 0.988, -0.355], 0.362, 0.475, 0.028, 0.039, 0.005, fine ? 5 : 1)
    for (const t of sides)
      for (const s of sides) screw(b, [x + s * 0.192, 0.99 + t * 0.242, -0.3615], Z, 0.0061)
    if (i > 0) {
      // Narrow perforated ribs break up the insulated back.
      for (let j = 0; j < 6; j++) {
        const p = add([x, 0.988, -0.34], [-0.133 + j * 0.052, 0, 0])
        g.box(black, p, [0.017, 0.39, 0.009], 0.003)
        g.box(dull, add(p, [0.008, 0, 0.005]), [0.008, 0.394, 0.011], 0.003)
      }
    }
  }
  const head: V = [-0.694, 1.023, -0.313]
  milled(g, black, head, 0.305, 0.257, 0.083, 0.024, 0.006, fine ? 5 : 1)
  milled(g, jacket, add(head, [0, 0.004, 0.041]), 0.279, 0.233, 0.027, 0.02, 0.005, fine ? 5 : 1)
  g.box(ink, add(head, [0, 0.014, 0.054]), [0.226, 0.145, 0.017], 0.006)
  for (let j = 0; j < 6; j++)
    g.box(tin, add(head, [0, -0.038 + 0.022 * j, 0.065]), [0.208, 0.012, 0.014], 0.002)
  g.box(flue, add(head, [0, -0.085, 0.057]), [0.214, 0.022, 0.011], 0.002)
  g.box(filament, add(head, [0.076, -0.085, 0.063]), [0.014, 0.006, 0.003], 0.001)
  if (fine) letters(b, 'FLOW  07', add(head, [-0.028, -0.085, 0.0637]), 0.013, bone)
  // Four isolated luminous cells with one dark replacement.
  g.loft(
    wedge,
    [
      [-0.657, 0.071, 0.095, 0.016],
      [-0.628, 0.078, 0.106, 0.017],
      [0.541, 0.078, 0.106, 0.017],
      [0.606, 0.057, 0.085, 0.016],
    ],
    [-0.04, 1.349, -0.314],
  )
  g.box(black, [-0.062, 1.324, -0.217], [1.105, 0.078, 0.047], 0.008)
  for (let k = 0; k < 4; k++) {
    const x = -0.468 + k * 0.27
    g.box(tin, [x, 1.325, -0.19], [0.245, 0.053, 0.017], 0.004)
    g.box(k === 2 ? screen : filament, [x, 1.325, -0.182], [0.224, 0.037, 0.009], 0.003)
  }
  g.box(flue, [-0.06, 1.365, -0.161], [1.14, 0.022, 0.145], 0.006)
  for (const s of sides) g.box(wedge, [-0.063 + s * 0.554, 1.318, -0.175], [0.024, 0.091, 0.112], 0.007)
  // Mouth of an open pocket. Cards sit in the recess, below the strap.
  const p: V = [0.322, 0.893, -0.314]
  g.box(ink, p, [0.527, 0.23, 0.088], 0.008)
  for (let i = 0; i < 5; i++) {
    const x = 0.132 + i * 0.085
    const c: V = [x, 1.007 + 0.061 * hash(i, 24), -0.286 + i * 0.0103]
    g.box(i % 2 === 0 ? bone : gun, c, [0.127, 0.146, 0.008], 0.003)
    g.box(i === 3 ? amber : ink, add(c, [-0.018, 0.041, 0.004]), [0.063, 0.018, 0.002], 0.0007)
    if (fine) {
      for (let j = 0; j < 4; j++)
        g.box(
          ink,
          add(c, [0, 0.016 - 0.009 * j, 0.004]),
          [j === 1 ? 0.051 : 0.082, 0.002, 0.002],
          0.0003,
        )
    }
  }
  g.box(steelBand, add(p, [0, 0.093, 0.056]), [0.473, 0.054, 0.053], 0.006)
  g.box(hide, add(p, [0, 0, 0.08]), [0.488, 0.198, 0.028], 0.008)
  for (const x of [0.119, 0.51]) g.box(steelBand, [x, 0.894, -0.238], [0.017, 0.236, 0.048], 0.004)
  tube(
    iron,
    [
      [0.058, 0.91, -0.319],
      [0.058, 0.91, -0.198],
      [0.589, 0.91, -0.198],
      [0.589, 0.91, -0.327],
    ],
    0.008,
    0.044,
  )
  // Wrist reader in a tethered charging cradle
  const dock: V = [-0.321, 0.836, -0.294]
  g.box(flue, dock, [0.239, 0.154, 0.113], 0.015)
  g.box(iron, add(dock, [0, 0, 0.054]), [0.193, 0.129, 0.018], 0.005)
  g.box(black, add(dock, [0, 0.043, 0.066]), [0.138, 0.194, 0.041], 0.012)
  g.box(screen, add(dock, [0, 0.048, 0.088]), [0.114, 0.143, 0.008], 0.003)
  for (let j = 0; j < 5; j++)
    g.box(j === 1 ? filament : tin, add(dock, [-0.006, 0.081 - j * 0.018, 0.092]), [
      0.077 - 0.008 * j,
      0.004,
      0.002,
    ])
  g.box(wedge, add(dock, [0, -0.023, 0.09]), [0.184, 0.049, 0.038], 0.007)
  g.pipe(iron, [-0.235, 0.828, -0.198], [-0.406, 0.828, -0.198], 0.006, n)
  const cord = bezier(
    [-0.234, 0.809, -0.21],
    [-0.138, 0.631, -0.148],
    [-0.467, 0.64, -0.111],
    [-0.465, 0.844, -0.349],
    fine ? 27 : 11,
  )
  strand(g, black, cord, 0.004, 7)
}
const steelBand = metal.cord(0x3c4446)

function latch(b: Bench) {
  const { g, n, fine } = b
  // Emergency release in a recessed boot. The pivot spindle runs
  // through both brackets so the over-centre lever can rotate.
  const c: V = [1.123, 0.854, 0.401]
  g.box(black, c, [0.129, 0.417, 0.062], 0.012)
  g.box(dull, add(c, [0, 0, 0.033]), [0.107, 0.383, 0.034], 0.006)
  g.box(flue, add(c, [0, 0.014, 0.049]), [0.07, 0.279, 0.021], 0.006)
  for (const s of sides) {
    const y = 0.863 + s * 0.08
    g.band(iron, [1.123, y, 0.461], -0.068, 0.068, 0.019, 0, 0.002, n, lateral)
    g.box(ink, [1.123, y, 0.483], [0.057, 0.046, 0.064], 0.007)
    screw(b, [1.123, 0.854 + s * 0.17, 0.451], Z, 0.008)
    if (fine) {
      g.band(gun, [1.123, y, 0.461], 0.063, 0.074, 0.014, 0, 0.002, 6, lateral)
      g.band(gun, [1.123, y, 0.461], -0.074, -0.063, 0.014, 0, 0.002, 6, lateral)
    }
  }
  g.box(tab, [1.123, 0.879, 0.516], [0.044, 0.227, 0.041], 0.009)
  g.box(ink, [1.123, 0.889, 0.535], [0.033, 0.13, 0.016], 0.004)
  for (let j = 0; j < 5; j++)
    g.box(tin, [1.123, 0.846 + 0.021 * j, 0.542], [0.027, 0.007, 0.004], 0.001)
  legend(b, 'PULL', [1.123, 0.712, 0.451], 0.017, amber, ink)
  g.box(oil, [-1.124, 1.052, 0.397], [0.127, 0.283, 0.039], 0.008)
  g.box(wedge, [-1.124, 1.052, 0.42], [0.109, 0.249, 0.018], 0.005)
  g.box(screen, [-1.124, 1.11, 0.429], [0.082, 0.084, 0.008], 0.002)
  if (fine) {
    letters(b, '22', [-1.124, 1.116, 0.434], 0.034, filament)
    letters(b, 'AUTO', [-1.124, 1.085, 0.434], 0.013, bone)
  }
  for (let j = 0; j < 2; j++) {
    const p: V = [-1.123, 0.973 + j * 0.059, 0.429]
    g.band(ink, p, -0.005, 0.013, 0.023, 0, 0.002, n, front)
    g.band(j ? gun : amber, p, 0.008, 0.024, 0.017, 0, 0.002, n, front)
  }
  // Overhead maintenance rail and removable service panel
  const canopy: V = [-0.244, 1.571, 0.422]
  g.box(black, canopy, [1.035, 0.124, 0.102], 0.014)
  g.box(wedge, add(canopy, [0, 0.023, 0.053]), [1.051, 0.089, 0.037], 0.01)
  g.box(gun, add(canopy, [0.14, -0.041, 0.058]), [0.685, 0.032, 0.037], 0.006)
  legend(b, 'BERTH 08', add(canopy, [-0.318, 0.015, 0.0715]), 0.037, ink, bone)
  g.box(black, add(canopy, [0.164, 0.023, 0.074]), [0.616, 0.044, 0.016], 0.004)
  for (let i = 0; i < 12; i++)
    g.box(
      i === 9 ? filament : dull,
      add(canopy, [-0.098 + i * 0.048, 0.022, 0.082]),
      [0.027, 0.03, 0.007],
      0.001,
    )
  for (const s of sides) {
    const x = 0.506 + s * 0.116
    g.box(ink, [x, 1.585, 0.396], [0.066, 0.166, 0.048], 0.009)
    g.box(tin, [x, 1.581, 0.428], [0.043, 0.123, 0.031], 0.007)
    for (const t of sides) screw(b, [x, 1.581 + t * 0.044, 0.4435], Z, 0.007)
    g.box(flue, [x, 1.58, 0.448], [0.067, 0.026, 0.013], 0.005)
  }
  if (fine) {
    scuff(g, [1.192, 1.182, 0.397], [1.167, 1.115, 0.397], Z, 0.0038, 824)
    scuff(g, [-1.063, 0.987, 0.397], [-1.084, 0.886, 0.397], Z, 0.0023, 839)
    weep(g, [0.396, 1.568, 0.397], [0.012, -0.066, 0], Z, 0.012, 65)
    for (const t of sides)
      scuff(g, [t * 0.657, 0.377, 0.397], [t * 0.728, 0.356, 0.397], Z, 0.004, 719 + t, gun)
  }
}

function exchange(b: Bench) {
  const { g, fine, tube, n } = b
  // Rear heat exchanger, inside the protective lugs. Its removable
  // cartridge is free to slide straight out toward the service alley.
  const cabinet: V = [-0.504, 0.766, -0.487]
  g.box(black, cabinet, [0.944, 0.862, 0.098], 0.016)
  g.box(gun, add(cabinet, [0, 0.023, -0.051]), [0.856, 0.753, 0.041], 0.011)
  g.box(wedge, add(cabinet, [0, 0.018, -0.078]), [0.826, 0.704, 0.045], 0.011)
  for (const s of sides) {
    const x = -0.504 + s * 0.368
    for (const t of sides) screw(b, [x, 0.791 + t * 0.309, -0.5875], back, 0.01)
    g.box(black, [x, 0.794, -0.588], [0.031, 0.53, 0.012], 0.004)
    g.box(iron, [x, 0.787, -0.596], [0.026, 0.238, 0.022], 0.006)
    for (const t of sides) screw(b, [x, 0.787 + t * 0.092, -0.607], back, 0.0069)
    const v: V = [0.473 + s * 0.378, 0.875, -0.467]
    g.box(dull, v, [0.042, 0.753, 0.067], 0.005)
    for (const j of sides) screw(b, add(v, [0, j * 0.315, -0.0335]), back, 0.008)
    if (fine) {
      weep(g, [x, 1.093, -0.5875], [-0.006, -0.068, 0], back, 0.012, s * 67)
      weld(g, add(v, [-0.007, -0.243, -0.0335]), add(v, [0.01, -0.243, -0.0335]), back, 0.0027, 849)
    }
  }
  for (let k = 0; k < 8; k++) {
    const x = -0.778 + 0.079 * k
    g.box(flue, [x, 0.779, -0.586], [0.059, 0.544, 0.032], 0.006)
    g.box(iron, [x, 0.789, -0.602], [0.038, 0.506, 0.021], 0.005)
    if (fine) {
      for (let j = 0; j < 6; j++)
        g.box(gun, [x, 0.605 + j * 0.062, -0.611], [0.026, 0.007, 0.006], 0.001)
    }
  }
  g.box(flue, [0.473, 0.876, -0.465], [0.686, 0.796, 0.09], 0.014)
  g.box(jacket, [0.473, 0.895, -0.513], [0.649, 0.722, 0.054], 0.016)
  // Impact shields and the two emergency service couplings
  for (const s of sides) {
    const p: V = [0.462 + s * 0.148, 0.974, -0.537]
    g.band(black, p, -0.024, 0.022, 0.097, 0, 0.005, 2 * n, reverse)
    g.band(tin, p, 0.014, 0.036, 0.072, 0, 0.005, n, reverse)
    g.band(gun, p, 0.032, 0.061, 0.054, 0, 0.006, 8, reverse)
    g.band(ink, p, 0.052, 0.068, 0.036, 0, 0.004, n, reverse)
    g.box(s > 0 ? tab : dull, add(p, [0, 0, -0.064]), [0.066, 0.022, 0.019], 0.003)
    if (fine)
      for (let j = 0; j < 6; j++) {
        const t = (tau * j) / 6
        screw(b, add(p, [0.081 * Math.cos(t), 0.081 * Math.sin(t), -0.022]), back, 0.006)
      }
  }
  g.box(ink, [0.461, 0.689, -0.543], [0.491, 0.128, 0.026], 0.007)
  stencil(b, 'CIRC  24V', [0.461, 0.708, -0.556], reverse, 0.044, bone)
  for (let k = 0; k < 5; k++)
    g.box(k < 3 ? bronze : gun, [0.38 + k * 0.042, 0.661, -0.556], [0.029, 0.017, 0.003], 0.002)
  for (const y of [1.32, 1.427]) {
    const x = y < 1.4 ? -0.693 : -0.816
    tube(
      dull,
      [
        [x, 1.175, -0.497],
        [x, 1.175, -0.566],
        [x, y, -0.566],
        [0.552, y, -0.566],
        [0.552, y, -0.389],
      ],
      0.019,
      0.055,
    )
    for (const x of [-0.504, 0.012, 0.403]) {
      g.box(ink, [x, y, -0.522], [0.084, 0.067, 0.127], 0.008)
      g.box(tin, [x, y, -0.584], [0.069, 0.057, 0.026], 0.004)
      screw(b, [x, y, -0.597], back, 0.008)
    }
  }
  const cord = bezier(
    [-0.104, 0.422, -0.52],
    [0.06, 0.192, -0.605],
    [0.429, 0.265, -0.57],
    [0.493, 0.573, -0.482],
    fine ? 35 : 12,
  )
  conduit(b, cord, 0.022, 0.023, oil)
  for (const s of sides) {
    // Rails and strike pads follow the side of the casing and carry
    // the whole module when it is stacked above a second berth.
    const x = s > 0 ? 1.207 : -1.225
    const normal: V = [s, 0, 0]
    const p = (d: number, y: number, z: number): V => [x + s * d, y, z]
    g.box(ink, p(0.004, 0.839, -0.084), [0.031, 0.859, 0.657], 0.009)
    g.box(s < 0 ? wedge : dull, p(0.019, 0.839, -0.084), [0.023, 0.804, 0.598], 0.007)
    g.box(black, p(0.033, 0.792, -0.094), [0.016, 0.514, 0.507], 0.004)
    for (let j = 0; j < 9; j++) {
      const y = 0.58 + 0.053 * j
      const rr = unit([0.891, 0.454 * s, 0])
      const frame: Axes = [Z, rr, unit(cross(Z, rr))]
      g.box(j % 3 === 0 ? dull : jacket, p(0.043, y, -0.095), [0.499, 0.037, 0.026], 0.004, frame)
    }
    g.box(ink, p(0.031, 1.134, -0.072), [0.013, 0.118, 0.392], 0.003)
    for (const t of sides) {
      const z = -0.092 + t * 0.266
      for (const y of [0.467, 1.165]) screw(b, p(0.03, y, z), normal, 0.009)
      if (fine) weep(g, p(0.0305, 1.149, z), [0, -0.213, 0.011], normal, 0.022, t * 37)
      g.box(gun, p(0.039, 0.899, z), [0.021, 0.036, 0.032], 0.003)
    }
    stencil(
      b,
      s > 0 ? 'RETURN' : 'SUPPLY',
      p(0.0375, 1.134, -0.072),
      s > 0 ? right : [[-1, 0, 0], Z, Y],
      0.04,
      bone,
    )
  }
  // A replaceable roof tile sits between clamp rails, with exposed
  // heater runs and hose collars leaving the sides of the plate.
  g.box(black, [0, 1.709, -0.086], [1.39, 0.039, 0.582], 0.007)
  g.box(iron, [0, 1.724, -0.086], [1.326, 0.022, 0.542], 0.008)
  for (const x of [-0.483, 0.247]) {
    const d = x < 0 ? 0.127 : 0.302
    g.box(flue, [x, 1.744, -0.078], [d * 2, 0.032, 0.414], 0.011)
    g.box(dull, [x, 1.758, -0.078], [d * 1.92, 0.023, 0.398], 0.005)
    for (const s of sides)
      for (const t of sides) screw(b, [x + s * (d - 0.032), 1.7695, -0.078 + t * 0.157], Y, 0.0081)
    if (x < 0) continue
    for (let j = 0; j < 8; j++)
      g.box(ink, [x - 0.209 + 0.061 * j, 1.77, -0.078], [0.024, 0.009, 0.277], 0.003)
  }
  for (const z of [-0.294, 0.139]) {
    tube(
      tin,
      [
        [-0.727, 1.663, z],
        [-0.727, 1.796, z],
        [0.705, 1.796, z],
        [0.705, 1.664, z],
      ],
      0.013,
      0.044,
    )
    for (const x of [-0.536, 0.505]) {
      g.band(black, [x, 1.796, z], -0.029, 0.029, 0.022, 0.012, 0.003, n, lateral)
      g.box(gun, [x, 1.754, z], [0.046, 0.078, 0.037], 0.005)
    }
  }
  if (fine) {
    scuff(g, [-0.489, 1.7695, 0.056], [-0.537, 1.7695, -0.04], Y, 0.0047, 523)
    weep(g, [0.319, 0.883, -0.54], [0.027, -0.117, 0], back, 0.027, 92)
  }
}
