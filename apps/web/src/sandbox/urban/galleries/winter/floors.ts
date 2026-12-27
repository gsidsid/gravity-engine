import { type V, Y, Z, X } from '../../../vessel/geometry'
import { tile } from '../../../port/kit'
import { type Hall, back, down, dark, zinc, walk, street, edge, level, signs } from './setting'

// A bridge slab for the gallery, with an open mechanical return below it.
// X end faces are deliberately absent. Consecutive bays share these lines.
export function floors(d: Hall) {
  const { g, t, p, box, mid, fine, x, width, ice } = d
  const l = x - width / 2,
    r = x + width / 2
  const slab = walk - 0.371
  const z = edge - 0.202
  t.face(level(0, walk, (-8 + edge) / 2, 64, edge + 8), d.stone, Y)
  t.face(level(0, slab, (-8 + edge) / 2, 64, edge + 8), p.frame, down)
  t.face(
    [
      [-32, slab, edge],
      [32, slab, edge],
      [32, walk, edge],
      [-32, walk, edge],
    ],
    d.accent,
    Z,
  )
  t.face(level(0, street, 0, 64, 16), d.deck, Y)
  const ramp = (u: number, y: number, f: number): V => [u, y, edge + f]
  if (!mid) {
    t.face([ramp(l, walk, 0), ramp(r, walk, 0), ramp(r, street, 3.2), ramp(l, street, 3.2)], d.stone, Y)
    return
  }
  // The edge warning and line of the handrail stop at each landing.
  for (const [a, b] of [
    [-32, l],
    [r, 32],
  ]) {
    const c = (a + b) * 0.5,
      h = walk + 1.032
    t.face(level(c, walk + 0.012, z - 0.174, b - a, 0.135), d.trim, Y)
    t.face(
      [
        [a, walk + 0.153, z],
        [b, walk + 0.153, z],
        [b, h - 0.158, z],
        [a, h - 0.158, z],
      ],
      d.glass,
      Z,
    )
    t.face(
      [
        [a, walk + 0.153, z - 0.024],
        [b, walk + 0.153, z - 0.024],
        [b, h - 0.158, z - 0.024],
        [a, h - 0.158, z - 0.024],
      ],
      p.flank,
      back,
    )
    box(d.trim, c, h, z, b - a - 0.012, 0.083, 0.119)
    box(p.frame, c, walk + 0.138, z, b - a - 0.022, 0.108, 0.091)
    const count = Math.ceil((b - a) / (fine ? 2.68 : 7.91))
    for (let i = 0; i <= count; i++) {
      const q = a + 0.117 + ((b - a - 0.234) * i) / count
      box(p.rib, q, walk + 0.506, z, 0.072, 1.028, 0.154)
      if (fine) {
        box(p.dark, q, walk + 0.081, z, 0.168, 0.148, 0.233)
        box(zinc, q, h - 0.123, z, 0.083, 0.139, 0.182)
      }
    }
    if (fine) {
      // A double line of undercroft pipes disappears into the access piers.
      for (const [y, i] of [
        [-5.58, 0],
        [-5.953, 1],
      ])
        t.pipe(i ? p.rib : p.trim, [a + 0.094, y, -5.087], [b - 0.094, y, -5.087], i ? 0.095 : 0.166, 7)
      const n = Math.ceil((b - a) / 6.73)
      for (let i = 0; i <= n; i++) {
        const q = a + 0.336 + ((b - a - 0.672) * i) / n
        box(p.frame, q, street + 0.581, -5.451, 0.381, 1.164, 1.694)
        box(d.stone, q, street + 0.272, -4.971, 0.492, 0.529, 0.888)
        if (i < n)
          box(
            d.light,
            q + ((b - a - 0.672) / n) * 0.5,
            slab + 0.046,
            edge + 0.006,
            (b - a - 0.672) / n - 0.63,
            0.077,
            0.066,
          )
      }
    }
  }
  const count = 10,
    step = 0.32,
    rise = (walk - street) / count
  for (let i = 0; i < count; i++) {
    const h = walk - i * rise,
      u = i * step
    if (i) t.face([ramp(l, h, u), ramp(r, h, u), ramp(r, h - rise, u), ramp(l, h - rise, u)], p.rib, Z)
    if (i === count - 1) continue
    t.face(
      [
        ramp(l, h - rise, u),
        ramp(r, h - rise, u),
        ramp(r, h - rise, u + step),
        ramp(l, h - rise, u + step),
      ],
      d.stone,
      Y,
    )
    if (fine) t.face(level(x, h - rise + 0.007, edge + u + step - 0.047, width - 0.178, 0.059), dark, Y)
  }
  for (const s of signs) {
    const u = s === 1 ? r : l
    const m = s === 1 ? X : ([-1, 0, 0] as V)
    const side = (h: number, q: number) => ramp(u, h, q)
    for (let k = 1; k < count; k++) {
      const a = (k - 1) * step,
        b = k * step,
        h = walk - k * rise
      t.face([side(h, a), side(h, b), side(street, b), side(street, a)], p.frame, m)
    }
    const a = side(walk + 0.999, 0),
      b = side(street + 0.999, step * count)
    t.beam(d.trim, a, b, 0.086, 0.106)
    box(p.rib, u, street + 0.496, b[2], 0.076, 1.005, 0.107)
    if (fine) {
      box(p.frame, u, walk + 0.51, edge, 0.081, 1.022, 0.083)
      t.pipe(zinc, a, [u, a[1], edge - 0.23], 0.044, 6)
      t.pipe(zinc, b, [u, b[1], b[2] + 0.369], 0.045, 6)
      box(p.frame, u, street + 0.061, b[2], 0.156, 0.122, 0.217)
      for (const k of [2, 5, 8]) {
        const y = walk - k * rise
        box(p.dark, u, y + 0.461, edge + step * k - 0.114, 0.093, 0.926, 0.093)
        box(d.light, u, y + 0.132, edge + step * k - 0.084, 0.134, 0.087, 0.149)
      }
    }
  }
  if (!fine) return
  // Flush drainage, lamp boxes and a contrasting edge to the running lane.
  t.face(level(0, walk + 0.009, -7.586, 64, 0.067), p.frame, Y)
  t.face(level(0, street + 0.006, 0.037, 64, 0.159), d.stone, Y)
  for (let i = 0; i < 8; i++) {
    const q = -28 + i * 8
    g.sheet(tile.grating, 0x767c7b, level(q, street + 0.009, -0.191, 7.94, 0.271), Y)
    box(p.dark, q, street + 0.033, -0.401, 1.913, 0.061, 0.107)
    box(ice ? d.light : d.trim, q, street + 0.062, -0.401, 1.788, 0.021, 0.061)
  }
  for (let i = 0; i < 16; i++) {
    const q = -30 + i * 4
    t.face(level(q, walk + 0.007, -6.364, 0.031, 2.755), d.deck, Y)
    t.face(level(q, street + 0.004, 2.373, 0.052, 3.915), p.rib, Y)
  }
}
