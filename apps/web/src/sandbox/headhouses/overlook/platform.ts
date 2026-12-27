import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { type Coating, type V, Y } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { Inlay, octagon } from '../../frontage/inlay'
import { finish } from '../../frontage/stock'
import { limbs, skin, loom, seam, zinc, warm, cool } from '../section'

import { windbreak } from './shelter'

// All ledges, rebates and handrails follow concentric mitres. A 45 degree
// corner requires a different setback to preserve a constant section.
const boundary = (inset: number) =>
  octagon(0, 0, 16 - inset, 22 - inset, 5.45 - (2 - Math.SQRT2) * inset)
const down: V = [0, -1, 0]

// Viewing slot with a solid steel rebate on all four sides. The void has
// no plate, collision proxy or painted concrete over the glass.
const slot = [-6.7, 6.7, -19.22, -13.48]
function flooring(g: Works, theme: PortTheme, close: boolean) {
  const ice = theme === 'ice',
    dry = theme === 'badlands'
  const bed = ice ? 0x858c8e : dry ? 0x8b7767 : 0x818379
  const border = ice ? 0x344655 : dry ? 0x543d37 : 0x3e555a
  const light = ice ? 0xfcd983 : 0xbfeef0
  const d = new Inlay(boundary(0), border)
  d.cut(boundary(0.64), bed, finish.nonslip)
  d.cut(octagon(0, 3.77, 2.519, 18.23, 0.743), border, finish.plate)
  d.cut(octagon(0, 4.7, 1.59, 17.3, 0.38), dry ? 0xa78f75 : ice ? 0x929d9d : 0x989787, finish.nonslip)
  // Wide transverse walks lead to the two dining terraces. The approach
  // forks past the garden beds and narrows again at the viewing glass.
  for (const side of limbs) {
    const x = side * 9.89
    d.cut(octagon(x, -2.86, 3.39, 4.61, 1.08), border, finish.vitreous)
    d.cut(
      octagon(x, -2.86, 3.21, 4.43, 0.98),
      dry ? 0x756053 : ice ? 0x67757b : 0x656557,
      finish.nonslip,
    )
    d.stroke([2.5 * side, 3.26], [7.61 * side, 3.26], 2.07, border, finish.plate)
    d.stroke([7.179 * side, 3.439], [9.19 * side, 1.22], 2.07, border, finish.plate)
    d.stroke([2.52 * side, -8.71], [10.6 * side, -8.71], 1.23, border, finish.plate)
    d.stroke([2.456 * side, 14.6], [11.54 * side, 14.6], 1.45, border, finish.plate)
    d.cut(octagon(6.7 * side, 16.68, 3.4, 1.37, 0.73), border, finish.extrusion)
    d.stroke([side * 13.3, -12.53], [side * 13.3, 12.53], 0.074, light, finish.guide)
  }
  d.cut(octagon(0, -16.35, 7.181, 3.443, 0.323), 0x293035, finish.machined)
  d.cut(octagon(0, -16.35, 7.074, 3.309, 0.243), 0xa5a59b, finish.extrusion)
  d.cut(octagon(0, -16.35, 6.861, 3.019, 0.112), 0x1b242a, finish.drainage)
  for (const s of limbs) {
    d.stroke([s * 1.764, 21.367], [s * 1.764, -12.906], 0.132, 0xb8ae92)
    d.stroke([s * 1.823, -12.81], [s * 9.29, -12.81], 0.139, border)
    d.stroke([s * 9.29, -12.81], [s * 11.76, -15.28], 0.139, border)
    d.stroke([s * 11.76, -15.28], [s * 11.76, -19.147], 0.139, border)
    if (close) {
      for (const v of [-14.09, -8.42, -2.176, 4.82, 10.371, 14.077]) {
        d.cut(octagon(s * 15.061, v, 0.097, 0.94, 0.039), 0x202227, finish.drainage)
        d.cut(octagon(s * 15.061, v, 0.043, 0.678, 0.017), light, finish.guide)
      }
      for (const v of [-15.823, -2.176, 15.813]) {
        const x = 13.61 * s
        d.cut(octagon(x, v, 0.671, 0.438, 0.096), 0x383d3e, finish.drainage)
        for (let j = -3; j <= 3; j++)
          d.stroke(
            [x - 0.61, v + j * 0.112],
            [x + 0.61, v + j * 0.112],
            0.039,
            0x878b87,
            finish.machined,
          )
      }
    }
  }
  for (const z of [-11.963, 21.079])
    for (const q of [-0.139, 0, 0.139]) d.stroke([-1.496, z + q], [1.496, z + q], 0.071, 0xd5a451)
  const [a, b, c, e] = slot
  d.cut(
    [
      [a, c],
      [b, c],
      [b, e],
      [a, e],
    ],
    null,
  )
  d.render(g)
  const t = g.g
  // Beam caps underneath the cut. An open middle reads from below.
  for (const s of limbs) {
    t.box(loom, [s * 6.558, -0.143, -16.35], [0.28, 0.279, 5.732])
    t.box(loom, [0, -0.173, -16.35 + s * 2.754], [12.86, 0.34, 0.228])
  }
  for (const x of [-3.35, 0, 3.35]) {
    if (close) {
      t.box(zinc, [x, -0.081, -16.35], [0.139, 0.151, 5.74])
      t.box(loom, [x, -0.251, -16.35], [0.086, 0.24, 5.632])
      t.box(zinc, [x, -0.364, -16.35], [0.228, 0.069, 5.631])
    } else t.box(zinc, [x, -0.202, -16.35], [0.145, 0.393, 5.74])
  }
  // Cut the underside to the same perimeter, including the glass floor.
  const [p, q, r, u, v, w, l, h] = boundary(0.582)
  const line = (z: number) => q[0] + z - q[1]
  const x = line(c)
  const panels = [
    [p, q, [x, c], [-x, c]],
    [[-u[0], e], [u[0], e], u, v, w, l],
    [[-x, c], [a, c], [a, e], [-u[0], e], h],
    [[b, c], [x, c], r, [u[0], e], [b, e]],
  ]
  for (const points of panels)
    t.face(
      points.map(([x, z]) => [x, -0.647, z]),
      loom,
      down,
    )
  for (const x of [a, b])
    t.face(
      [
        [x, 0, c],
        [x, 0, e],
        [x, -0.647, e],
        [x, -0.647, c],
      ],
      seam,
      [-x, 0, 0],
    )
  for (const z of [c, e])
    t.face(
      [
        [a, 0, z],
        [b, 0, z],
        [b, -0.647, z],
        [a, -0.647, z],
      ],
      seam,
      [0, 0, -16.35 - z],
    )
}

