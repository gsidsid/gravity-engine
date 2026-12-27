import { type V, type Coating, Y, add } from '../../vessel/geometry'
import { tile } from '../../port/kit'
import { facade } from '../../port/fabrication'
import { metal } from '../../port/metalwork'
import {
  type Ward,
  type Quarter,
  sides,
  down,
  lining,
  asphalt,
  weather,
  datum,
  soffit,
  quarter,
  stack,
  terrace,
} from './profile'

type Point = [number, number]
const roofs = [tile.windows, tile.transit, tile.glazing, tile.shutter]
const lip = metal.satin(0x939996)

// Two inclined moving walks descend from opposite approaches. They are
// inside the existing sidewalks, clear of the junction and of every lot.
// The slot stops short of the bottom so the landing is under cover.
function descent(w: Ward, s: number, detail: boolean) {
  const { g, trim, frame, light, polar } = w
  const start = 32,
    end = 122,
    cover = polar ? 82 : 98
  const h = (x: number) => (datum * (x - start)) / (end - start)
  const p = (x: number, z: number, y: number): V => [x * s, y, z * s]
  if (!detail) {
    for (const z of [13.58, 16.42]) {
      const n: V = [0, 0, z < 15 ? s : -s]
      g.g.face([p(start, z, 0), p(cover, z, 0), p(cover, z, soffit), p(start, z, soffit)], frame, n)
    }
    g.g.face(
      [p(start, 13.58, -0.47), p(start, 16.42, -0.47), p(start, 16.42, soffit), p(start, 13.58, soffit)],
      frame,
      [s, 0, 0],
    )
    g.g.face(
      [p(cover, 13.58, 0), p(cover, 16.42, 0), p(cover, 16.42, soffit), p(cover, 13.58, soffit)],
      trim,
      [-s, 0, 0],
    )
    for (const [a, b, m] of [
      [13.58, 13.84, frame],
      [13.84, 16.16, weather],
      [16.16, 16.42, frame],
    ] as const) {
      g.g.face([p(start, a, 0), p(start, b, 0), p(end, b, datum), p(end, a, datum)], m, Y)
    }
    g.g.face(
      [
        p(start, 13.58, -0.47),
        p(start, 16.42, -0.47),
        p(end, 16.42, datum - 0.47),
        p(end, 13.58, datum - 0.47),
      ],
      frame,
      down,
    )
    for (const z of [13.58, 16.42]) {
      g.g.face([p(start, z, 0), p(end, z, datum), p(end, z, datum - 0.47), p(start, z, -0.47)], frame, [
        0,
        0,
        z < 15 ? -s : s,
      ])
      g.g.beam(trim, p(start + 2, z, h(start + 2) - 0.35), p(end, z, datum - 0.35), 0.42, 0.38)
    }
    // The lower structure carries each moving-walk stringer at two bents.
    for (const x of [63, 94]) {
      for (const z of [13.79, 16.21])
        g.g.beam(frame, p(x, z, datum - 0.2), p(x, z, h(x) - 0.27), 0.71, 0.65)
      g.lamp(p(x, 15, h(x) + 0.72), light[0], 1.87, -1)
    }
    return
  }
  // Handrails mount below the street. The first 12 m have retaining
  // walls at arm height and need no protrusions across the plaza.
  for (const z of [13.75, 16.25]) {
    const a = start + 13
    g.g.beam(lip, p(a, z, h(a) + 0.98), p(end, z, datum + 0.98), 0.083, 0.105)
    g.g.beam(light, p(a, z, h(a) + 0.83), p(end, z, datum + 0.83), 0.041, 0.048)
    for (let i = 0; i <= 20; i++) {
      const x = a + ((end - a) * i) / 20
      g.g.beam(frame, p(x, z, h(x) - 0.25), p(x, z, h(x) + 1), 0.085, 0.117)
    }
  }
  for (let j = 0; j < 4; j++) {
    const x = cover + j * 4
    g.g.box(frame, p(x, 15, soffit - 0.12), [0.45, 0.37, 2.74], 0.071)
    g.g.box(light, p(x, 15, soffit - 0.31), [0.211, 0.069, 2.46])
  }
}

