import { formedTube, metal } from '../../../port/metalwork'
import { type V, type Coating, Y, unit } from '../../../vessel/geometry'
import {
  type Deck,
  ends,
  copper,
  stainless,
  wood,
  ferrule,
  porcelain,
  seal,
  vestibule,
} from './deck'
import { batten, seam } from './fixtures'

// The pool is not scaled to fill the roof. The club has three lanes of
// regulation training length. Neighbourhood houses have a short bath
// and a leeward court. Length, breadth, return mitre and plant end.
const sections: Record<string, [number, number, number, number]> = {
  Sundial: [12.5, 6.4, 1.72, -2.013],
  Courriers: [25, 7.5, 0.183, -1.75],
  Lockside: [18, 8, 1.304, -2.005],
  'The Exchange': [16, 6.1, 0.963, 1.668],
  Crosswinds: [17, 7.8, 2.334, -1.927],
}
const porcelainBlue = metal.ceramic(0x597a83)
const gold = metal.enamel(0xd7873c)
const film = metal.glass(0x488086)
const marine = metal.glass(0x25555d)
const shadow = metal.grit(0x444743)
const mat = metal.grit(0x92735a)
const grate = metal.grate(0x515655)

// The feed is the only disturbance in these small sheltered baths.
// Radiate rings from its actual impact point. The edge vertices are
// shared with the coping and the swell damps out before the far end.
function surge(d: Deck, perimeter: V[], x: number, z: number, water: Coating) {
  const { t, P, s } = d
  const mid = P(x, 0.731, z)
  const last = s.near ? 9 : 4
  const up: V = [0, 1, 0]
  let pts: V[] = [],
    normals: V[] = []
  const rim: V[] = []
  for (let i = 0; i < perimeter.length; i++) {
    const a = perimeter[i],
      b = perimeter[(i + 1) % perimeter.length]
    rim.push(a)
    if (s.near) rim.push([(a[0] + b[0]) / 2, a[1], (a[2] + b[2]) / 2])
  }
  for (let j = 1; j <= last; j++) {
    const ns: V[] = []
    const next: V[] = rim.map((r): V => {
      const u = r[0] - mid[0],
        v = r[2] - mid[2],
        span = Math.hypot(u, v)
      const radius =
        j === last ? span : (span * 0.86 * j) / last / (1 + (span / 2) * (1 - j / last))
      const h = 0.014 * Math.exp(-0.62 * radius)
      const k = h * Math.sin(8.17 * radius)
      const slope = 0.62 * k - 8.17 * h * Math.cos(8.17 * radius)
      ns.push(unit([(slope * u) / span, 1, (slope * v) / span]))
      return j === last
        ? r
        : [mid[0] + (radius * u) / span, mid[1] + k, mid[2] + (radius * v) / span]
    })
    for (let i = 0; i < next.length; i++) {
      const k = (i + 1) % next.length
      if (j === 1) t.face([mid, next[i], next[k]], water, Y, [up, ns[i], ns[k]])
      else {
        t.face([pts[i], next[i], next[k]], water, Y, [normals[i], ns[i], ns[k]])
        t.face([pts[i], next[k], pts[k]], water, Y, [normals[i], ns[k], normals[k]])
      }
    }
    pts = next
    normals = ns
  }
}

