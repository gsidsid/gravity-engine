import type { PortTheme } from '../berths/reserve'
import type { Works } from '../port/kit'
import type { V } from '../vessel/geometry'
import { flankBays } from './promenade/openings'
import { district, jamb, room, reveal } from './estates/returns'
import { fascia, stoop } from './estates/directory'
import { arcade } from './estates/arcade'
import { loading, exchanger } from './estates/plant'

// Work looking into the shop from the cross street. Zero depth is the
// old frontage line. All occupied space is recessed into the lobby, with
// just the metal shoes and outside return of the jambs beyond that line.
export function flank(
  g: Works,
  theme: PortTheme,
  lod: number,
  name: string,
  side: number,
  edge: number,
  back: number,
  front: number,
  h: number,
) {
  const t = g.g,
    span = front - back,
    mid = (front + back) * 0.5
  const start = t.pos.length,
    lamps = g.lamps.length,
    faces = g.faces.length,
    rings = t.rounds.length
  const d = district(g, theme, lod, h, side)
  const { pier, end, runs, words } = flankBays(name, side, span)
  let x = -0.5 * span
  jamb(d, x, x + end, true)
  x += end
  for (const [i, [use, w, label]] of runs.entries()) {
    if (i > 0) {
      jamb(d, x, x + pier, false)
      x += pier
    }
    const b = room(d, x, x + w, use, label, i === 0 ? 1 : -1, words)
    reveal(b)
    fascia(b)
    if (b.stair) stoop(b)
    else if (b.service) exchanger(b)
    else if (b.hot) loading(b)
    else arcade(b)
    x += w
  }
  jamb(d, x, 0.5 * span, true)

  // Keep the survey used by glazing, lamp positions and lathed housings
  // in the same local frame as their vertices when the street turns.
  const at = ([x, y, z]: V): V => [side * (edge + z), y, mid - side * x]
  for (let i = start; i < t.pos.length; i += 3) {
    const x = t.pos[i],
      n = t.norm[i]
    t.pos[i] = side * (edge + t.pos[i + 2])
    t.pos[i + 2] = mid - side * x
    t.norm[i] = side * t.norm[i + 2]
    t.norm[i + 2] = -side * n
  }
  for (let j = lamps; j < g.lamps.length; j++) g.lamps[j].at = at(g.lamps[j].at)
  for (let j = faces; j < g.faces.length; j++) {
    const f = g.faces[j]
    f.p = f.p.map(at)
    f.normal = [side * f.normal[2], f.normal[1], -side * f.normal[0]]
  }
  for (let j = rings; j < t.rounds.length; j++) t.rounds[j].at = at(t.rounds[j].at)
}