function route(w: Ward, far: boolean) {
  const { g, path, polar, dry, use, frame } = w
  const cut = polar ? 4 : dry ? 5 : 7
  // Exact partition of the finished surface. Aggregate, paths and road
  // are adjacent polygons at y = 0, with no paint plane over the deck.
  const lay = (m: Coating, pts: Point[]) => {
    const plane = (y: number) => pts.map(([x, z]): V => [x, y, z])
    g.g.face(plane(0), m, Y)
    if (!far) g.g.face(plane(soffit), lining, down)
  }
  const rect = (m: Coating, a: number, b: number, c: number, d: number) =>
    lay(m, [
      [a, b],
      [c, b],
      [c, d],
      [a, d],
    ])
  rect(asphalt, -168, -13, 168, 13)
  for (const t of sides) {
    rect(asphalt, -8, t * 13, 8, t * 102)
    for (const s of sides) {
      const side = (a: number, b: number, c: number, d: number) => rect(path, s * a, t * b, s * c, t * d)
      side(8, 13, 10, 102)
      if (!far && s === t) {
        side(10, 13, 32, 17)
        side(32, 13, polar ? 82 : 98, 13.58)
        side(32, 16.42, polar ? 82 : 98, 17)
        side(polar ? 82 : 98, 13, 168, 17)
      } else side(10, 13, 168, 17)
      lay(use === 3 ? weather : path, [
        [s * 10, t * 17],
        [s * 168, t * 17],
        [s * 168, t * (102 - cut)],
        [s * (168 - cut), t * 102],
        [s * 10, t * 102],
      ])
    }
  }
  // A rolled fascia wraps each chamfer, including the dim underside. At
  // a neighbouring bridge the interface is the centre of the street edge.
  const end = 168 - cut,
    side = 102 - cut
  const loop: Point[] = [
    [-end, 102],
    [end, 102],
    [168, side],
    [168, -side],
    [end, -102],
    [-end, -102],
    [-168, -side],
    [-168, side],
  ]
  const height = far ? -3.4 : soffit
  for (let j = 0; j < 8; j++) {
    const [x, z] = loop[j],
      [u, v] = loop[(j + 1) % 8]
    g.g.face(
      [
        [x, 0, z],
        [u, 0, v],
        [u, height, v],
        [x, height, z],
      ],
      frame,
      [z - v, 0, u - x],
    )
  }
  if (far)
    g.g.face(
      loop.map(([x, z]): V => [x, height, z]),
      lining,
      down,
    )
}

// Narrow upper galleries open onto a second, fully continuous cross street
// below. The four corners of the lower level are left open to daylight.
function interchange(w: Ward) {
  const { g, path, dark, frame } = w
  const street = (x: number, z: number, u: number, v: number) => {
    terrace(g, path, x, z, u, v, datum)
    g.g.face(
      [
        [x, datum - 1, z],
        [u, datum - 1, z],
        [u, datum - 1, v],
        [x, datum - 1, v],
      ],
      dark,
      down,
    )
    for (const a of [x, u])
      g.g.face(
        [
          [a, datum, z],
          [a, datum, v],
          [a, datum - 1, v],
          [a, datum - 1, z],
        ],
        frame,
        [a === x ? -1 : 1, 0, 0],
      )
  }
  street(-156, -19, 156, 19)
  for (const t of sides) {
    street(-11, 19 * t, 11, 96 * t)
    g.g.face(
      [
        [-11, datum, 96 * t],
        [11, datum, 96 * t],
        [11, datum - 1, 96 * t],
        [-11, datum - 1, 96 * t],
      ],
      frame,
      [0, 0, t],
    )
    for (const s of sides) {
      g.g.face(
        [
          [11 * s, datum, 19 * t],
          [156 * s, datum, 19 * t],
          [156 * s, datum - 1, 19 * t],
          [11 * s, datum - 1, 19 * t],
        ],
        frame,
        [0, 0, t],
      )
      // Suspended mouths at the cut ends, leaving both transverse paths open.
      const x = s * 148,
        z = t * 18
      g.g.beam(frame, [x, datum - 0.4, z], [x, soffit + 0.15, z], 1.3, 1.43)
      g.g.beam(dark, [s * 10, datum - 0.4, t * 91], [s * 10, soffit + 0.21, t * 91], 1.4, 1.67)
    }
  }
}