function basin(d: Deck, x: number, z: number, l: number, w: number, cut: number, club: boolean) {
  const { s, P, t, n } = d
  const ring = (over: number, y: number) => {
    const a = l + over,
      b = w + over,
      k = cut + over * (2 - Math.SQRT2)
    return [
      [-a + k, b],
      [a - k, b],
      [a, b - k],
      [a, k - b],
      [a - k, -b],
      [k - a, -b],
      [-a, k - b],
      [-a, b - k],
    ].map(([u, v]) => P(x + u, y, z + v))
  }
  const water = ring(0, 0.731)
  const color = s.hot ? metal.glass(0x326066) : metal.glass(0x355968)
  if (s.lod && !club && !s.cold) surge(d, water, x + Math.sign(-x) * (l - 0.764), z, color)
  else t.face(water, color, Y)
  const outward = [
    [0, 1],
    [1, 1],
    [1, 0],
    [1, -1],
    [0, -1],
    [-1, -1],
    [-1, 0],
    [-1, 1],
  ]
  let old = water
  const course = (m: Coating, w: number, h: number, direction = 0) => {
    const lip = ring(w, h)
    for (let i = 0; i < lip.length; i++) {
      const j = (i + 1) % lip.length,
        [u, v] = outward[i]
      t.face(
        [old[i], old[j], lip[j], lip[i]],
        m,
        direction ? n(direction * u, 0, direction * v) : Y,
      )
    }
    old = lip
  }
  // The water laps against the downturned side of the porcelain
  // coping. The annular overflow has its own shadowed reveal.
  course(porcelainBlue, 0, 0.886, -1)
  if (s.lod) {
    course(porcelain, 0.297, 0.886)
    course(seal, 0.316, 0.846)
    course(grate, 0.528, 0.846)
    course(stainless, 0.542, 0.89)
  }
  course(s.hot ? mat : s.concrete, 1.338, 0.89)
  course(s.p.rib, 1.365, 0.843)
  course(s.core, 1.365, -0.023, 1)
  if (!s.lod) return
  if (club) {
    // Flush lane ends and ropes held against each end wall.
    for (const j of [-1, 0, 1]) {
      const r = z + (w * j * 2) / 3
      d.panel(marine, x, 0.738, r, 2 * l - 1.483, 0.219)
      for (const k of ends) {
        d.panel(marine, x + k * (l - 0.714), 0.741, r, 0.115, 1.117)
        d.panel(porcelainBlue, x + k * (l + 0.891), 0.898, r, 0.541, 0.081)
      }
    }
    for (const k of ends) {
      const r = z + (k * w) / 3
      d.edge(stainless, x, 2 * l + 0.024, r, 0.768, 0.044)
      for (const j of ends) d.edge(gold, x + j * (l - 1.741), 3.34, r, 0.788, 0.091)
      if (s.near) {
        for (let i = -12; i <= 12; i++) {
          const u = x + 0.683 * i
          t.pipe(
            i % 4 === 0 ? gold : porcelain,
            P(u - 0.226, 0.769, r),
            P(u + 0.226, 0.769, r),
            0.062,
            6,
          )
        }
      }
    }
  }
  for (const k of ends) {
    const length = 2 * (l - cut)
    const end = z + k * (w + 1.374)
    d.edge(ferrule, x, length + 0.119, end, 0.763, 0.073)
    if (s.near) {
      const count = Math.ceil(length / 1.146)
      for (let i = 0; i < count; i++) {
        const u = x + ((i + 0.5) / count - 0.5) * length
        d.panel(stainless, u, 0.853, z + k * (w + 0.427), 0.045, 0.192)
      }
    }
  }
}

function steps(d: Deck, x: number, z: number) {
  const { s, P, t, block } = d
  for (let i = 0; i < 4; i++) {
    const height = 0.178 * (4 - i)
    const a = z + 1.366 + 0.311 * (i + 0.5)
    block(s.concrete, x, height * 0.5, a, 2.443, height, 0.305)
    if (s.near) block(seal, x, height + 0.007, a + 0.081, 2.21, 0.025, 0.072)
  }
  for (const k of ends) {
    const u = x + k * 1.065
    const nose = s.cold ? 1.543 : 0.929,
      start = s.cold ? 0.679 : 0.843
    const trail = [
      P(u, start, z + nose),
      P(u, 1.857, z + nose),
      P(u, 1.857, z + nose + 0.365),
      P(u, 0.956, z + 2.999),
      P(u, 0.014, z + 2.999),
    ]
    if (s.near) {
      formedTube(t, ferrule, trail, 0.045, 0.171, 8)
      d.pipe(stainless, u, 0, z + nose, start, start + 0.131, 0.113)
      d.pipe(stainless, u, 0, z + 2.999, -0.018, 0.091, 0.124)
    } else for (let i = 1; i < trail.length; i++) t.beam(ferrule, trail[i - 1], trail[i], 0.079)
  }
  d.panel(grate, x, 0.018, z + 2.868, 2.026, 0.151)
}

