import { metal, formedTube } from '../../../port/metalwork'
import { X, Y, Z, add, mul, type Axes, type V, type Coating } from '../../../vessel/geometry'
import { shade, socketHead, strand, bezier, skin } from '../../foundry/form.ts'
import { front, up, sides, black, brass, bright, type Shop } from '../joinery.ts'
import { copper, jade, dry, tin, presswork, pull, rivet, cornerBolts } from '../bench.ts'
import { menu, railLight, railSign } from './identity.ts'

// The crown reaches its high point 260 mm aft of the serving aperture.
// Over the front awning a second roll turns the nose down to intercept rain.
const crown = (z: number) => 3.434 - 0.072 * (z + 0.262) ** 2 - 0.13 * Math.max(z - 1.101, 0) ** 2
const cedar = metal.grit(0x74513b)
const bottle = metal.enamel(0x2c4340)
const roofBronze = metal.satin(0x76523c)

// Flue weathering follows the rolled sheet, including the return. The soot
// fall is widest downwind of the cowl and settles in the seams at the feet.
function coatedSheets(s: Shop, x: number, w: number, k: number, stations: number[]) {
  const g = s.g,
    h = w * 0.5,
    b = 0.013
  const base: Coating =
    k === 9 ? metal.grit(0x434942) : shade(bottle, 0.953 + 0.116 * Math.sin(k * 2.43))
  const border = [
    [-h, 0.057],
    [-h, 0.098],
    [-h + b, 0.1135],
    [h - b, 0.1135],
    [h, 0.098],
    [h, 0.057],
  ]
  const rows = stations.map((u, i) => {
    const z = i === 0 ? u - 0.013 : i === stations.length - 1 ? u + 0.017 : u
    return border.map(([a, y]): V => [x + a, crown(z) + y, z])
  })
  for (const a of sides) {
    const section = rows[a < 0 ? 0 : rows.length - 1]
    g.face(section, shade(base, 0.6), mul(Z, a))
  }
  for (let i = 1; i < rows.length; i++) {
    const p = rows[i - 1],
      q = rows[i]
    for (const j of [0, 1, 3, 4, 5]) {
      const end = (j + 1) % 6
      const paint = shade(base, 0.739 + 0.12 * Math.sin(i * 2.948 + k * 13))
      g.face(
        [p[j], p[end], q[end], q[j]],
        paint,
        j === 5 ? [0, -1, 0] : [j < 2 ? -1 : 1, j === 1 || j === 3 ? 0.61 : 0, 0],
      )
    }
  }
  const top = rows.map((r) =>
    Array.from({ length: 9 }, (_, i): V => [r[2][0] + ((r[3][0] - r[2][0]) * i) / 8, r[2][1], r[2][2]]),
  )
  skin(
    g,
    top,
    (i, j, [u, , v]) => {
      const soot = Math.exp(
        -(((u + 1.21 + (v + 1.49) * 0.37) / 0.724) ** 2 + ((v + 1.49) / 1.114) ** 2),
      )
      const wet =
        0.09 * Math.cos(1.68 * k + j * 2.91 + i * 0.154) + 0.054 * Math.sin(i * 3.911 + j * 0.8754)
      const scale = 0.99 + wet - soot * 0.514 - (j === 0 || j === 8 ? 0.146 : 0)
      return shade(base, scale, 4.15 * Math.sin(j * 15.72 + k + i * 0.35))
    },
    false,
    true,
  )
}