// Each plinth widens into one public landing at the edge of the lower
// concourse. A chamfered corner leaves a real cut around the escalator.
function arcade(w: Ward, q: Quarter, detail: boolean) {
  const { g, frame, shell, trim, dark, glass, light, dry, polar, use } = w
  const { x, z, u, d, cut, s, t } = q
  const front = t * (use === 3 ? 83 : polar ? 85 : dry ? 76 : 81)
  const back = 24 * t
  const w0 = Math.abs(front - back) * 0.5
  const center = (front + back) * 0.5
  const c = use === 1 ? 11 : 6
  const bay = use === 1 ? 17 : use === 3 ? 12 : 8
  const eave = use === 1 ? 13 : use === 3 ? 15 : 9
  const width = u - 5
  const landing = use === 1 ? 90 : use === 3 ? 94 : 89
  const start = Math.max(12, Math.abs(x) - width - 6)
  const end = Math.min(164, Math.abs(x) + width + 9)
  const mid = s * (start + end) * 0.5
  const over = (end - start) / 2
  const span = (width - c) * 2
  const n = Math.ceil(span / bay)
  const pane = span / n
  if (!detail) {
    // A straight landing edge meets the lower street. Only the two outer
    // corners are cut, so the shop doors and pavement have full bearings.
    stack(
      g,
      x,
      z,
      [
        [-12, u, d, cut, dark],
        [-9.52, over, (landing - 19) / 2, 5, frame, mid - x, (t * (landing + 19)) / 2 - z],
        [datum, over, (landing - 19) / 2, 5, shell, mid - x, (t * (landing + 19)) / 2 - z],
      ],
      true,
      false,
    )
    stack(
      g,
      x,
      center,
      [
        [datum - 0.16, width, w0, c, dark],
        [datum + 0.74, width, w0, c, frame],
        [soffit - 0.93, width, w0, c, glass],
        [soffit - 0.57, width + 1.3, w0 + 1.2, c, trim],
        [soffit + 0.2, width + 1.3, w0 + 1.2, c, frame],
      ],
      false,
      false,
    )
    for (let i = 0; i < n; i++) {
      const a = x - width + c + (i + 0.5) * pane
      const shop = i === Math.floor(n / 2)
      facade(
        g,
        shop ? tile.door : roofs[use],
        [a, shop ? -5.36 : -5.03, front + t * 0.074],
        shop ? Math.min(4.3, pane - 0.3) : pane - 0.29,
        shop ? 5.32 : 4.67,
        'z',
        t,
      )
      facade(
        g,
        shop ? tile.service : tile.glazing,
        [a, -5.04, back - t * 0.074],
        pane - 0.28,
        4.68,
        'z',
        -t,
      )
    }
    // No window atlas is stretched over a return facade at the corner.
    for (const sign of sides)
      for (let i = -1; i <= 1; i++) {
        const r = ((w0 - c) * 2) / 3
        g.face(
          i === 0 ? tile.vent : tile.glazing,
          x + sign * (width + 0.074),
          -5.02,
          center + r * i,
          r - 0.31,
          4.69,
          sign,
        )
      }
    const count = Math.round(span / eave)
    for (let j = 0; j <= count; j++) {
      const a = x + (j / count - 0.5) * span,
        b = front + t * (polar ? 2 : dry ? 7 : 5)
      const kick = polar ? 0 : dry ? t * 2.75 : t * 1.15
      g.g.beam(
        j === 0 || j === count ? trim : frame,
        [a, datum - 0.26, b - kick],
        [a, soffit + 0.13, b],
        polar ? 1.4 : 0.89,
        1.09,
      )
      if (j % 3 === 1) g.lamp([a, -2.26, b + t * 0.71], light[0], 2.89, -1)
    }
    return
  }
  // Recessed door cases, transoms, shop shade tracks and platform edge
  // rails use the exact bay schedule of the structural prototype.
  const a = x - span * 0.5,
    b = x + span * 0.5
  g.g.beam(frame, [a, -3.58, front + t * 0.21], [b, -3.58, front + t * 0.21], 0.23, 0.41)
  for (let i = 0; i <= n; i++) {
    const post = a + i * pane
    g.g.beam(frame, [post, datum + 0.58, front], [post, -2.05, front], 0.41, 0.41)
    if (i === n) continue
    if (i === Math.floor(n / 2)) {
      const center = post + pane * 0.5
      for (const k of sides) {
        const jamb = center + k * 2.12
        g.g.beam(
          shell,
          [jamb, datum - 0.02, front + t * 0.26],
          [jamb, -2.2, front + t * 0.26],
          0.51,
          0.59,
          0.08,
        )
      }
      g.g.box(trim, [center, -2.84, front + t * 0.73], [5.87, 0.5, 1.68], 0.12)
      g.g.box(light, [center, -3.12, front + t * 1.21], [4.89, 0.12, 0.25])
      g.g.box(frame, [center, datum + 0.18, front + t * 0.76], [5.4, 0.45, 1.72], 0.11)
    } else if (i % 3 === 1) {
      g.g.box(lining, [post + pane * 0.5, -2.85, front + t * 0.87], [pane - 0.53, 0.42, 1.98], 0.07)
      g.g.box(light, [post + pane * 0.5, -3.08, front + t * 1.48], [pane - 0.94, 0.084, 0.23])
    }
  }
  const rail = t * (landing - 0.54)
  for (let j = 0; j < 3; j++) {
    const y = datum + [0.11, 0.51, 1.12][j]
    g.g.beam(j === 2 ? lip : frame, [a, y, rail], [b, y, rail], j === 0 ? 0.27 : 0.088, 0.117)
  }
  const posts = Math.ceil(span / 3.1)
  for (let i = 0; i <= posts; i++) {
    const px = a + (span * i) / posts
    g.g.beam(frame, [px, datum - 0.09, rail], [px, datum + 1.12, rail], 0.11, 0.112)
  }
  // Long soffit services stay behind the colonnade.
  const line = (y: number, r: number): V => [a, y, front + t * r]
  for (const j of [0, 1]) {
    const v = line(-1.99, 2.79 + j * 0.55)
    g.g.pipe(j ? weather : trim, v, add(v, [span, 0, 0]), 0.2, 9)
  }
  for (let j = 0; j < 8; j++) {
    const v = add(line(-1.76, 2.19), [(span * (j + 0.5)) / 8, 0, 0])
    g.g.box(frame, v, [0.21, 1, 3.2])
  }
}

export function upper(w: Ward, detail: boolean) {
  if (!detail) {
    route(w, false)
    interchange(w)
  }
  for (const s of sides) {
    descent(w, s, detail)
    for (const t of sides) arcade(w, quarter(w, s, t), detail)
  }
}

export function distantUpper(w: Ward) {
  route(w, true)
  // Retain a recessed shadow gallery under the bright leading edge.
  const { g, dark, frame, polar } = w
  const h = polar ? 89 : 82
  const p: V[] = [
    [-154, -3.4, h],
    [154, -3.4, h],
    [154, -3.4, -h],
    [-154, -3.4, -h],
  ]
  for (let i = 0; i < 4; i++) {
    const a = p[i],
      b = p[(i + 1) % 4],
      d: V = [0, -8.6, 0]
    g.g.face([a, b, add(b, d), add(a, d)], i % 2 ? frame : dark, add(a, b))
  }
}