// Pump room sits over the return end. A cresting wall projects
// above the water, with a shallow slot below the bronze outlet.
function cascade(d: Deck, x: number, z: number, side: number, high: boolean) {
  const { s, block, P, press, t } = d
  const h = high ? 2.934 : 2.355
  const c = x + side * 1.853
  const u = x + side * 0.739
  const jacket = s.hot ? copper : porcelain
  block(s.core, c, h * 0.5 - 0.026, z, 0.91, h + 0.052, 2.188)
  press(
    u - 0.424,
    u + 0.424,
    [
      [z - 0.942, 0.836],
      [z - 0.942, h - 0.316],
      [z - 0.552, h],
      [z + 0.639, h],
      [z + 0.941, h - 0.273],
      [z + 0.941, 0.836],
    ],
    [s.p.frame, s.p.rib, jacket, s.p.rib, s.p.frame],
    jacket,
  )
  const throat = x + side * 0.818
  block(s.p.flank, throat, h - 0.199, z, 2.342, 0.318, 1.31)
  if (!s.lod) return
  block(stainless, x - side * 0.291, h - 0.312, z, 0.277, 0.183, 1.211)
  block(seal, x - side * 0.308, h - 0.402, z, 0.123, 0.073, 0.979)
  const drop = h - 0.414 - 0.715,
    count = s.near ? 8 : 3
  const jet = (j: number, k: number, inset = 0) => {
    const u = j / count
    return P(
      x - side * (0.337 + 0.427 * u - inset),
      h - 0.414 - drop * u * u - inset,
      z + k * (0.452 + 0.136 * u),
    )
  }
  for (let i = 0; i < count; i++) {
    t.face([jet(i, -1), jet(i, 1), jet(i + 1, 1), jet(i + 1, -1)], film, d.n(-side, 0.24, 0))
    t.face(
      [jet(i, -1, 0.029), jet(i, 1, 0.029), jet(i + 1, 1, 0.029), jet(i + 1, -1, 0.029)],
      marine,
      d.n(side, -0.24, 0),
    )
    for (const k of ends)
      t.face([jet(i, k), jet(i, k, 0.029), jet(i + 1, k, 0.029), jet(i + 1, k)], film, d.n(0, 0, k))
  }
  if (!s.near) return
  for (const k of ends) {
    const v = z + k * 0.768,
      pipe = c + side * 0.548
    formedTube(
      t,
      ferrule,
      [P(pipe, -0.031, v), P(pipe, h - 0.426, v), P(u, h - 0.426, v)],
      0.112,
      0.268,
      8,
    )
    for (const y of [0.627, 1.481]) block(s.p.rib, c + side * 0.532, y, v, 0.394, 0.087, 0.342)
  }
}

// Ice districts keep the pool in a sealed, heated hall. Its insulated
// vault lands on the dry return outside the wet edge. A separate door
// bay lines up with the top tread, leaving the stair clear.
function vault(d: Deck, x: number, z: number, l: number, w: number, entry: number) {
  const { s, press, t, P, block, h } = d
  const back = z - w - 1.226,
    front = z + w + 1.227
  const left = x - l - 1.216,
    right = x + l + 1.216
  const high = h - 0.106
  press(
    left,
    right,
    [
      [back, 2.929],
      [back, 3.212],
      [z - 1.774, high],
      [z + 1.351, high],
      [front, 3.117],
      [front, 2.929],
    ],
    [s.p.flank, s.p.shell, film, s.p.rib, s.p.frame],
    s.p.flank,
  )
  block(s.p.frame, x, 1.419, back, right - left, 3.047, 0.212)
  for (const k of ends) {
    const a = k < 0 ? left : right
    block(marine, a, 1.472, z, 0.146, 2.971, front - back - 0.089)
    const l = k < 0 ? left : entry + 1.056,
      r = k < 0 ? entry - 1.056 : right
    block(marine, (l + r) / 2, 1.455, front, r - l, 2.971, 0.178)
  }
  block(seal, entry, 1.891, front, 2.15, 2.11, 0.162)
  if (!s.lod) return
  for (const k of ends) block(film, entry + k * 0.489, 1.895, front + 0.072, 0.91, 1.937, 0.076)
  const n = Math.ceil((right - left) / 4.522)
  for (let i = 0; i <= n; i++) {
    const u = left + 0.127 + ((right - left - 0.254) * i) / n
    seam(t, P, stainless, u, back, 3.204, z - 1.774, high - 0.008)
    seam(t, P, stainless, u, z - 1.774, high - 0.008, z + 1.351, high - 0.008)
    seam(t, P, stainless, u, z + 1.351, high - 0.008, front, 3.109)
    if (Math.abs(u - entry) > 1.137) block(s.p.flank, u, 1.497, front, 0.179, 3.042, 0.243)
  }
  block(s.p.frame, entry, 3.029, front + 0.463, 2.577, 0.194, 1.228)
  batten(t, P, entry, 2.933, front + 0.786, 1.662, false, s.near)
}

