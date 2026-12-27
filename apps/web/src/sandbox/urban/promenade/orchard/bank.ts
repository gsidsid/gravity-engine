import type { PortTheme } from '../../../berths/reserve'
import type { Works } from '../../../port/kit'
import { metal } from '../../../port/metalwork'
import { palette } from '../../../citykit/asset'
import { finishedWorks } from '../../../citykit/surface'
import { type V, type Coating, unit, X } from '../../../vessel/geometry'
import { district, left } from '../../commons/district'
import type { Plan } from './plans'

// The walk rides 45 mm above the structural paving. Carry the open
// wall sections down to the slab wherever a court has no walkway.
export const foot = 0
export const grade = 0.045
export const soil = 0.746
export const zinc = metal.satin(0x838a87)
export const bronze = metal.turned(0xb78a56)
export const pitch = metal.elastic(0x262729)
export const legs = metal.carbon(0x374141)
export const plank = metal.grit(0x976144)
export type Station = { x: number; b: number; f: number }

// Limit each derivative at a turning point. A cubic across the whole
// court would clip the path or pull the two walls across each other.
function stations(p: Plan, splits: number) {
  const keys = p.edge
  function slope(i: number, k: number) {
    const a = keys[i - 1],
      b = keys[i],
      c = keys[i + 1]
    const u = a ? (b[k] - a[k]) / (b[0] - a[0]) : 0
    const v = c ? (c[k] - b[k]) / (c[0] - b[0]) : 0
    if (!a || !c) return u + v
    return u * v <= 0 ? 0 : (2 * u * v) / (u + v)
  }
  const rows: Station[] = []
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1],
      b = keys[i],
      dx = b[0] - a[0]
    for (let j = 0; j < splits; j++) {
      const t = j / splits
      const run = (k: number) =>
        a[k] +
        (b[k] - a[k]) * t * t * (3 - 2 * t) +
        dx * t * (1 - t) * ((1 - t) * slope(i - 1, k) - t * slope(i, k))
      rows.push({ x: a[0] + dx * t, b: run(1), f: run(2) })
    }
  }
  const [x, b, f] = keys[keys.length - 1]
  rows.push({ x, b, f })
  return rows
}

export function plot(w: Works, theme: PortTheme, p: Plan, lod: number) {
  const work = finishedWorks(w, theme, 'orchard ' + p.id)
  const rows = stations(p, lod === 0 ? 1 : lod === 1 ? 2 : 5)
  const ice = theme === 'ice',
    dry = theme === 'badlands'
  return {
    w: work,
    g: work.g,
    d: district(work, theme, 0, lod),
    theme,
    m: palette(theme),
    p,
    rows,
    mid: lod > 0,
    fine: lod === 2,
    ice,
    dry,
    coping: metal.grit(ice ? 0xb4bcc0 : dry ? 0xd2ad7a : 0xc3bca5),
    stone: metal.grit(ice ? 0x677983 : dry ? 0x94634c : 0x878477),
    bed: metal.grit(ice ? 0x505b5a : dry ? 0x644835 : 0x3b342d),
    seat: ice ? metal.grit(0x785744) : dry ? metal.grit(0xb98560) : plank,
  }
}
export type Site = ReturnType<typeof plot>

// Measure on the actual poured chords, so a lamp or a bracket never
// drifts away from its fixing as the number of chords changes.
export function at({ rows }: Site, x: number): Station {
  let j = 1
  while (j + 1 < rows.length && rows[j].x < x) j++
  const a = rows[j - 1],
    b = rows[j],
    t = (x - a.x) / (b.x - a.x)
  return { x, b: a.b + (b.b - a.b) * t, f: a.f + (b.f - a.f) * t }
}
export function run(s: Site, a: number, b: number) {
  return [at(s, a), ...s.rows.filter((q) => q.x > a + 0.002 && q.x < b - 0.002), at(s, b)]
}

// In section start at the toe, go up the face and over the top.
// The fourth coordinate moves the datum from the front (0) to the rear
// (1). Consecutive courses share their vertices at both spring lines.
type Point = [projection: number, height: number, finish?: Coating, datum?: number]
export function sweep(s: Site, rows: Station[], profile: Point[], paint: Coating, grounded = false) {
  const { g } = s
  const n = profile.length
  const rings = rows.map(({ x, b, f }) =>
    profile.map(([z, y, , t = 0]): V => [x, y, f + (b - f) * t + z]),
  )
  function face(i: number, j: number): V {
    const k = (j + 1) % n
    const a = rings[Math.max(0, i - 1)],
      c = rings[Math.min(i + 1, rings.length - 1)]
    const slope = (c[j][2] + c[k][2] - a[j][2] - a[k][2]) / (2 * (c[0][0] - a[0][0]))
    const dy = profile[k][1] - profile[j][1]
    return unit([-slope * dy, rings[i][j][2] - rings[i][k][2], dy])
  }
  for (let j = 0; j < n - Number(grounded); j++) {
    const k = (j + 1) % n
    let start = face(0, j)
    for (let i = 1; i < rings.length; i++) {
      const a = rings[i - 1],
        b = rings[i],
        end = face(i, j)
      g.face([a[j], b[j], b[k], a[k]], profile[j][2] ?? paint, start, [start, end, end, start])
      start = end
    }
  }
  for (const i of [0, rings.length - 1]) {
    const out = i === 0 ? left : X,
      ring = rings[i]
    if (!grounded) g.face(ring, paint, out)
    else {
      const a = ring[0],
        b = ring[n - 1]
      const centre: V = [a[0], (a[1] + profile[1][1]) * 0.5, (a[2] + b[2]) * 0.5]
      for (let k = 0; k < n; k++) g.face([ring[k], ring[(k + 1) % n], centre], paint, out)
    }
  }
}

export function bank(s: Site) {
  const { rows, bed, stone, coping, fine, mid } = s
  if (!mid) {
    sweep(
      s,
      rows,
      [
        [0, foot],
        [0, soil, bed],
        [0, soil, stone, 1],
        [0, foot, stone, 1],
      ],
      stone,
      true,
    )
    return
  }
  const section: Point[] = fine
    ? [
        [-0.142, foot, legs],
        [-0.114, 0.146, legs],
        [-0.065, 0.196, stone],
        [-0.018, 0.625, stone],
        [0, 0.698, coping],
        [-0.022, 0.756, coping],
        [-0.13, 0.768, coping],
        [-0.222, soil, bed],
        [0.197, soil, coping, 1],
        [0.118, 0.768, coping, 1],
        [0.024, 0.742, coping, 1],
        [0, 0.621, stone, 1],
        [0.126, foot, stone, 1],
      ]
    : [
        [-0.132, foot],
        [0, 0.741, coping],
        [-0.213, soil, bed],
        [0.208, soil, coping, 1],
        [0, 0.74, stone, 1],
        [0.136, foot, stone, 1],
      ]
  sweep(s, rows, section, stone, true)
}
