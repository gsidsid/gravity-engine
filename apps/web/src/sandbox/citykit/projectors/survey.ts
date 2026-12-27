import type { PortTheme } from '../../berths/reserve'
import type { Capital, Ward } from '../../urban/chart'

/** Datum at the centre of the top lens. The complete optical cylinder
 * has this diameter and rises vertically above it. +Z points to [s, c].
 * All secondary lens centres are offsets in that same local frame. */
export type Projector = {
  id: 'serevin' | 'tenrib' | 'vaulsh'
  x: number
  y: number
  z: number
  c: number
  s: number
  width: number
  height: number
  aperture: number
  heads?: [number, number, number][]
}

export type Lease = { index: number; x: number; z: number; u: number; v: number }
export type Plaza = Projector & { index: number; base: number; leases: Lease[] }
type Offer = { index: number; leases: Lease[]; rank: number; peak: number }
type Layout = { sites: Plaza[]; at: Map<Ward, Plaza> }
const cache = new WeakMap<Capital, Layout>()

// Heights include the transfer deck. The lens width is its clear bore,
// measured on the machined inner race rather than the outer collar.
export const stock = {
  serevin: { height: 98, aperture: 26 },
  tenrib: { height: 112, aperture: 30 },
  vaulsh: { height: 106, aperture: 24 },
}

// The lease contains an ordinary address on the inner drawing. Do not
// repurpose commissioned landmarks, upper skyline lots or outer packs.
function offer(city: Capital, index: number): Offer | undefined {
  const [x, z, u, v, y, , , , first, count, use] = city.wards[index]
  if (use < 4 || use > 7 || first + count > city.houses.length || count < 9 || u < 170 || v < 145) return
  const radius = Math.min(u, v) - 8
  const distance = Math.hypot(x, z)
  // The same 5 km inner reserve and 448 m runway approach width as
  // capital/motorways/survey.rs, expanded for the whole light volume.
  if (distance - radius < 5000 || distance > 10700 || Math.abs(x) < 224 + radius) return
  if (city.gate) {
    const [a, b, , , c, s] = city.gate
    const dx = x - a, dz = z - b
    if (Math.hypot(dx, dz) < 4100 + radius || Math.abs(dx * c - dz * s) < 590 + radius) return
  }
  const leases: Lease[] = []
  let corners = 0, peak = 0, loss = 0
  for (let i = first; i < first + count; i++) {
    const [a, b, l, d, h, f, , r] = city.houses[i]
    const w = r % 2 ? d : l, t = r % 2 ? l : d
    const p = Math.abs(a) - w, q = Math.abs(b) - t
    const near = Math.hypot(Math.max(0, p), Math.max(0, q))
    if (near >= 59) {
      if (near <= radius + 6) peak = Math.max(peak, h + (f >= 9 && f < 16 ? 22 : 0))
      continue
    }
    if (h > 87 || (f >= 9 && f < 16) || (f >= 46 && f < 68)) return
    // Four continuous pavement fronts, one on each side of the two
    // existing through routes. Keep both footways and all lamps clear.
    if (p < 9 || p > 13 || q < 11 || q > 14 || Math.abs(a) + w < 49 || Math.abs(b) + t < 43) return
    corners |= 1 << (Number(a > 0) + 2 * Number(b > 0))
    leases.push({ index: i, x: a, z: b, u: w, v: t })
    loss += h
  }
  if (corners !== 15 || leases.length !== 4 || peak > 97) return
  const rank = loss * .17 + peak * .28 + distance / 154 - Math.min(1450, y) / 14 - (radius - 136)
  return { index, leases, rank, peak }
}

// The optical cylinder fits wholly inside the existing street plot.
// An aerial line can still cross it, so project every moving route and
// reserve its entire path including station hardware and transfer lifts.
function crosses(city: Capital, w: Ward) {
  const x = w[0], z = w[1], radius = Math.min(w[2], w[3]) - 8
  const close = (a: number, b: number, p: number, q: number, width: number) => {
    const r = radius + width
    if (x < Math.min(a, p) - r || x > Math.max(a, p) + r ||
        z < Math.min(b, q) - r || z > Math.max(b, q) + r) return false
    const dx = p - a, dz = q - b
    const t = Math.max(0, Math.min(1, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz || 1)))
    return (x - a - t * dx) ** 2 + (z - b - t * dz) ** 2 < r * r
  }
  for (const route of city.motorways ?? []) for (let i = 1; i < route.length; i++) {
    const a = route[i - 1], b = route[i]
    if (close(a[0], a[2], b[0], b[2], 58)) return true
  }
  for (const r of city.walks) if (close(r[0], r[2], r[3], r[5], r[6] + 7)) return true
  return false
}

export function plazaPlan(city: Capital): Layout {
  const saved = cache.get(city)
  if (saved) return saved
  const result: Layout = { sites: [], at: new Map() }
  cache.set(city, result)
  if (!city.gate || !city.houses.length) return result
  const blocked = new Set<number>()
  for (const route of city.motorways ?? []) for (const p of route) if (p[3]) blocked.add(p[3] - 1)
  const candidates: Offer[] = []
  for (let i = 0; i < city.wards.length; i++) {
    if (city.wards[i][8] >= city.houses.length) continue
    const bid = offer(city, i)
    if (bid && !blocked.has(i)) candidates.push(bid)
  }
  candidates.sort((a, b) => a.rank - b.rank || a.index - b.index)
  for (const id of ['serevin', 'vaulsh', 'tenrib'] as const) {
    const head = stock[id]
    for (const q of candidates) {
      if (q.peak + 12 > head.height || blocked.has(q.index)) continue
      const w = city.wards[q.index], [x, z, u, v, base, , c, s] = w
      if (result.sites.some(p => Math.hypot(x - p.x, z - p.z) < 3800 ||
        (p.x * x + p.z * z) > .66 * Math.hypot(x, z) * Math.hypot(p.x, p.z))) continue
      if (crosses(city, w)) { blocked.add(q.index); continue }
      const width = 2 * (Math.min(u, v) - 8)
      const site: Plaza = { id, index: q.index, x, z, c, s, base, y: base + head.height,
        width, height: Math.floor(width / .61), aperture: head.aperture, leases: q.leases }
      result.sites.push(site)
      result.at.set(w, site)
      break
    }
  }
  return result
}

export function projectors(city: Capital, _theme: PortTheme): readonly Projector[] {
  return plazaPlan(city).sites
}
