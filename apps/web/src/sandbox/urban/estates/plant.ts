import { tile } from '../../port/kit'
import { isStores, rollingDock } from '../../citykit/fitout/quayDock'
import { formedTube } from '../../port/metalwork'
import { sorter } from './tenants/depot'
import { label, legend } from '../../port/legends'
import { type V, X, Y, Z } from '../../vessel/geometry'
import {
  type Room,
  sides,
  pane,
  pewter,
  brass,
  seal,
  latch,
  saffron,
  ivory,
  oxide,
  warm,
} from './returns'

// The transfer gates use a rolling curtain inside two boxed guides.
// The curb guards stand off the guides to leave a clear opening.
export function loading(b: Room) {
  if (isStores(b)) return rollingDock(b)
  const { d, z, w, x, sill, cap, band } = b
  const { p, t, g, box, fine, ice } = d
  const y = cap - 1.186
  const k = z + 0.739
  const gate = Math.min(9.831, w - 2.124)
  const drum = z + 0.463
  box(p.frame, x, y, drum, gate + 1.233, 0.574, 0.993)
  for (const s of sides) {
    const u = x + s * (gate * 0.5 + 0.213)
    box(p.rib, u, y * 0.5 + 0.031, z + 0.218, 0.474, y - 0.011, 0.809)
    if (!fine) continue
    box(p.dark, u, y * 0.5, z + 0.637, 0.371, y - 0.341, 0.143)
    box(band, u, 1.131, z + 0.721, 0.103, 1.387, 0.071)
    const q = k + 0.724
    box(p.frame, u, 0.147, q, 0.672, 0.237, 0.694)
    t.pipe(p.flank, [u, 0.147, q], [u, 1.256, q], 0.192, 9, 0.152)
    for (const j of [0.419, 0.841, 1.191])
      t.pipe(saffron, [u, j, q], [u, j + 0.136, q], 0.219, 9, 0.191)
    t.pipe(seal, [u, 1.27, q], [u, 1.403, q], 0.166, 9, 0.14)
    const n = u + s * 0.604
    if (w > gate + 2.41) {
      box(pewter, n, 1.461, z + 0.457, 0.741, 1.113, 1.213)
      box(seal, n, 1.597, z + 1.106, 0.651, 0.561, 0.156)
      legend(t, label.cargo, [n, 1.688, z + 1.193], 0.514, 0.133, 0.193)
      for (const i of sides)
        t.pipe(
          i > 0 ? (ice ? p.trim : oxide) : ivory,
          [n + i * 0.136, 1.468, z + 1.154],
          [n + i * 0.136, 1.468, z + 1.23],
          0.063,
          7,
        )
    }
  }
  if (b.opening) sorter(b, gate, y)
  if (!fine) {
    d.lens(warm, x, y - 0.121, z + 0.969, gate - 0.728, 0.147)
    return
  }
  t.pipe(
    pewter,
    [x - gate * 0.5, y - 0.213, z + 0.689],
    [x + gate * 0.5, y - 0.213, z + 0.689],
    0.273,
    9,
  )
  box(p.dark, x, y - 0.192, z + 0.917, gate - 0.272, 0.292, 0.254)
  d.lens(warm, x, y - 0.211, z + 1.052, gate - 0.651, 0.076)
  if (b.opening) return
  const n = Math.round((y - 0.37) / 0.21)
  const dy = (y - 0.386) / n
  for (let i = 0; i < n; i++) {
    const q = sill + (i + 0.5) * dy
    box(
      i === 1 ? band : i === n - 4 ? p.dark : p.flank,
      x,
      q,
      z + 0.132,
      gate + 0.041,
      dy - 0.022,
      0.296,
    )
    if (i === n - 4) {
      for (const s of sides)
        box(p.glass, x + s * gate * 0.239, q, z + 0.291, gate * 0.391, dy - 0.051, 0.063)
    }
  }
  const h = y * 0.61
  box(band, x, h, z + 0.271, 3.335, 0.927, 0.236)
  legend(t, label.cargo, [x, h, z + 0.396], 2.941, 0.734, 0.181)
  box(seal, x, 0.139, z + 0.211, gate + 0.123, 0.221, 0.432)
  g.sheet(
    tile.checker,
    0xcdac74,
    pane(x - gate * 0.5 + 0.132, x + gate * 0.5 - 0.132, 0.281, 0.498, z + 0.288),
    Z,
  )
  if (w < gate + 4.9) return
  for (const s of sides) {
    const a = gate * 0.5 + 1.376,
      c = w * 0.5 - 0.18
    const u = x + s * (a + c) * 0.5
    box(p.frame, u, y * 0.5, z + 0.079, c - a + 0.134, y - 0.131, 0.228)
    g.sheet(
      tile.vent,
      0xb8b4ad,
      pane(u - (c - a) * 0.5, u + (c - a) * 0.5, 0.29, y - 0.272, z + 0.201),
      Z,
    )
    box(band, u, 1.227, z + 0.208, c - a + 0.231, 0.183, 0.267)
  }
}