type Run = [x: number, z: number, u: number, v: number]
const ring = boundary(0.307)
const runs: Run[] = []
for (let i = 0; i < ring.length; i++) {
  const [x, z] = ring[i],
    [u, v] = ring[(i + 1) % 8]
  if (i === 4) runs.push([x, z, 3.01, z], [-3.01, z, u, z])
  else runs.push([x, z, u, v])
}

function guard(g: Works, theme: PortTheme, [x, z, u, v]: Run, close: boolean, glazing: boolean) {
  const t = g.g,
    { white, dark, accent } = skin[theme]
  const span = Math.hypot(u - x, v - z),
    dx = (u - x) / span,
    dz = (v - z) / span
  const at = (s: number, h: number, d = 0): V => [x + s * dx + dz * d, h, z + s * dz - dx * d]
  const light = theme === 'ice' ? warm : cool
  const count = Math.ceil(span / 2.58)
  if (glazing) {
    // Each cassette has two optical faces up close. Both LODs use the transparent
    // draw pass so the view across the valley survives a distance change.
    const m = metal.clear(theme === 'badlands' ? 0x68828a : 0x537b81)
    for (let i = 0; i < count; i++) {
      const a = (i * span) / count + 0.048,
        b = ((i + 1) * span) / count - 0.048
      t.face([at(a, 0.164), at(b, 0.164), at(b, 1.122), at(a, 1.122)], m, [dz, 0, -dx])
      if (close)
        t.face(
          [at(a, 0.164, -0.021), at(b, 0.164, -0.021), at(b, 1.122, -0.021), at(a, 1.122, -0.021)],
          m,
          [-dz, 0, dx],
        )
    }
    return
  }
  if (!close) {
    // Beyond the deck detail radius the sill, light strip and lower trim
    // share a single folded extrusion. The glass still sits in its rebate.
    const across = (y: number, d: number, h: number, k: number, paint: Coating, out: V) =>
      t.face([at(0, y, d), at(span, y, d), at(span, h, k), at(0, h, k)], paint, out)
    const inward: V = [-dz, 0, dx]
    across(0, 0.116, 0.192, 0.078, white, [dz, 0, -dx])
    across(0.192, 0.078, 0.192, -0.078, white, Y)
    across(0.192, -0.078, 0.159, -0.084, light, inward)
    across(0.159, -0.084, 0, -0.116, dark, inward)
    t.beam(zinc, at(0, 1.185), at(span, 1.185), 0.132, 0.106)
    for (let i = 0; i < count; i++) {
      const s = (i * span) / count
      if (!i) {
        t.box(accent, at(0, 0.662), [0.153, 1.064, 0.153])
        t.box(light, at(0, 1.219), [0.163, 0.069, 0.163])
      } else {
        // The sill and handrail close the ends of each mullion.
        t.turn(
          dark,
          at(s, 0),
          [
            [0.179, 0.063],
            [1.183, 0.063],
          ],
          4,
          [Y, [dx, 0, dz], [dz, 0, -dx]],
          Math.PI / 4,
          Math.PI * 2.25,
          true,
        )
      }
    }
    return
  }
  t.pipe(zinc, at(0, 1.199), at(span, 1.199), 0.052, 12)
  t.beam(white, at(0, 0.119), at(span, 0.119), 0.152, 0.158)
  t.beam(dark, at(0, 0.057), at(span, 0.057), 0.109, 0.233)
  t.beam(light, at(0.072, 0.172, -0.081), at(span - 0.072, 0.172, -0.081), 0.028, 0.023)
  t.pipe(loom, at(0, 1.113), at(span, 1.113), 0.026, 7)
  t.beam(zinc, at(0, 0.843), at(span, 0.843), 0.025, 0.042)
  for (let i = 0; i < count; i++) {
    const d = (i * span) / count
    if (i === 0) {
      t.pipe(accent, at(d, 0.088), at(d, 1.198), 0.081, 10)
      t.pipe(light, at(d, 1.188), at(d, 1.247), 0.083, 10)
    } else t.beam(dark, at(d, 0.034), at(d, 1.202), 0.092, 0.092)
    // Seat each shoe in the deck rather than hovering on its finish.
    t.box(zinc, at(d, 0.101), [0.247, 0.21, 0.234], 0.031)
    for (const y of [0.279, 1.034]) {
      t.beam(loom, at(d - 0.094, y), at(d + 0.094, y), 0.106, 0.116, 0.015)
      t.pipe(zinc, at(d, y, -0.087), at(d, y, -0.057), 0.03, 8)
    }
    if (i % 4 === 2) t.box(light, at(d, 0.907, -0.051), [0.084, 0.112, 0.021])
  }
}

