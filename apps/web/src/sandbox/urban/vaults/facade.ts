import { tile } from '../../port/kit'
import { type Coating, type V, Y, add } from '../../vessel/geometry'
import { type Bay, down, alloy, signs } from './station'
import type { Use } from './plans'

const skin: Record<Use, number> = {
  house: tile.windows,
  shift: tile.offices,
  trade: tile.transit,
  mill: tile.ribbon,
  dryer: tile.vent,
  lift: tile.rib,
  hall: tile.glazing,
}

// The inward walls enclose circulation beside the pier. Windows at the
// ends face the transverse alleys left between neighbouring rooms.
function walls(r: Bay, foot: V[], head: V[]) {
  const { b, face, lo, hi, from, to, depth, back, bevel, shell, edge, hot, use } = r
  const { t, g, mid, p, fine } = b
  t.face(foot, b.iron, down)
  t.face(head, b.deck, Y)
  const { right, opposite, normal, reverse, at } = face
  const stop = mid ? 3 : 2,
    next = stop + 1
  t.face([head[stop], head[next], foot[next], foot[stop]], r.lift ? b.ash : p.frame, reverse)
  if (mid) {
    t.face([head[1], head[2], foot[2], foot[1]], shell, add(normal, right))
    t.face([head[5], head[0], foot[0], foot[5]], edge, add(normal, opposite))
  }
  for (const s of signs) {
    const n = s > 0 ? right : opposite
    const i = s > 0 ? stop - 1 : next,
      j = (i + 1) % head.length
    const q = [head[i], head[j], foot[j], foot[i]]
    if (!mid) {
      if (hot || r.lift) t.face(q, edge, n)
      else g.sheet(skin[use], 0xd2ddd8, q, n)
      continue
    }
    const y0 = lo + 1.537,
      y1 = hi - 1.436
    const side = s < 0 ? from : to
    const first = (y: number) => at(side(y), y, s > 0 ? depth(y) - bevel : back)
    const last = (y: number) => at(side(y), y, s > 0 ? back : depth(y) - bevel)
    t.face([q[0], q[1], last(y1), first(y1)], b.ash, n)
    t.face([first(y0), last(y0), q[2], q[3]], shell, n)
    g.sheet(
      r.lift ? tile.vent : hot ? tile.shutter : skin[use],
      0xc7caca,
      [first(y1), last(y1), last(y0), first(y0)],
      n,
    )
    if (!fine) continue
    const lane = depth(lo) - bevel - back
    const nstrut = Math.max(1, Math.ceil(lane / 5.917))
    for (let i = 0; i < nstrut; i++) {
      const z = back + (lane * (i + 0.423)) / nstrut
      t.beam(p.frame, at(side(y0) - s * 0.02, y0, z), at(side(y1) - s * 0.02, y1, z), 0.267, 0.341)
    }
    for (let y = lo + 4.901; y < hi - 2; y += hot ? 7.882 : 7.477) {
      const point = (z: number, u: number) => at(side(u) + s * 0.008, u, z)
      const a = back + 0.038,
        c = depth(y) - bevel - 0.111
      t.face(
        [point(a, y + 0.169), point(c, y + 0.169), point(c, y - 0.169), point(a, y - 0.169)],
        p.rib,
        n,
      )
    }
  }
}

// True inward return all around the row of windows. Both edges and the
// glass lean with the room but the sill stays level for the access walk.
function opening(r: Bay, foot: V[], head: V[]) {
  const { b, use, face, lo, hi, from, to, depth, bevel, shell, edge, hot } = r
  const { mid, g, t, p } = b
  const { at, normal, opposite, right } = face
  const z = (y: number) => depth(y)
  const a = from(lo) + (mid ? bevel : 0),
    c = to(lo) - (mid ? bevel : 0)
  const low = lo + (hot ? 2.087 : 1.341),
    high = hi - (r.lift ? 4.172 : 1.45)
  if (!mid) {
    const A = at(from(low), low, z(low)),
      C = at(to(low), low, z(low))
    t.face([A, C, foot[1], foot[0]], edge, normal)
    g.sheet(skin[use], 0xdedcd6, [head[0], head[1], C, A], normal)
    return
  }
  const spare = Math.min((c - a) * 0.18, r.lift ? 2.651 : hot ? 1.791 : 1.236)
  const l = a + spare,
    h = c - spare
  const inset = Math.min(spare * 0.816, b.ice ? 0.876 : hot ? 1.438 : 1.179)
  const pos = (x: number, y: number, d = 0) => at(x, y, z(y) + d)
  const quad = (a: number, c: number, y: number, k: number, d = 0): V[] => [
    pos(a, k, d),
    pos(c, k, d),
    pos(c, y, d),
    pos(a, y, d),
  ]
  t.face([head[0], pos(l, hi), pos(l, lo), foot[0]], shell, normal)
  t.face([pos(h, hi), head[1], foot[1], pos(h, lo)], shell, normal)
  t.face(quad(l, h, lo, low), edge, normal)
  t.face(quad(l, h, high, hi), p.frame, normal)
  const outer = quad(l, h, low, high),
    inner = quad(l, h, low, high, -inset)
  const normals = [down, opposite, Y, right],
    paint = [b.iron, p.frame, b.ash, edge]
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4
    t.face([outer[i], outer[j], inner[j], inner[i]], paint[i], normals[i])
  }
  g.sheet(skin[use], 0xe3e7dd, inner, normal)
  return { r, l, h, pos, quad, low, high, inset }
}
type Opening = NonNullable<ReturnType<typeof opening>>

