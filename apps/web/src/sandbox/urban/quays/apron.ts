// Apron paving is divided at cut lines, rather than layering decals above
// the flight datum. Every point on an open landing area lies at y=0.
import type { PortTheme } from '../../berths/reserve'
import { Inlay, octagon, type Plan } from '../../frontage/inlay'
import { write } from '../../frontage/sign'
import { clad, finish } from '../../frontage/stock'
import { limbs } from '../../headhouses/section'
import { coat, type Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type V, Y, tau } from '../../vessel/geometry'

const pale = 0xe3e0cf,
  rubber = 0x21292d
const concrete = {
  alpine: {
    walk: 0x92958f,
    road: 0x666966,
    apron: 0x818785,
    center: 0x5b6463,
    border: 0x285853,
    stripe: 0xc68a3f,
    light: 0xabe8e5,
    count: 24,
  },
  ice: {
    walk: 0x90989a,
    road: 0x515c65,
    apron: 0x778087,
    center: 0x515e69,
    border: 0x2a3b47,
    stripe: 0xe99a40,
    light: 0xffd4a3,
    count: 32,
  },
  badlands: {
    walk: 0x998779,
    road: 0x5e5349,
    apron: 0x847467,
    center: 0x564f4b,
    border: 0x603728,
    stripe: 0xefb443,
    light: 0xffce83,
    count: 16,
  },
}
type Paint = typeof concrete.alpine

function rect(a: number, b: number, u: number, v: number) {
  return octagon((a + u) / 2, (b + v) / 2, (u - a) / 2, (v - b) / 2, 0)
}
function strip(
  d: Inlay,
  x: number,
  z: number,
  u: number,
  v: number,
  color: number,
  kind = finish.paint,
) {
  d.cut(octagon(x, z, u / 2, v / 2, 0), color, kind)
}

// The break in the target faces the terminal. Transverse bars indicate
// the touchdown datum and guide the pilot when the mark is beneath them.
function bull(g: Works, p: Paint, x: number, unit: number, boundary: Plan[], fine: boolean) {
  const d = new Inlay(boundary, p.center)
  const z = 207,
    main = x === 0,
    id = main ? 'B' : x < 0 ? 'A' : 'C'
  const local = (u: number, v: number): Plan => [x + u * unit, z + v * unit]
  // A lone bay letter, in the same family as the terminal wayfinding.
  write(d, id, x, z + unit * 0.16, unit * 0.249, pale)
  for (const s of limbs) {
    d.stroke(local(0.366 * s, 0.156), local(0.366 * s, -0.156), unit * 0.031, pale)
    for (const k of limbs)
      d.stroke(local(0.344 * s, k * 0.15), local(0.427 * s, k * 0.15), unit * 0.031, pale)
    // Off-centre double chevron distinguishes the nose from the tail
    // of an approaching carrier without a painted centreline cross.
    for (let j = 0; j < 2; j++) {
      const v = -0.277 - j * 0.116
      d.cut(
        [
          local(0, v - 0.092),
          local(s * 0.207, v + 0.042),
          local(s * 0.207, v + 0.106),
          local(0, v - 0.029),
        ],
        j === 0 ? p.stripe : pale,
      )
    }
    const tip = 0.516 * s
    d.stroke(local(tip, 0.074), local(0.638 * s, 0.074), unit * 0.013, p.stripe)
    d.stroke(local(tip, -0.074), local(0.638 * s, -0.074), unit * 0.013, p.stripe)
    if (fine) {
      for (const q of limbs)
        for (let j = 0; j < 4; j++) {
          const u = 0.225 + 0.026 * j
          d.stroke(local(s * u, q * 0.303), local(s * u, q * 0.37), 0.42, j === 0 ? p.stripe : rubber)
        }
      for (const f of [0.42, 0.47]) {
        d.stroke(local(0.069 * s, f), local(0.225 * s, f), unit * 0.011, pale)
      }
    }
  }
  d.render(g)
}