// Return the upper walking surface around a draining shadow gap to a
// narrower lower shell. All corners follow a single contour, no box caps.
function skirt(g: Works, theme: PortTheme, close: boolean) {
  const t = g.g,
    { white, accent, dark } = skin[theme]
  const sections: [number, number, Coating][] = close
    ? [
        [0, -0.098, zinc],
        [0.039, -0.15, white],
        [0.048, -0.316, white],
        [0.091, -0.367, accent],
        [0.156, -0.367, seam],
        [0.156, -0.47, loom],
        [0.19, -0.5, zinc],
        [0.243, -0.557, dark],
        [0.582, -0.647, dark],
      ]
    : [
        [0, -0.098, zinc],
        [0.091, -0.367, white],
        [0.156, -0.367, accent],
        [0.156, -0.47, loom],
        [0.582, -0.647, dark],
      ]
  let previous = boundary(0),
    height = 0
  for (const [inset, h, coat] of sections) {
    const row = boundary(inset)
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8,
        [x, z] = row[i],
        [u, v] = row[j]
      const [a, b] = previous[i],
        [c, d] = previous[j]
      t.face(
        [
          [a, height, b],
          [c, height, d],
          [u, h, v],
          [x, h, z],
        ],
        coat,
        [v - z, h === height ? -1 : 0, x - u],
      )
    }
    previous = row
    height = h
  }
  const light = theme === 'ice' ? warm : cool
  const contour = boundary(0.125)
  for (let i = 0; i < 8; i++) {
    const [x, z] = contour[i],
      [u, v] = contour[(i + 1) % 8]
    const length = Math.hypot(u - x, v - z)
    const at = (d: number): V => [x + (u - x) * d, -0.419, z + (v - z) * d]
    const n = Math.round(length / 9)
    for (let j = 0; j < n; j++) {
      const a = at((j + 0.214) / n),
        b = at((j + 0.786) / n)
      if (close) t.beam(light, a, b, 0.044, 0.077, 0.009)
      else {
        const strip = (p: V, y: number): V => {
          const k = y < 0 ? 0.034 / length : 0
          return [p[0] - (v - z) * k, p[1] + y, p[2] + (u - x) * k]
        }
        t.face([strip(a, -0.023), strip(b, -0.023), strip(b, 0.023), strip(a, 0.023)], light, [
          v - z,
          0,
          x - u,
        ])
      }
      if (j === 0 && i !== 4) g.lamp(at(0.5 / n), light[0], 1.39, -1)
    }
  }
}