function column(o: Opening, x: number, w: number, m: Coating) {
  const { r, low, high, inset, pos, quad } = o
  const t = r.b.t,
    a = x - 0.5 * w,
    c = x + 0.5 * w
  t.face(quad(a, c, low, high, -0.102), m, r.face.normal)
  for (const q of [a, c]) {
    t.face(
      [pos(q, low, -0.102), pos(q, high, -0.102), pos(q, high, -inset), pos(q, low, -inset)],
      r.b.iron,
      q === a ? r.face.opposite : r.face.right,
    )
  }
}

function details(o: Opening) {
  const { r, low, high, inset, l, h, pos, quad } = o
  const { b, hot, market, lift, occupied } = r
  const { t, p, fine, dry } = b
  const n = Math.max(1, Math.round((h - l) / (hot ? 12.147 : 9.733)))
  for (let i = 1; i < n; i++) {
    const x = l + ((h - l) * i) / n
    column(o, x, i % 2 ? 1.121 : 0.446, i % 2 ? p.rib : b.ash)
  }
  const step = hot ? 6.413 : market ? 5.438 : 3.876
  const count = Math.max(1, Math.round((high - low) / step))
  const floor = (high - low) / count
  for (let i = 1; i < count; i++) {
    const y = low + i * floor
    if (r.sill && Math.abs(y - r.sill - 1.513) < 3.544) continue
    if (!fine && i % 3 !== 0) continue
    if (!fine) {
      t.face(quad(l, h, y - 0.273, y + 0.262, -0.201), b.ash, r.face.normal)
      t.face(
        [
          pos(l, y - 0.273, -0.201),
          pos(h, y - 0.273, -0.201),
          pos(h, y - 0.273, -inset),
          pos(l, y - 0.273, -inset),
        ],
        b.iron,
        down,
      )
      continue
    }
    const lip = Math.min(r.face.limit - r.depth(y) - 0.316, dry ? 1.212 : 0.776)
    const size = lip + inset + 0.081
    t.beam(
      p.flank,
      pos(l - 0.073, y, 0.5 * (lip - inset)),
      pos(h + 0.073, y, 0.5 * (lip - inset)),
      0.384,
      size,
    )
    if (!occupied && !market) continue
    const post = lip - 0.121
    const x = i % 2 ? l : l + (h - l) * 0.197
    const end = i % 2 ? h - (h - l) * 0.236 : h
    t.face(quad(x, end, y + 0.165, y + 1.198, post), b.ice ? p.glass : b.deck, r.face.normal)
    t.beam(r.edge, pos(x, y + 1.193, post), pos(end, y + 1.193, post), 0.139, 0.141)
    const pieces = Math.ceil((end - x) / 4.014)
    for (let k = 0; k <= pieces; k++) {
      const q = x + 0.146 + ((end - x - 0.292) * k) / pieces
      t.face(quad(q - 0.087, q + 0.087, y + 0.106, y + 1.23, post + 0.008), p.frame, r.face.normal)
    }
  }
  if (!fine) return
  const bays = Math.max(2, Math.ceil((h - l) / (hot ? 4.712 : 2.817)))
  for (let i = 1; i < bays; i++) {
    const x = l + ((h - l) * i) / bays
    t.face(quad(x - 0.083, x + 0.083, low, high, -inset + 0.009), p.frame, r.face.normal)
  }
  if (!lift) return
  for (const s of signs) {
    const x = s > 0 ? h + 0.808 : l - 0.808
    t.pipe(s > 0 ? p.trim : alloy, pos(x, low - 0.764, 0.197), pos(x, high + 1.317, 0.197), 0.271, 8)
    for (let y = low + 0.623; y < high - 1.095; y += 4.647)
      r.face.box(p.frame, x, y, r.depth(y) + 0.167, 0.738, 0.267, 0.66)
  }
}

export function quarters(r: Bay) {
  const foot = r.ring(r.lo),
    head = r.ring(r.hi)
  walls(r, foot, head)
  const unit = opening(r, foot, head)
  if (unit) details(unit)
}
