import type { Capital, Range, Ward } from '../../urban/chart'
import type { StationBox } from '../../simulation/sites'
import { section } from '../../urban/galleries/section.ts'
import { motorwayBoxes } from '../../urban/motorways/section.ts'

/** A lower sill facing local +Z. Distances to the shaft and the upper
 * threshold are horizontal. Every datum is in metres above sea level. */
export type Link = {
  gallery: number
  lower: number
  upper: number
  face: number
  x: number
  y: number
  z: number
  c: number
  s: number
  run: number
  rise: number
  post: number
  ties: number
  course: number
  keyway: number
}
type Claim = { link: Link; x: number; z: number; blocked: boolean }
type Drawing = Map<number, Link>
const known = new WeakMap<Capital, Drawing>()
const cell = 164
const key = (x: number, z: number) => x * 65536 + z
export const throat = 4.55
export const half = 3.64

/** Only cross a gap that already owns a lower structural gallery. The
 * province survey cleared this projection against roads, terrain, plots
 * and earthworks. Its roof is 18 m below the lower sill. Never move a
 * mouth to one side to manufacture an apparent fit. */
function approach(i: number, j: number, a: Ward, b: Ward, gallery: number): Claim | undefined {
  const rise = b[4] - a[4]
  if (rise < 42 || rise > 480 || b[5] < rise + 56) return
  if (a[10] < 4 || b[10] < 4 || a[10] >= 8 || b[10] >= 8) return
  const dx = b[0] - a[0], dz = b[1] - a[1]
  if (Math.min(Math.abs(dx * a[6] - dz * a[7]), Math.abs(dx * a[7] + dz * a[6])) > 1e-5) return
  const g = section(a, b)
  if (!g) return
  const run = 2 * g.v
  if (run < 28 || (rise > 280 && run > 52)) return
  const centre = (q: Ward) => (q[0] - g.x) * g.c - (q[1] - g.z) * g.s
  const p = centre(a), q = centre(b)
  if (Math.abs(p - q) > 1e-5 || Math.max(Math.abs(p), Math.abs(q)) + 8.6 > g.u) return
  const facing = a[6] * g.s - a[7] * g.c
  const face = facing > .99 ? 0 : facing < -.99 ? 1 : a[7] * g.s + a[6] * g.c > 0 ? 2 : 3
  const depth = face < 2 ? a[2] : a[3]
  const x = a[0] + depth * g.s, z = a[1] + depth * g.c
  const post = rise > 280 ? 10 : Math.min(run * .384, 15.76)
  // The nominal plot line can stand well outside the actual masonry.
  // Match urban/undercroft.ts courses, with the first shoulder 32 m
  // below the upper pavement. All stepped sections return to a 3.46 m
  // shoulder. At distance one continuous wall replaces them, recessed
  // by at most 13 nominal metres. The tie reaches into either casting.
  const height = b[5] - 32
  const course = height / Math.max(1, Math.round(height / 116))
  const ties = rise < 106 || height < 130 ? 0 : 1 + Math.floor((rise - 52) / course)
  const keyway = ties ? 14.1 * (face < 2 ? b[2] / 168 : b[3] / 102) : 0
  const link = { gallery, lower: i, upper: j, face, x, y: a[4], z, c: g.c, s: g.s,
    run, rise, post, ties, course, keyway }
  return { link, x: x + g.v * g.s, z: z + g.v * g.c, blocked: false }
}

/** Reject a projected traffic envelope if it can touch the full transfer
 * width. Reserving the complete vertical sweep protects moving cabins
 * and lift machinery even when two routes are separated in height. */
function exclude(bins: Map<number, Claim[]>, a: number, b: number, x: number, z: number,
  width: number, stop: number) {
  const dx = x - a, dz = z - b, len = Math.sqrt(dx * dx + dz * dz)
  const c = len ? dz / len : 1, s = len ? dx / len : 0
  const u = width, v = len * .5 + stop
  const cx = .5 * (x + a), cz = .5 * (z + b)
  const rx = Math.abs(c) * u + Math.abs(s) * v + 34
  const rz = Math.abs(s) * u + Math.abs(c) * v + 34
  for (let i = Math.floor((cx - rx) / cell); i <= Math.floor((cx + rx) / cell); i++) {
    for (let j = Math.floor((cz - rz) / cell); j <= Math.floor((cz + rz) / cell); j++) {
      const nearby = bins.get(key(i, j))
      if (!nearby) continue
      for (const claim of nearby) {
        if (claim.blocked) continue
        const { link } = claim, ex = claim.x - cx, ez = claim.z - cz
        const p = Math.abs(link.c * c + link.s * s)
        const q = Math.abs(link.c * s - link.s * c)
        const d = link.run * .5
        if (Math.abs(ex * c - ez * s) > u + throat * p + d * q ||
          Math.abs(ex * s + ez * c) > v + throat * q + d * p ||
          Math.abs(ex * link.c - ez * link.s) > throat + u * p + v * q ||
          Math.abs(ex * link.s + ez * link.c) > d + u * q + v * p) continue
        claim.blocked = true
      }
    }
  }
}

/** No extra network on the wire. Build once for the immutable station
 * drawing, shared by light placement, visible structures and collision. */