export function deck(g: Works, theme: PortTheme, close: boolean) {
  const { dark } = skin[theme],
    t = g.g
  flooring(g, theme, close)
  skirt(g, theme, close)
  for (const piece of runs) guard(g, theme, piece, close, false)
  for (const s of limbs) {
    t.box(dark, [s * 8.856, -0.841, 0], [0.888, 0.412, 41.78])
    t.box(zinc, [s * 8.856, -0.981, 0], [1.174, 0.154, 41.77])
    t.box(dark, [s * 13.228, -0.828, 0], [0.662, 0.454, 35.24])
  }
  for (const v of [-19.62, -11.134, -4.71, 8.12, 17.21]) {
    const width = Math.abs(v) > 19 ? 21.6 : 28.52
    t.box(loom, [0, -0.769, v], [width, 0.268, 0.431])
  }
}

export function glass(g: Works, theme: PortTheme, close: boolean) {
  const t = g.g
  for (const piece of runs) guard(g, theme, piece, close, true)
  const m = metal.clear(0x487079)
  for (let j = 0; j < 4; j++) {
    const x = -6.7 + 3.35 * j
    const a = x + (j ? 0.061 : 0.24),
      b = x + 3.35 - (j === 3 ? 0.24 : 0.061)
    const p: V[] = [
      [a, 0, -19.06],
      [b, 0, -19.06],
      [b, 0, -13.64],
      [a, 0, -13.64],
    ]
    t.face(p, m, Y)
    if (close)
      t.face(
        p.map(([x, , z]) => [x, -0.064, z]),
        metal.clear(0x306471),
        down,
      )
  }
  windbreak(g, theme)
}
