import type { Available, Ground, Guide, Sample } from './survey'

export type Footing = { x: number; z: number; bottom: number; level: number; offset: number }
export type Bearing = {
  at: Sample
  distance: number
  station: boolean
  feet: Footing[]
}
export const radius = 3.52

// The pier is drilled into the low side of the hillside. Only the
// plinth is lengthened to reach the high side. All the small parts
// above that joint (anchor bolts, drain sockets) retain their size.
function footing(p: Sample, offset: number, ground: Ground, clear: Available): Footing | undefined {
  const x = p.x - offset * p.s,
    z = p.z + offset * p.c
  if (!clear(x, z, radius)) return
  let bottom = Infinity,
    level = -Infinity
  for (const u of [-1.51, 0, 1.51])
    for (const v of [-2.618, 0, 2.618]) {
      const y = ground(x + u * p.c - v * p.s, z + u * p.s + v * p.c)
      bottom = Math.min(y, bottom)
      level = Math.max(y, level)
    }
  if (!(level <= p.y - 7.1 && Number.isFinite(bottom))) return
  return { x, z, bottom: bottom - 0.65, level: level + 0.075, offset }
}

// Try small longitudinal shifts first. For motorways parallel to the
// line, spring a portal over the carriageways from clear ground on both
// shoulders. Stations always leave their central underpass free.
export function bearings(guide: Guide, ground: Ground, clear: Available) {
  const result: Bearing[] = []
  function place(m: number, room: number, station = false) {
    const sites = [m]
    for (let j = 2; j <= room; j += 2) sites.push(m + j, m - j)
    if (room > 0 && room % 2 > 1e-8) sites.push(m + room, m - room)
    const candidates = sites.map((distance) => ({
      distance,
      at: guide.at(distance),
      station,
    }))
    for (const candidate of candidates) {
      const pad = footing(candidate.at, 0, ground, clear)
      if (!pad) continue
      result.push({ ...candidate, feet: [pad] })
      return
    }
    if (station) return
    for (const candidate of candidates) {
      const reach = (side: number) => {
        for (const u of [9.76, 12.34, 16, 20, 24]) {
          const pad = footing(candidate.at, u * side, ground, clear)
          if (pad) return pad
        }
      }
      const left = reach(-1),
        right = reach(1)
      if (!left || !right) continue
      result.push({ ...candidate, feet: [left, right] })
      return
    }
  }
  const stations = guide.stations
  for (const [i, s] of stations.entries()) {
    place(s.distance - 38, 17, true)
    place(s.distance + 38, 17, true)
    if (i + 1 === stations.length) continue
    const span = stations[i + 1].distance - s.distance - 76
    const count = Math.max(2, Math.round(span / 56))
    for (let j = 1; j < count; j++) {
      // At least 83 m from the platform origin, irrespective of a
      // neighbouring alignment constraint. Preserve the verandas.
      const m = s.distance + 38 + (j * span) / count
      const room = Math.min(
        (span / count) * 0.35,
        m - s.distance - 83,
        stations[i + 1].distance - m - 83,
      )
      place(m, room)
    }
  }
  return result
}