function crownSkin(s: Shop) {
  const { g, m, fine } = s,
    n = fine ? 28 : 9
  const stations = Array.from({ length: n + 1 }, (_, j) => -2.311 + (4.445 * j) / n)
  const shell = (x: number, width: number, y: number, h: number, bevel: number, paint = m.frame) =>
    g.loft(
      paint,
      stations.map((u, i) => {
        const extension = h * 0.137 + y * 0.084
        const z = i === 0 ? u - extension : i === n ? u + extension : u
        return [z, width / 2, h / 2, bevel, x, crown(z) + y]
      }),
      [0, 0, 0],
      front,
    )
  shell(0, 6.121, 0, 0.153, 0.023)
  for (const a of sides) {
    const x = 3.068 * a
    shell(x, 0.176, 0.008, 0.242, 0.054, tin)
    shell(x + 0.071 * a, 0.038, 0.003, 0.098, 0.014, jade)
    const rail = stations.map((z): V => [x + 0.087 * a, crown(z) + 0.017, z])
    strand(g, brass, rail, 0.012, 8)
    if (fine) {
      for (const z of [-2.117, -1.52, -0.914, 0.108, 0.728, 1.324, 1.913]) {
        const at: V = [x + 0.088 * a, crown(z) - 0.028, z]
        socketHead(g, at, [a, 0, 0], 0.009)
      }
    }
  }
  // Enamel canopy strips over an insulated subskin. A ribbed bronze standing
  // seam carries the gap between adjacent courses from front to rear.
  const count = fine ? 11 : 7,
    spacing = 5.97 / count
  for (let k = 0; k < count; k++) {
    const x = spacing * (k - (count - 1) / 2)
    if (fine) coatedSheets(s, x, spacing - 0.014, k, stations)
    else shell(x, spacing - 0.014, 0.085, 0.057, 0.015, bottle)
    if (fine) {
      if (k !== count - 1) shell(x + 0.5 * spacing, 0.026, 0.117, 0.054, 0.007, roofBronze)
      // Curved ceiling facing, visible in the evenings from the stools.
      shell(x, spacing - 0.023, -0.083, 0.031, 0.007, shade(cedar, 0.93 + 0.065 * Math.cos(k * 5.325)))
    }
  }
  const lip: V = [0, crown(2.125), 2.112]
  presswork(s, jade, lip, front, 6.306, 0.281, 0.106, 0.129, 0.016, copper, 5)
  presswork(s, tin, add(lip, [0, -0.079, 0.059]), front, 6.122, 0.044, 0.046, 0.017, 0.005)
  presswork(s, black, add(lip, [0, -0.031, 0.061]), front, 6.093, 0.028, 0.034, 0.009, 0.004)
  if (fine) {
    for (const a of sides) {
      pull(s, [a * 2.591, lip[1] + 0.025, lip[2] + 0.051], 0.417, 0.012, 0.048, front, brass)
      const base: V = [a * 1.935, lip[1] + 0.036, lip[2] + 0.051]
      for (let j = 0; j < 11; j++) rivet(s, add(base, [j * a * 0.101, 0, 0]), front, 0.008)
    }
    for (let k = 0; k < 8; k++) {
      const z = 1.288 + k * 0.082
      g.box(tin, [1.831, crown(z) + 0.109, z], [1.263, 0.032, 0.034], 0.006)
    }
    for (const u of [-1.5, 0.072, 1.541]) {
      const z = 0.074
      presswork(s, black, [u, crown(z) - 0.106, z], up, 1.114, 0.146, 0.092, 0.051, 0.008)
      presswork(s, m.glow, [u, crown(z) - 0.15, z], up, 1.056, 0.109, 0.017, 0.046, 0.004)
    }
  }
}

