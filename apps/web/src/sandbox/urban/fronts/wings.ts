import { millWindow, millCoating } from '../../citykit/fitout/rigWorks'
import { occupied } from '../../citykit/stackskin/rooms'
import { coping } from './eaves'
import { horizonCourt } from '../../citykit/fitout/horizonCourt'
import { tile } from '../../port/kit'
import { type Coating, type V, Y } from '../../vessel/geometry'
import type { Course, Skin } from './plans'
import { type Site, down, blend, nickel } from './site'

const sheets: Record<Skin, number> = {
  home: tile.windows,
  sun: tile.glazing,
  hotel: tile.offices,
  link: tile.ribbon,
  store: tile.cladding,
  stage: tile.rib,
  shaft: tile.vent,
  mill: tile.ribbon,
  office: tile.offices,
}

// The lower and upper rails share the same endpoints in plan.
function facade(b: Site, skin: Skin, a: V, d: V, c: V, e: V, index: number) {
  const { g, p, t, mid, fine, shade, slab, woodwork, light } = b
  const dx = d[0] - a[0],
    dz = d[2] - a[2],
    w = Math.hypot(dx, dz)
  const h = c[1] - a[1],
    nx = -dz / w,
    nz = dx / w
  const out: V = [nx, 0, nz],
    across: V = [nz, 0, -nx],
    inward: V = [-nz, 0, nx]
  const home = skin === 'home' || skin === 'hotel',
    link = skin === 'link'
  const plant = skin === 'shaft' || skin === 'store',
    fly = skin === 'stage',
    mill = skin === 'mill'
  const long = nz > 0.62 || index === 0,
    publicRoom = skin === 'sun' || skin === 'office'
  const cover = home ? slab : link ? p.frame : plant ? p.rib : fly ? b.ink : mill ? millCoating(b, false) : p.shell
  const belt = home ? b.ink : link ? nickel : fly ? p.dark : mill ? millCoating(b, true) : plant ? shade : p.frame
  const key = sheets[skin]
  const room = home || publicRoom
    ? occupied(g, b.ice ? 'ice' : b.dry ? 'badlands' : 'alpine', fine ? 2 : mid ? 1 : 0,
        b.id, skin === 'hotel' ? 'hotel' : home ? 'housing' : 'office')
    : g
  if (!mid) {
    if (index === 4 || w < 4.5) t.face([e, c, d, a], cover, out)
    else if (mill) millWindow(b, [e, c, d, a], out, 0, index)
    else room.sheet(key, 0xd3d4ca, [e, c, d, a], out)
    return
  }
  const at = (x: number, y: number, distance = 0): V => {
    const q = blend(blend(a, d, x / w), blend(e, c, x / w), y / h)
    q[0] += distance * nx
    q[2] += distance * nz
    return q
  }
  const panel = (l: number, r: number, lo: number, hi: number, z: number): V[] => [
    at(l, hi, z),
    at(r, hi, z),
    at(r, lo, z),
    at(l, lo, z),
  ]
  const flat = (m: Coating, l: number, r: number, lo: number, hi: number, z: number) =>
    t.face(panel(l, r, lo, hi, z), m, out)
  const ledge = (m: Coating, l: number, r: number, y: number, from: number, to: number, n: V) =>
    t.face([at(l, y, from), at(l, y, to), at(r, y, to), at(r, y, from)], m, n)
  const jamb = (m: Coating, x: number, lo: number, hi: number, from: number, to: number, n: V) =>
    t.face([at(x, lo, from), at(x, lo, to), at(x, hi, to), at(x, hi, from)], m, n)
  const band = (
    m: Coating,
    l: number,
    r: number,
    y: number,
    height: number,
    back: number,
    lip: number,
  ) => {
    flat(m, l, r, y, y + height, lip)
    ledge(shade, l, r, y, back, lip, down)
    ledge(b.floor, l, r, y + height, back, lip, Y)
  }
  const rib = (
    m: Coating,
    x: number,
    size: number,
    low: number,
    high: number,
    z: number,
    d: number,
  ) => {
    const l = x - size * 0.5,
      r = x + size * 0.5
    flat(m, l, r, low, high, d)
    jamb(shade, l, low, high, z, d, inward)
    jamb(m, r, low, high, z, d, across)
  }
  if (index === 4 || w < 4.6) {
    flat(index === 4 ? belt : cover, 0, w, 0, h, 0)
    if (fine) {
      const m = w * 0.183
      flat(p.dark, m, m + 0.483, 0.513, h - 0.684, 0.023)
      flat(p.trim, m + 0.057, m + 0.123, 0.774, h - 0.826, 0.039)
    }
    return
  }
  const front = long && w > 9
  const deep = Math.min(
    w * 0.119,
    front ? (home ? 1.766 : link ? 0.741 : b.dry ? 1.433 : 1.112) : 0.633,
  )
  const opening = plant ? 0.246 : fly ? 0.164 : link ? 0.044 : home ? 0.128 : 0.073
  const l = Math.max(deep + 0.032, w * opening),
    r = w - Math.max(deep + 0.043, w * (plant ? 0.207 : 0.051))
  const low = Math.min(
    h * 0.173,
    link ? 0.714 : plant ? 1.883 : home ? 1.272 : publicRoom ? 0.977 : mill ? 1.491 : 1.144,
  )
  const high = h - Math.min(h * 0.217, home ? 0.972 : link ? 0.624 : mill ? 1.864 : 1.27)
  const z = -deep
  flat(cover, 0, l, 0, h, 0)
  flat(plant ? shade : cover, r, w, 0, h, 0)
  flat(belt, l, r, 0, low, 0)
  flat(cover, l, r, high, h, 0)
  jamb(shade, l, low, high, z, 0, across)
  jamb(p.rib, r, low, high, z, 0, inward)
  ledge(b.floor, l, r, low, z, 0, Y)
  ledge(shade, l, r, high, z, 0, down)
  if (mill) {
    millWindow(b, panel(l, r, low, high, z), out, deep, index)
    return
  }
  room.sheet(key, plant ? 0xbab6aa : 0xe3e1da, panel(l, r, low, high, z), out)
  const L = r - l,
    H = high - low
  const count = Math.max(1, Math.round(H / (home ? 3.58 : plant ? 5.19 : 4.07)))
  const rise = H / count
  if (plant || fly) {
    const n = Math.min(6, Math.max(1, Math.ceil(L / (fly ? 5.848 : 8.12))))
    for (let j = 1; j < n; j++) rib(p.rib, l + (j * L) / n, 0.391, low, high, z + 0.018, -0.031)
    for (let j = 1; j < count; j += fine ? 1 : 2) {
      const y = low + j * rise - 0.207
      band(fly ? p.frame : cover, l, r, y, 0.334, z + 0.012, -0.197)
    }
    if (front || fine) {
      const a = l * 0.291
      rib(p.frame, a, 0.437, 0.08, h - 0.34, -0.079, 0.141)
      flat(fly ? b.light : p.trim, a - 0.102, a + 0.107, 0.786, h - 0.925, 0.167)
    }
  } else if (link) {
    const n = Math.max(1, Math.round(L / 7.3))
    if (front || fine) {
      for (let j = 0; j < n; j++) {
        const a = l + 0.207 + (j * (L - 0.414)) / n,
          q = a + (L - 0.414) / n
        const top = j % 2 ? low + 0.037 : high - 0.037,
          bottom = j % 2 ? high - 0.037 : low + 0.037
        t.beam(
          p.rib,
          at(a, bottom, -0.236),
          at(q, top, -0.236),
          0.291,
          j % 2 ? 0.354 : 0.327,
        )
        if (fine) {
          const x = at(a, bottom, -0.062),
            y = at(q, top, -0.062)
          t.beam(nickel, blend(x, y, 0.021), blend(x, y, 0.979), 0.073, 0.071)
        }
      }
      if (fine)
        for (let k = 1; k < n; k++) rib(cover, l + (k * L) / n, 0.184, low, high, z + 0.032, -0.346)
    }
  } else {
    const pitch = Math.max(1, Math.ceil(L / (home ? 10.137 : 7.467)))
    if (b.id === 2 && a[1] >= 27 && (index === 0 || index === 1))
      horizonCourt(b, a, out, w, l, r, a[1] + low, rise, count, pitch, z, a[1] + h)
    const frontDeck = home && front
    for (let j = 1; j < count; j++) {
      const y = low + rise * j
      if (!fine && !front && j % 2 === 0) continue
      const terrace = frontDeck && (j % 2 === 1 || b.ice)
      const top = terrace ? -0.031 : -0.217
      band(
        terrace ? slab : b.ice ? p.rib : b.dry ? woodwork : p.flank,
        l,
        r,
        y - 0.172,
        0.323,
        z + 0.017,
        top,
      )
      if (terrace && fine && rise > 2.15) {
        const rail = b.ice ? p.glass : woodwork
        const start = l + 0.16,
          stop = r - 0.17
        for (let k = 0; k < pitch; k++) {
          const a = start + ((stop - start) * k) / pitch,
            q = start + ((stop - start) * (k + 1)) / pitch
          flat(rail, a + 0.072, q - 0.077, y + 0.183, y + (b.ice ? 1.338 : 0.729), -0.129)
          t.beam(p.frame, at(a, y + 0.117, -0.161), at(a, y + 1.228, -0.161), 0.082)
        }
        t.beam(nickel, at(start, y + 1.193, -0.139), at(stop, y + 1.193, -0.139), 0.081)
        if (!b.ice && j % 4 === 1)
          flat(b.ink, l + 0.132, l + Math.min(3.8, L * 0.508), y + 0.197, y + 0.841, -0.099)
      }
    }
    for (let k = 1; k < pitch; k++) {
      const x = l + (L * k) / pitch,
        d = publicRoom ? -0.141 : -0.326
      rib(k % 2 ? cover : b.p.flank, x, k % 2 ? 0.312 : 0.191, low, high, z + 0.013, d)
      if (fine && b.dry && front) rib(woodwork, x + 0.586, 0.124, low, high, z + 0.041, d - 0.142)
    }
    if (fine && L > 4.5) {
      const n = Math.max(2, Math.round(L / 2.935))
      for (let i = 1; i < n; i++) {
        if ((i * pitch) % n === 0) continue
        rib(p.frame, l + (i * L) / n, 0.073, low, high, z + 0.013, z + 0.163)
      }
      if (front) flat(light, l + 0.232, r - 0.217, high - 0.094, high, -0.118)
    }
  }
  if (fine) {
    flat(cover, l, r, low + 0.011, low + 0.086, -0.081)
    const crease = 0.347 * Math.min(1, h * 0.24)
    flat(shade, 0.19, w - 0.19, h - crease - 0.127, h - crease, 0.016)
    if (h > 9) flat(nickel, l * 0.341, l * 0.341 + 0.098, 0.891, h - 0.776, 0.029)
  }
}