function rest(d: Deck, x: number, z: number, len: number, club: boolean) {
  const { s, press, block, t, P, edge } = d
  const l = x - len * 0.5,
    r = x + len * 0.5
  const rise = d.h - 0.285
  const shade = s.cold ? s.p.shell : s.hot ? mat : porcelain
  press(
    l,
    r,
    [
      [z - 1.321, rise - 0.145],
      [z - 1.321, rise],
      [z + 0.824, rise - 0.483],
      [z + 1.007, rise - 0.719],
      [z + 0.979, rise - 0.786],
    ],
    [s.p.rib, shade, stainless, seal],
    s.p.frame,
  )
  const n = Math.ceil(len / 5.066)
  const pitch = (len - 0.674) / n
  for (let i = 0; i <= n; i++) {
    const q = l + 0.337 + i * pitch
    t.beam(s.p.frame, P(q, -0.046, z + 0.619), P(q, rise - 0.481, z + 0.417), 0.184, 0.212)
    if (!s.lod) continue
    block(stainless, q, 0.11, z + 0.62, 0.395, 0.291, 0.377)
    t.beam(s.p.rib, P(q, rise - 1.061, z + 0.493), P(q, rise - 0.262, z - 0.786), 0.135, 0.161)
    if (i < n) {
      const m = q + pitch * 0.5
      d.seat(m, z + 0.151, Math.min(pitch - 0.491, 3.37), -1)
      if (club || s.cold)
        block(marine, m, (rise - 0.623) * 0.5, z + 0.899, pitch - 0.021, rise - 0.561, 0.101)
      block(s.p.frame, m, rise - 0.375, z - 0.666, 1.882, 0.176, 0.419)
      batten(t, P, m, rise - 0.458, z - 0.666, 1.589, false, s.near)
    }
  }
  if (s.lod) {
    edge(copper, x, len + 0.093, z - 1.318, rise - 0.056, 0.173)
    edge(s.p.frame, x, len + 0.077, z + 1, rise - 0.722, 0.165)
  }
}

export function bath(d: Deck) {
  const { s, a, b } = d
  const [length, width, cut, x] = sections[s.lease.name] ?? [10, 5, 0.626, 0]
  const club = s.lease.name === 'Courriers'
  const l = length / 2,
    w = width / 2,
    z = -b * 0.296
  const entry = x - 0.343 * l
  basin(d, x, z, l, w, cut, club)
  if (s.cold) vault(d, x, z, l, w, entry)
  else if (!club)
    cascade(
      d,
      x + Math.sign(-x) * l,
      z,
      Math.sign(-x),
      s.lease.name === 'Lockside' || s.lease.name === 'Sundial',
    )
  if (s.lod) steps(d, entry, z + w)
  const room = b - 1.899
  const start = a * 0.433
  vestibule(d, start, room)
  const len = Math.min(a * 1.073, club ? 18.715 : 11.91)
  const tx = -a + 0.594 + len * 0.5
  rest(d, tx, room, len, club)
  d.floor(s.hot ? wood : shadow, tx, 0.031, room, len + 0.251, 2.319)
  if (!s.lod || !club) return
  // Starting blocks line up with the three training lanes.
  for (const k of [-1, 0, 1]) {
    const u = x + l + 0.659,
      v = z + k * 2.5
    d.block(s.p.rib, u, 1.112, v, 0.416, 0.543, 0.489)
    d.block(k ? porcelainBlue : gold, u - 0.136, 1.417, v, 0.864, 0.112, 0.735)
    if (s.near)
      for (const j of ends) d.block(ferrule, u - 0.137, 1.476, v + j * 0.27, 0.673, 0.025, 0.058)
  }
}