export function* surveyConnections(city: Capital): Generator<void, Drawing> {
  const saved = known.get(city)
  if (saved) return saved
  const out: Drawing = new Map()
  const candidates: Claim[] = []
  const bins = new Map<number, Claim[]>()
  const wards = city.wards, galleries = city.galleries ?? []
  const suspended = new Set(city.bearings?.map(b => b[0]))
  for (let k = 0; k < galleries.length; k++) {
    if ((k & 2047) === 2047) yield
    const pair = galleries[k], i = pair[0], j = pair[1], a = wards[i], b = wards[j]
    if (suspended.has(j)) continue
    const claim = approach(i, j, a, b, k)
    if (!claim) continue
    const { x, z } = claim
    const loc = key(Math.floor(x / cell), Math.floor(z / cell))
    const bin = bins.get(loc)
    if (bin) bin.push(claim)
    else bins.set(loc, [claim])
    candidates.push(claim)
  }
  if (!candidates.length) {
    known.set(city, out)
    return out
  }
  for (let i = 0; i < city.walks.length; i++) {
    if ((i & 2047) === 2047) yield
    const row = city.walks[i]
    // Include projected splayed approaches, rack shoes, cable stations
    // and their motion paths. Width is already a half-width.
    exclude(bins, row[0], row[2], row[3], row[5], row[6] + 2.1, row[6] + 3.8)
  }
  for (const road of city.motorways ?? []) for (let i = 1; i < road.length; i++) {
    const a = road[i - 1], b = road[i]
    // Also keep out of the end lifts, service sleeves, paired pylons,
    // grade-separated crossings and the bridge-mounted floodlight arms.
    exclude(bins, a[0], a[2], b[0], b[2], 47, 56)
  }
  // A footing can move off the centreline to clear a shop. Screen its
  // actual seat, overhead lights, lift guides and terminal sidings too.
  let count = 0
  for (const { box: [x, z, u, v, , , c, s] } of motorwayBoxes(city)) {
    if ((++count & 1023) === 0) yield
    exclude(bins, x - c * u, z + s * u, x + c * u, z - s * u, v + .8, .8)
  }
  // Prefer a long clear span and a large level change. One transfer per
  // host and a minimum separation keep the retaining walls readable.
  const weight = (a: Claim) => a.link.run * 2.4 + Math.min(228, a.link.rise) * .17
  const occupied = new Uint8Array(wards.length)
  const busy = new Map<number, Claim>()
  const available = candidates.filter(q => !q.blocked)
  available.sort((a, b) => weight(b) - weight(a) || a.link.gallery - b.link.gallery)
  for (const q of available) {
    if ((++count & 1023) === 0) yield
    const { link, x, z } = q
    if (occupied[link.lower] || occupied[link.upper]) continue
    const pitch = x * x + z * z < 26000 ** 2 ? 334 : 678
    const i = Math.floor(x / 334), j = Math.floor(z / 334)
    const n = Math.ceil(pitch / 334)
    let clear = true
    for (let a = i - n; a <= i + n && clear; a++) for (let b = j - n; b <= j + n; b++) {
      const near = busy.get(key(a, b))
      if (near && ((a === i && b === j) || (near.x - x) ** 2 + (near.z - z) ** 2 < pitch * pitch)) {
        clear = false
        break
      }
    }
    if (!clear) continue
    out.set(link.gallery, link)
    busy.set(key(i, j), q)
    occupied[link.lower] = occupied[link.upper] = 1
  }
  known.set(city, out)
  return out
}

// Radar or collision may request the chart before the shared street
// generator runs. Both routes resolve the same immutable survey.
export function connections(city: Capital): Drawing {
  const saved = known.get(city)
  if (saved) return saved
  const plan = surveyConnections(city)
  let n = plan.next()
  while (!n.done) n = plan.next()
  return n.value
}

export function openSills(links: Drawing, masks: number[]) {
  for (const { lower, upper, face } of links.values()) {
    masks[lower] |= 1 << (2 * face)
    masks[upper] |= 1 << (2 * (face ^ 1))
  }
}

/** Three actual members, plus the intermediate maintenance ties.
 * The void between the upper and lower walks stays open to flight. */
export function* connectorBoxes(city: Capital, range?: Range): Generator<{ box: StationBox }> {
  for (const q of connections(city).values()) {
    const { x, y, z, c, s, rise, run, post, ties } = q
    if (range && Math.max(Math.abs(range.x - x), Math.abs(range.z - z)) > range.radius + run + 5) continue
    const box = (a: number, b: number, base: number, top: number, width = throat): { box: StationBox } => {
      const d = .5 * (a + b)
      return { box: [x + s * d, z + c * d, width, .5 * (b - a), y + base, top - base, c, s] }
    }
    yield box(0, post - half, -2.82, 6.24)
    yield box(post - half, post + half, -3.72, rise + 6.32)
    yield box(post + half, run, rise - 2.82, rise + 6.24)
    // The keyway lies inside the existing ward survey. Publish only
    // the portion of each member which actually crosses free air.
    for (let i = 0; i < ties; i++) {
      const h = rise - 32 - i * q.course
      yield box(post + half, run, h - 1.73, h + 1.81, 3.96)
    }
  }
}