function rotor(g: Works, theme: PortTheme, x: number, fine: boolean) {
  const p = concrete[theme],
    main = x === 0,
    side = main ? 95 : 59
  const n = main ? p.count : theme === 'ice' ? 24 : 16
  const scale = main ? 86 : 52
  // Apothem, not circumradius, sets the clear diameter.
  const limit = scale / Math.cos(Math.PI / n)
  const station = (i: number, r: number): Plan => [
    x + Math.sin((i * tau) / n) * r,
    207 + Math.cos((i * tau) / n) * r,
  ]
  const polygon = Array.from({ length: n }, (_, i) => station(i, 0.663 * limit))
  bull(g, p, x, limit, polygon, fine)
  const deck = Array.from({ length: n }, (_, i) => {
    const a = (i * tau) / n
    return station(i, side / Math.max(Math.abs(Math.sin(a)), Math.abs(Math.cos(a))))
  })
  const plate = (points: Plan[], color: number, kind: number) => {
    const m =
      kind === finish.optic
        ? metal.optic(color)
        : kind === finish.nonslip
          ? metal.grit(color)
          : coat(color)
    clad(g, kind, () =>
      g.g.face(
        points.map(([u, v]): V => [u, 0, v]),
        m,
        Y,
      ),
    )
  }
  for (let j = 0; j < n; j++) {
    const k = (j + 1) % n
    const right = j % (n / 4) === 0,
      left = k % (n / 4) === 0
    const major = left || right
    const between = (r: number, f: number): Plan => {
      const a = station(j, r),
        b = station(k, r)
      return [a[0] + f * (b[0] - a[0]), a[1] + f * (b[1] - a[1])]
    }
    const ring = (r: number, t: number, color: number, kind = finish.plate, a = 0, b = 1) => {
      plate([between(r, a), between(r, b), between(t, b), between(t, a)], color, kind)
    }
    const r = limit
    ring(0.663 * r, 0.682 * r, major ? p.stripe : pale, finish.paint)
    // Larger modules have keyed, staggered shields around the high-
    // temperature core. The service label stays on the clean side.
    const seam = j % 2 ? 0.872 * r : 0.84 * r
    if (fine) {
      ring(0.682 * r, seam, p.center, finish.thermal, 0, 0.993)
      ring(0.682 * r, seam, rubber, finish.drainage, 0.993)
    } else ring(0.682 * r, seam, p.center, finish.thermal)
    ring(seam, 0.887 * r, j % 2 ? p.center : p.border, finish.refractory)
    ring(0.887 * r, 0.93 * r, major ? pale : j % 3 === 0 ? p.border : p.stripe, finish.paint)
    if (major) {
      ring(0.93 * r, r, left ? p.apron : rubber, finish.machined, 0, left ? 0.854 : 0.146)
      ring(0.93 * r, r, left ? rubber : p.apron, finish.machined, left ? 0.854 : 0.146)
    } else ring(0.93 * r, r, p.apron, finish.nonslip)
    ring(r, r + 0.717, rubber, finish.drainage)
    const b = r + 0.717,
      c = r + 2.02
    const lit = main || major || j % 2 === 0
    if (lit) {
      const lo = right ? 0.147 : left ? 0.583 : 0.38,
        hi = lo + (major ? 0.27 : 0.24)
      ring(b, c, p.border, finish.edge, 0, lo)
      ring(b, c, major ? 0xf9ecd5 : p.light, finish.optic, lo, hi)
      ring(b, c, p.border, finish.edge, hi, 1)
      const [u, v] = between((b + c) / 2, (lo + hi) / 2)
      g.lamp([u, 0.19, v], major ? 0xffecc5 : p.light, major ? 3.7 : 2.45, 3 + j / n)
    } else ring(b, c, p.border, finish.edge)
    const end = r + (main ? 4.09 : 3.42)
    ring(c, end, major ? pale : p.border, finish.extrusion)
    const a = station(j, end),
      b1 = station(k, end)
    if (major) {
      // Each of the four taxi directions extends from the bezel all
      // the way to the edge of its cell, with a narrow retroreflector.
      const [u, v] = left ? [b1, a] : [a, b1]
      const [w, q] = left ? [deck[k], deck[j]] : [deck[j], deck[k]]
      const cut = (p: Plan, q: Plan): Plan => [
        p[0] + 0.115 * (q[0] - p[0]),
        p[1] + 0.115 * (q[1] - p[1]),
      ]
      const f = cut(u, v),
        h = cut(w, q)
      plate([u, f, h, w], p.stripe, finish.paint)
      plate([f, v, q, h], p.apron, finish.nonslip)
    } else plate([a, b1, deck[k], deck[j]], p.apron, finish.nonslip)
  }
}

function curb(g: Works, p: Paint, near: boolean) {
  // Bulk earthwork behind the doors. Only the exposed part carries
  // flood lines, crosswalks or the baggage-train right of way.
  const d = new Inlay(rect(-253, -103, 253, 112), p.walk)
  strip(d, 0, 103.56, 506, 13.26, p.road, finish.nonslip)
  for (const z of [97.51, 109.39]) strip(d, 0, z, 505, 0.31, pale)
  for (const s of limbs) {
    strip(d, s * 226.3, -5.27, 19.12, 198.64, p.road, finish.nonslip)
    for (const x of [217.91, 234.68]) {
      d.stroke([x * s, -101], [x * s, 91], 0.384, pale)
      d.stroke([x * s, 91], [(x - 6) * s, 97], 0.384, pale)
    }
    for (const x of [69, 141]) {
      d.stroke([s * (x - 23), 87], [s * (x - 23), 96], 0.631, p.stripe)
      d.stroke([s * (x + 23), 87], [s * (x + 23), 96], 0.631, p.stripe)
      if (near) for (let j = -3; j <= 3; j++) strip(d, s * x + j * 1.183, 103.431, 0.613, 12.454, pale)
    }
    for (let i = 1; i < 15; i++) {
      strip(d, s * (12.491 + i * 15.65), 103.583, 5.075, 0.308, p.stripe)
    }
    if (near) {
      strip(d, s * 22, 89, 1.31, 14.54, rubber, finish.drainage)
      for (let i = 0; i < 6; i++) {
        strip(d, s * 22, 84 + i * 1.931, 1.34, 0.31, p.walk)
      }
      for (let i = 0; i < 10; i++) strip(d, s * 226.3, 4 - i * 10.098, 0.328, 3.214, p.stripe)
    }
  }
  for (let j = -6; j <= 6; j++) strip(d, j * 2.079, 103.48, 1.144, 12.778, pale)
  d.render(g)
}