function intake(b: Room, x: number, y: number, r: number) {
  const { d, z } = b
  const { t, p, box } = d
  const q = z + 0.578
  const at: V = [x, y, q]
  if (!d.fine) {
    t.turn(
      p.rib,
      at,
      [
        [0, r],
        [0.19, r * 0.921],
        [0.19, r * 0.798],
      ],
      10,
      [Z, X, Y],
    )
    t.turn(
      seal,
      at,
      [
        [0.038, r * 0.88],
        [0.038, 0],
      ],
      10,
      [Z, X, Y],
    )
    t.turn(
      pewter,
      at,
      [
        [0.052, r * 0.28],
        [0.182, 0],
      ],
      8,
      [Z, X, Y],
    )
    for (let k = 0; k < 8; k++) {
      const angle = (Math.PI * k) / 4
      const point = (a: number, u: number): V => [
        x + r * u * Math.cos(angle + a),
        y + r * u * Math.sin(angle + a),
        q + 0.099,
      ]
      t.face(
        [point(0, 0.19), point(0.34, 0.84), point(0.754, 0.807), point(0.43, 0.194)],
        p.flank,
        Z,
      )
    }
    return
  }
  box(seal, x, y, z + 0.342, r * 2 + 0.219, r * 2 + 0.212, 0.51)
  t.turn(
    p.rib,
    at,
    [
      [-0.156, r],
      [0.129, r],
      [0.227, r * 0.921],
      [0.205, r * 0.861],
      [0.086, r * 0.821],
      [0.005, r * 0.825],
    ],
    14,
    [Z, X, Y],
  )
  t.turn(
    pewter,
    at,
    [
      [0.009, r * 0.26],
      [0.115, r * 0.204],
      [0.189, 0],
    ],
    10,
    [Z, X, Y],
  )
  const v = (a: number, k: number, h: number): V => [
    x + r * k * Math.cos(a),
    y + r * k * Math.sin(a),
    q + h,
  ]
  for (let i = 0; i < 8; i++) {
    const a = (Math.PI * i) / 4
    t.face(
      [
        v(a, 0.211, 0.071),
        v(a + 0.344, 0.851, 0.042),
        v(a + 0.712, 0.836, 0.122),
        v(a + 0.471, 0.172, 0.126),
      ],
      p.flank,
      Z,
    )
  }
  for (let j = -2; j <= 2; j++) {
    const k = j * r * 0.303
    t.beam(
      latch,
      [x + k, y - r * 0.891, q + 0.223],
      [x + k, y + r * 0.891, q + 0.223],
      0.041,
      0.062,
    )
  }
}