function glazedEnd(s: Shop, a: number) {
  const { g, m, fine } = s
  const axis: Axes = [mul(X, a), Y, mul(Z, a)]
  const pt = (d: number, y: number, z: number): V => [a * (3.013 + d), y, z]
  const z = a < 0 ? -0.717 : -0.981
  const span = a < 0 ? 2.916 : 2.388
  const end = z + span / 2
  // Deep sill, pressed reveal and smoked panes make the end walls double
  // sided. The arc of the roof is carried by the two perimeter posts.
  presswork(s, jade, pt(0, 0.644, z), axis, 1.135, span, 0.241, 0.129, 0.024, tin, 5)
  presswork(s, dry, pt(0.028, 0.204, z), axis, 0.216, span - 0.062, 0.239, 0.059, 0.008)
  presswork(s, tin, pt(0.018, 1.214, z), axis, 0.146, span + 0.048, 0.282, 0.048, 0.01)
  presswork(s, black, pt(0, 2.072, z), axis, 1.743, span - 0.043, 0.182, 0.248, 0.016, copper, 5)
  presswork(s, m.glass, pt(0, 2.082, z), axis, 1.628, span - 0.178, 0.214, 0.213, 0.026, m.trim, 6)
  g.loft(
    m.frame,
    [
      [z - span * 0.5, 0.101, 0.127, 0.033, 0, 2.969],
      [z - span * 0.25, 0.098, 0.211, 0.017, 0, 3.071],
      [z, 0.101, 0.285, 0.017, 0, 3.113],
      [end, 0.101, 0.284, 0.044, 0, 3.099],
    ],
    pt(0, 0, 0),
    front,
  )
  for (const v of [end - 0.024, z - span / 2 + 0.082]) {
    const c = pt(0, 0, v)
    const h = crown(v)
    g.turn(
      tin,
      c,
      [
        [0.083, 0.123],
        [0.289, 0.138],
        [0.344, 0.119],
        [h - 0.234, 0.114],
        [h - 0.176, 0.148],
        [h, 0.143],
      ],
      fine ? 20 : 8,
      up,
    )
    for (const k of [0.357, 1.17, h - 0.257])
      g.band(brass, c, k - 0.043, k + 0.034, 0.128, 0.107, 0.005, fine ? 16 : 8, up)
  }
  const screenZ = z + span * 0.078
  presswork(
    s,
    shade(jade, 1.23),
    pt(0.117, 0.719, screenZ),
    axis,
    0.647,
    span - 0.892,
    0.04,
    0.162,
    0.007,
    tin,
  )
  if (fine) {
    cornerBolts(s, pt(0.137, 0.719, screenZ), axis, 0.518, span - 1.134, 0.013)
    for (let j = 0; j < 7; j++) {
      const y = 0.489 + j * 0.077
      presswork(s, black, pt(0.136, y, screenZ), axis, 0.033, span - 1.346, 0.023, 0.013, 0.004)
      g.beam(
        tin,
        pt(0.146, y + 0.007, screenZ - (span - 1.436) * 0.5),
        pt(0.146, y + 0.007, screenZ + (span - 1.436) * 0.5),
        0.007,
        0.018,
      )
    }
    for (let j = 0; j < 2; j++) {
      const v = z + (j - 0.5) * span * 0.278
      presswork(s, m.trim, pt(0, 2.047, v), axis, 1.779, 0.056, 0.238, 0.025, 0.007, black)
    }
    for (let j = 0; j < 2; j++) {
      const y = 1.437 + j * 0.073
      g.box(jade, pt(0.108, y, z), [0.009, 0.016, span - 0.357], 0.002)
      g.box(brass, pt(-0.107, y, z), [0.009, 0.011, span - 0.396], 0.002)
    }
    const handle = pt(0.119, 0.968, z - span * 0.348)
    pull(s, handle, 0.151, 0.012, 0.044, axis, bright)
  }
  // Return the gutter through a gooseneck to a copper downpipe and a boot
  // recessed in the floor. A formed brace wraps the open face of the canopy.
  const d = pt(-0.029, 0, end + 0.137)
  g.pipe(copper, add(d, [0, 0.086, 0]), add(d, [0, 2.838, 0]), 0.053, fine ? 16 : 7)
  g.band(black, d, 0.093, 0.222, 0.087, 0.041, 0.008, fine ? 15 : 7, up)
  g.beam(m.frame, pt(0, 2.331, end), pt(-0.024, 3.022, 1.727), 0.112, 0.104, 0.019)
  if (fine) {
    formedTube(
      g,
      copper,
      [add(d, [0, 2.702, 0]), add(d, [0, 2.967, 0]), pt(-0.029, 2.967, 1.58), pt(-0.029, 2.844, 2.065)],
      0.05,
      0.109,
      14,
    )
    for (const y of [0.365, 0.836, 1.824, 2.436]) {
      g.band(brass, d, y - 0.029, y + 0.032, 0.066, 0.046, 0.004, 15, up)
      g.box(m.frame, pt(-0.02, y, end + 0.071), [0.062, 0.039, 0.141], 0.007)
    }
    g.beam(bright, pt(-0.067, 2.513, end + 0.027), pt(-0.091, 3.071, 1.657), 0.029, 0.041, 0.005)
  }
}

export function rails(s: Shop) {
  const { g, fine } = s
  crownSkin(s)
  for (const a of sides) {
    glazedEnd(s, a)
    railLight(s, a < 0 ? -2.292 : 2.126, 2.536, 1.536)
  }
  // Two clevis plates transfer the offset sign load into the nose.
  for (const x of [-1.653, 0.401]) {
    g.box(black, [x, 2.973, 2.055], [0.113, 0.587, 0.117], 0.012)
    if (fine) {
      g.beam(tin, [x, 3.221, 2.061], [x, 3.286, 1.471], 0.031, 0.062, 0.008)
      g.pipe(copper, [x - 0.073, 3.245, 2.038], [x + 0.073, 3.245, 2.038], 0.022, 10)
    }
  }
  railSign(s)
  const stand: V = [-2.829, 1.656, 1.16]
  g.pipe(tin, [-2.829, 0.085, 1.061], [-2.829, 2.301, 1.061], 0.044, fine ? 16 : 7)
  g.band(black, [-2.829, 0, 1.061], 0.09, 0.137, 0.123, 0.031, 0.007, fine ? 18 : 8, up)
  g.box(black, add(stand, [0, 0, -0.056]), [0.211, 0.657, 0.097], 0.021)
  menu(s, stand)
  if (fine) {
    strand(
      g,
      dry,
      bezier(
        [-2.829, 2.235, 1.061],
        [-2.83, 2.4, 1.068],
        [-2.99, 2.277, 0.864],
        [-3.02, 2.291, 0.72],
        13,
      ),
      0.012,
      8,
    )
    g.band(copper, [-2.829, 2.269, 1.061], -0.033, 0.034, 0.054, 0.033, 0.004, 12, up)
  }
}