// These covered walks span a low wing. Transfer legs stand just outside
// the planters, drying racks and public seats on its deck. The two end-
// supported trusses at Treadle and Weir span between full height cores.
const piers: Record<number, [number, number, number[]]> = {
  5: [19, 13.33, [-22, -3, 16]],
  6: [19, 14.97, [-14, 16]],
  7: [15, 12, [25.5]],
  10: [22, 9.32, [-22.9, -6.6]],
  11: [21, 16, [-30, -8, 24]],
}

export function wing(b: Site, m: Course) {
  const [skin, x, r, z, f, start, top, cut] = m
  const lo = start || b.base
  const pts: V[] = [
    [x + cut, lo, f], [r - cut, lo, f], [r, lo, f - cut], [r, lo, z + cut],
    [r - cut, lo, z], [x + cut, lo, z], [x, lo, z + cut], [x, lo, f - cut],
  ]
  const cap: V[] = pts.map(([a, , d]) => [a, top, d])
  const { t } = b
  coping(b, m, cap)
  // An upper room can straddle the joint between two lower roofs. Close
  // the soffit there and beneath walks, omitting buried faces on full seats.
  if (start && !b.plan.courses.some(([, l, h, back, front, , y]) =>
    y === lo && l <= x && h >= r && back <= z && front >= f))
    t.face(pts, b.shade, down)
  if (skin === 'link' && piers[b.id]) {
    const [seat, at, legs] = piers[b.id]
    for (const centre of legs) {
      b.box(b.p.frame, centre, (seat + lo) / 2, at, 1.261, lo - seat, 1.189, 0.141)
      if (!b.mid) continue
      b.box(b.slab, centre, seat + 0.289, at, 1.831, 0.588, 1.594, 0.21)
      b.box(b.p.flank, centre, lo - 0.307, at, 2.64, 0.633, 1.573, 0.136)
      if (b.fine) b.box(b.woodwork, centre, (seat + lo) / 2, at + 0.6, 0.632, lo - seat - 0.72, 0.124)
    }
  }
  for (let j = 0; j < pts.length; j++) {
    const k = (j + 1) % pts.length
    facade(b, skin, pts[j], pts[k], cap[k], cap[j], j % 2 ? 4 : j / 2)
  }
}