// The hot return is isolated from the intake louvers. Each change of
// direction and the short return into the wall gets a real bend.
export function exchanger(b: Room) {
  const { d, z, w, x, l, r, cap, band } = b
  const { p, t, box, ice, fine } = d
  const h = cap - 1.321
  const u = x - w * 0.191
  const width = w * 0.486
  box(p.frame, u, h * 0.5 + 0.038, z + 0.242, width, h + 0.024, 0.714)
  box(p.dark, x, h - 0.139, z + 0.352, w - 0.631, 0.448, 0.984)
  const radius = Math.min(1.157, width * 0.423, h * 0.329)
  intake(b, u, h * 0.544, radius)
  box(p.rib, u, 0.424, z + 0.628, width - 0.217, 0.426, 0.127)
  legend(t, label.regulator, [u, 0.424, z + 0.698], 1.373, 0.331, 0.145)
  if (!fine) {
    // Carry the duct, inspection cabinet and guard across the LOD swap.
    // This drawing is often seen at arm's length on a deep tower block.
    const v = z + 1.061,
      q = x + w * 0.139
    t.beam(brass, [l + 0.384, h, v], [r - 0.813, h, v], 0.262)
    t.beam(p.frame, [l + 0.469, h, z + 0.051], [l + 0.469, h, v + 0.078], 0.311)
    t.beam(brass, [r - 0.918, h - 0.112, v], [r - 0.918, 0.564, v], 0.254)
    t.beam(pewter, [r - 0.918, 0.627, z], [r - 0.918, 0.627, v + 0.096], 0.268)
    box(p.rib, q, 1.748, z + 0.334, 1.434, 2.758, 0.881)
    d.flat(p.frame, q, 1.972, z + 0.786, 1.311, 1.822)
    d.lens(warm, q, 2.363, z + 0.795, 0.917, 0.136)
    const rail = z + 1.827
    t.beam(p.frame, [l + 0.384, 0.928, rail], [r - 0.378, 0.928, rail], 0.126, 0.121)
    for (const end of [l + 0.384, q, r - 0.378]) box(p.frame, end, 0.507, rail, 0.166, 0.971, 0.168)
    return
  }
  for (const s of sides) {
    const y = h + s * 0.097,
      v = z + (s < 0 ? 0.871 : 1.242)
    const end = s > 0 ? r - 0.572 : r - 1.21
    const p0 = l + 0.384
    formedTube(
      t,
      s > 0 ? (ice ? band : brass) : pewter,
      [
        [p0, y, z + 0.287],
        [p0, y, v],
        [end, y, v],
        [end, 0.638, v],
        [end, 0.638, z - 0.051],
      ],
      0.132,
      0.243,
      6,
    )
    for (let j = 0; j < 3; j++) {
      const a = 0.821 + ((h - 1.327) * j) / 2
      box(p.frame, end, a, (z + v) * 0.5, 0.337, 0.119, v - z + 0.458)
      t.pipe(seal, [end, a - 0.109, v], [end, a + 0.099, v], 0.174, 6)
      if (j === 1) t.pipe(band, [end, a + 0.041, v], [end, a + 0.107, v], 0.189, 6)
    }
  }
  const control = x + w * 0.139
  box(p.rib, control, 1.748, z + 0.334, 1.434, 2.758, 0.881)
  box(p.frame, control, 1.972, z + 0.753, 1.311, 1.822, 0.201)
  legend(t, label.warning, [control, 2.482, z + 0.862], 1.136, 0.29, 0.199)
  box(seal, control, 1.855, z + 0.856, 1.061, 0.753, 0.11)
  for (let i = 0; i < 5; i++) {
    b.d.flat(i === 3 ? saffron : p.rib, control, 1.611 + i * 0.12, z + 0.919, 0.794, 0.052)
  }
  box(oxide, control, 1.258, z + 0.831, 0.948, 0.156, 0.161)
  const at = z + 1.827
  const a = l + 0.384,
    c = r - 0.378
  t.beam(p.frame, [a, 0.928, at], [c, 0.928, at], 0.126, 0.121)
  t.beam(band, [a, 0.406, at], [c, 0.406, at], 0.188, 0.091)
  for (const q of [a, control, c]) {
    box(p.frame, q, 0.551, at, 0.153, 1.064, 0.171)
    box(pewter, q, 0.093, at, 0.413, 0.137, 0.375)
  }
}