function services(g: Works, p: Paint, s: number, front: boolean, near: boolean) {
  const z = front ? 285 : 143.68
  const d = new Inlay(octagon(174 * s, front ? 284 : 130, 79, 18, 0), p.apron)
  // Split the approach road at the boarding towers. The entire lane
  // passes in front of the thresholds and joins the vertical taxi route.
  strip(d, 174 * s, z, 158, 8.17, p.road, finish.nonslip)
  for (const k of limbs) strip(d, 174 * s, z + k * 3.632, 158, 0.287, pale)
  for (let j = 0; j < 8; j++) strip(d, s * (99 + 19 * j), z, 7.13, 0.35, p.stripe)
  for (const x of [125, 174, 219]) {
    for (let j = -2; j <= 2; j++) strip(d, s * x + 1.793 * j, z, 0.862, 7.411, pale)
  }
  if (!front) {
    strip(d, 99 * s, 126, 8, 28, p.road, finish.nonslip)
    for (const pos of [95.43, 102.57]) strip(d, s * pos, 126, 0.296, 28, pale)
    strip(d, 231 * s, 126, 11, 28, p.road, finish.nonslip)
    for (const pos of [225.9, 236.1]) strip(d, s * pos, 126, 0.288, 28, pale)
    strip(d, 171 * s, 127, 73, 14.832, p.walk, finish.plate)
    for (const pos of [146, 162, 178, 194]) strip(d, s * pos, 127, 0.654, 13.749, p.stripe)
  } else {
    strip(d, 99 * s, 274, 8, 16, p.road, finish.nonslip)
    for (const pos of [95.43, 102.57]) strip(d, s * pos, 274, 0.296, 16, pale)
    strip(d, 162 * s, 273, 2.189, 14, p.stripe)
    for (const pos of [122, 145, 179, 202])
      strip(d, s * pos, 294, 14.8, 2.569, p.border, finish.drainage)
  }
  if (near)
    for (let j = 0; j < 5; j++) {
      const x = s * (115 + j * 24.388)
      strip(d, x, z + 10.48, 13.516, 0.35, rubber, finish.drainage)
      strip(d, x, z - 10.48, 13.517, 0.35, rubber, finish.drainage)
    }
  d.render(g)
}

function margin(g: Works, p: Paint, s: number, near: boolean) {
  const transit = new Inlay(octagon(s * 99, 207, 4, 59, 0), p.road)
  for (const pos of [95.43, 102.57]) strip(transit, s * pos, 207, 0.296, 118, pale)
  for (let j = 0; j < 7; j++) strip(transit, s * 99, 154 + j * 17.581, 0.337, 6.723, p.stripe)
  transit.render(g)
  const d = new Inlay(octagon(s * 237, 207, 16, 59, 0), p.apron)
  strip(d, s * 250.2, 207, 0.96, 117.93, p.stripe)
  strip(d, s * 248.844, 207, 0.44, 117.93, rubber)
  strip(d, s * 233, 192, 2.121, 83, p.border, finish.paint)
  strip(d, s * 233, 235, 9.6, 1.12, pale)
  if (near) {
    for (let j = 0; j < 20; j++) {
      const z = 149 + j * 5.514
      d.stroke([s * 250.41, z], [s * 252.72, z + 2.673], 0.472, pale)
    }
    for (let j = 0; j < 5; j++) {
      strip(d, s * 240, 243 + j * 6, 15.75, 0.392, pale)
    }
  }
  d.render(g)
}

export function apron(g: Works, theme: PortTheme, fine: boolean) {
  const p = concrete[theme]
  curb(g, p, fine)
  for (const s of limbs) {
    services(g, p, s, true, fine)
    services(g, p, s, false, fine)
    margin(g, p, s, fine)
    rotor(g, theme, s * 162, fine)
  }
  rotor(g, theme, 0, fine)
  const edge = new Inlay(rect(-253, 302, 253, 307), p.border)
  strip(edge, 0, 303.24, 506, 0.715, pale)
  for (let i = -10; i <= 10; i++)
    strip(edge, 23.76 * i, 305.529, 8.467, 1.47, i % 2 === 0 ? p.stripe : pale)
  edge.render(g)
}
