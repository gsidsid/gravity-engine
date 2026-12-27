import type { PortTheme } from '../../berths/reserve'
import type { Piece, Seat } from '../../urban/fittings'
import type { Ward } from '../../urban/chart'
import type { Footprint } from '../../urban/pavement/survey'
import type { Installation } from './index'
import type { Task } from './stops'

type Ground = (p: Piece, x: number, z: number, turn: number) => boolean

// One extra work site in a vacant court, with an adjoining tenant or
// tool if its *own* service space also fits. The original fit pass
// retains priority, including door approaches, crossing and pier masks.
const programs: readonly Task[][] = [
  ['post', 'relief', 'lift', 'bridge', 'threshold'],
  ['express', 'post', 'lift', 'threshold', 'relief', 'sounder'],
  ['crosscut', 'drift', 'threshold', 'sounder', 'lift', 'express'],
  ['davit', 'glycol', 'ash', 'drift', 'bridge', 'crosscut'],
]

export function occupy(
  theme: PortTheme, w: Ward, entries: Installation[], lots: Footprint[],
  shoulder: number, cross: number, seats: Seat[], ground: Ground,
) {
  const [, , u, v, , , , , , , use, packed] = w
  const role = use === 12 ? 1 : use - 4
  if (!entries.length || !programs[role] || u < 37 || v < 32) return
  // A local sequence never draws from the roof/market placement stream.
  let seed = (Math.floor(packed / 4) ^ 0x45ae127 ^ (theme === 'ice' ? 1727 : theme === 'badlands' ? 1277 : 257)) | 0
  const pick = (n: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0
    return Math.floor((seed >>> 0) * n / 4294967296)
  }
  const tasks = programs[role]
  const first = pick(tasks.length)
  const quadrant = pick(4)
  const xmin = Math.max(cross + 1.842, 12.813)
  const zmin = Math.max(shoulder + 1.842, 13.117)
  const margin = 5.653
  const occupied = (p: Piece) => seats.some(q => q.piece === p)
  function trySite(site: Installation, sx: number, sz: number) {
    const { piece, extras } = site
    const a = piece.width / 2 + piece.clear[0]
    const b = piece.depth / 2 + piece.clear[1]
    const c = piece.depth / 2 + piece.clear[2]
    // Always face into an open court. Keep all public circulation
    // around both original pavement strips, even on the minor road.
    function place(x: number, z: number, across: boolean) {
      const width = across ? v : u, depth = across ? u : v
      const t = across ? z : x, r = across ? x : z
      const small = across ? zmin : xmin, high = across ? xmin : zmin
      if (t - a < small || t + a > width - margin || r - c < high || r + b > depth - margin) return false
      const turn = across ? (sx < 0 ? 1 : 3) : (sz < 0 ? 0 : 2)
      if (!ground(piece, sx * x, sz * z, turn)) return false
      if (!extras.length) return true
      const order = pick(extras.length)
      for (let i = 0; i < extras.length; i++) {
        const other = extras[(i + order) % extras.length]
        if (occupied(other)) continue
        const ow = other.width / 2 + other.clear[0]
        const front = r - other.depth / 2 - other.clear[2]
        const rear = r + other.depth / 2 + other.clear[1]
        if (front < high || rear > depth - margin) continue
        for (const hand of [-1, 1]) {
          const t0 = t + hand * (a + ow + 0.613)
          if (t0 - ow < small || t0 + ow > width - margin) continue
          if (ground(other, sx * (across ? x : t0), sz * (across ? t0 : z), turn)) return true
        }
      }
      return true
    }
    // Try returns at real leases first. A public corridor near the rim
    // is the fallback if a continuous block has no side service lane.
    for (const lot of lots) {
      const x = sx * lot.x, z = sz * lot.z
      if (x <= 0 || z <= 0) continue
      const side = x + lot.u + c + 1.917
      const rear = z + lot.v + c + 1.917
      if (place(x, rear, false) || place(side, z, true)) return true
      if (place(x + lot.u + a + 0.617, z + lot.v + b + 0.989, false)) return true
    }
    return place(u - margin - a - 0.151, v - margin - b - 0.151, false) ||
      place(u - margin - b - 0.291, v - margin - a - 0.631, true)
  }
  for (let i = 0; i < Math.min(tasks.length, 3); i++) {
    const task = tasks[(first + i) % tasks.length]
    const site = entries.find(item => item.task === task)
    if (!site) continue
    for (let j = 0; j < 4; j++) {
      const q = (j + quadrant) % 4
      if (trySite(site, q & 1 ? 1 : -1, q & 2 ? 1 : -1)) return
    }
  }
}
