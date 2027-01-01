import type { Capital, Range, Ward } from '../chart'
import type { StationBox } from '../../simulation/sites'
import { bank, offset, stroke, groundEnd } from '../../citykit/lifts/survey.ts'
import { mastBoxes } from '../../citykit/roadlights/survey.ts'
import { stemAxes } from '../../citykit/orbits/seats.ts'
import { orbits } from '../../citykit/orbits/survey.ts'
import { exchange } from '../../citykit/orbits/alignment.ts'

export type Station = [x: number, y: number, z: number, support: number, role: number]
export type Road = readonly Station[]

/** A long route can pass beneath the eye even with both ends far away.
 * Enclose every bend, including the middle of the weave. Orbital mouths
 * are cut by whichever orbital deck is currently visible, so those two
 * drawings must always stay together. */
export function routeRegions<T extends { road: Road }>(paths: T[], joined: ReadonlyMap<Road, unknown>) {
  const near: T[] = [], far: T[] = []
  const bounds = paths.map(({ road }) => {
    let west = Infinity, east = -Infinity, north = Infinity, south = -Infinity
    for (const [x, , z] of road) {
      west = Math.min(west, x)
      east = Math.max(east, x)
      north = Math.min(north, z)
      south = Math.max(south, z)
    }
    return { west, east, north, south, opening: joined.has(road) }
  })
  function distant(x: number, z: number) {
    near.length = far.length = 0
    for (let i = 0; i < paths.length; i++) {
      const b = bounds[i]
      const dx = Math.max(0, b.west - x, x - b.east), dz = Math.max(0, b.north - z, z - b.south)
      // The 2170 m lamp cutoff plus deck shoulders and camera travel.
      const target = b.opening || dx * dx + dz * dz <= 2400 ** 2 ? near : far
      target.push(paths[i])
    }
    return far
  }
  return { near, distant }
}

type Panel = { start: number; step: number; drop: number }
const measured = new WeakMap<Road, { intervals: Float64Array; panels: Panel[] }>()

// A support-to-support truss can cover several survey chords. Use the
// measured arc length so its bottom chord has one continuous parabola
// through every bend. 19.2 m of fall plus 14.5 m of steel leaves at
// least 9.3 m of clearance above the other carriageway in a flyover.
export function trusses(road: Road) {
  const known = measured.get(road)
  if (known) return known
  const intervals = new Float64Array(road.length)
  const panels: Panel[] = []
  let first = 0
  for (let i = 1; i < road.length; i++) {
    intervals[i] =
      intervals[i - 1] + Math.hypot(road[i][0] - road[i - 1][0], road[i][2] - road[i - 1][2])
    if (!road[i][4] && i < road.length - 1) continue
    const length = intervals[i] - intervals[first]
    const drop = length < 279 ? 0 : Math.min(19.2, length / 18 - 12.8)
    for (let k = first + 1; k <= i; k++) {
      const start = (intervals[k - 1] - intervals[first]) / length
      const step = (intervals[k] - intervals[k - 1]) / length
      panels[k] = { start, step, drop }
    }
    first = i
  }
  const result = { intervals, panels }
  measured.set(road, result)
  return result
}

export function fall(panel: Panel, t: number) {
  const f = panel.start + t * panel.step
  return 4 * f * (1 - f) * panel.drop
}

/** Reserve a retained street survey's full 224 m of travel. At eight
 * metres per detail pixel, even the 1.34 m guard rail is under a fifth
 * of a pixel. Keep the drawing through minor zoom reversals and braking.
 * Key the decision to each panel, graded chord or bearing in the survey. */
export function distantDecks(minimum = 1070) {
  const active = new WeakSet<object>()
  return (panel: object, nearest: number, pixel: number) => {
    const held = active.has(panel)
    if (nearest > minimum && (nearest - 224) * pixel > (held ? 7 : 8)) {
      if (!held) active.add(panel)
      return true
    }
    if (held) active.delete(panel)
    return false
  }
}

/** Keep both ends of every bend. Once the 71 cm diagonal braces are
 * thinner than a quarter of a detail pixel, only the continuous deck
 * and sagging lower chords define the outline. A linear chord on this
 * parabola misses the midpoint by exactly drop × (step / count)².
 * Zero selects the full truss, including all joints and steelwork. */
export function distantChords() {
  const counts = new WeakMap<Panel, number>()
  return (panel: Panel, metresPerPixel: number) => {
    const last = counts.get(panel) ?? 0
    if (!(metresPerPixel > (last ? 4 : 4.6))) {
      if (last) counts.delete(panel)
      return 0
    }
    const sag = panel.drop * panel.step ** 2 / metresPerPixel
    // Target half a pixel, with hysteresis on both sides of each change.
    if (last && sag <= .6 * last ** 2 && sag > .4 * (last - 1) ** 2) return last
    const count = Math.max(1, Math.ceil(Math.sqrt(2 * sag)))
    counts.set(panel, count)
    return count
  }
}

// Above an ordinary road the double column forms an open lancet.
// The centre stays free for the local street and its crossing hardware.
export const spring = (rise: number) => (rise < 82 ? 0 : Math.min(68, 26 + (rise - 82) * 0.21))

/** Match the signed easement in capital/motorways.rs. The center of
 * an outlying pier can move across the street wall to miss its pavement. */
export function footing(w: Ward, x: number, z: number) {
  const b = (x - w[0]) * w[7] + (z - w[1]) * w[6]
  return Math.abs(b) < 0.01 ? 0 : Math.sign(b) * Math.min(w[3] - 22, Math.max(27, Math.abs(b))) - b
}

type Room = { x: number; z: number; u: number; v: number }
type Easement=Room & {base?:Room}
const grounds = new WeakMap<Capital, Map<Ward, Easement[]>>()
/** Only a few of the continent's streets have bearings. Index those
 * once by the actual ward, including the lift threshold on either side. */
export function reservePiers(city: Capital, ward: Ward, vacant: Room[], pedestrian=false) {
  if (!city.motorways?.length) return
  let index = grounds.get(city)
  if (!index) {
    index = new Map()
    // New ring piers use the same reserved furnishing space as the
    // motorway returns. Only the foot touches this particular street.
    for (const loop of orbits(city).loops) for (const foot of loop.posts) {
      const w = foot.ward
      if (!w) continue
      const x = (foot.x-w[0])*w[6]-(foot.z-w[1])*w[7]
      const z = (foot.x-w[0])*w[7]+(foot.z-w[1])*w[6]
      const slots = index.get(w) ?? []
      // The working radius protects service access and keeps furniture
      // clear. A flush walk can pass the actual stem, with a 16 cm toe.
      const {c,s}=stemAxes(foot)
      const a=Math.abs(c*w[6]+s*w[7]),b=Math.abs(c*w[7]-s*w[6])
      slots.push({x,z,u:5,v:5,base:{x,z,u:3.12*a+3.44*b+.16,v:3.44*a+3.12*b+.16}})
      index.set(w, slots)
    }
    for (const line of city.motorways) {
      for (const [east, , south, owner, role] of line) {
        if (role === 0) continue
        const w = city.wards[owner - 1]
        const slots = index.get(w) ?? []
        const x = (east - w[0]) * w[6] - (south - w[1]) * w[7]
        const z = (east - w[0]) * w[7] + (south - w[1]) * w[6]
        if (role === 2 && bank(city, line)) {
          const d = (east-line[0][0])**2 + (south-line[0][2])**2 < .01 ? 1 : -1
          for (const sign of [-1,1]) {
            slots.push({ x:x+d*14.5, z:z+offset*sign, u:11.7, v:2.67 })
          }
        }
        if (role === 3) {
          slots.push({ x, z: z + footing(w, east, south), u: 3.4, v: 8.6 })
        } else {
          for (const sign of [-1, 1]) slots.push({ x, z: z + sign * 18, u: 3.4, v: 4.2 })
        }
        index.set(w, slots)
      }
    }
    grounds.set(city, index)
  }
  const slots = index.get(ward)
  if (slots) for(const r of slots)vacant.push(pedestrian&&r.base?r.base:r)
}

/** One oriented volume per chord, then individual gates, bents and piers.
 * Keep the interstitial air beneath and between the two flyovers open. */
export function* motorwayBoxes(city: Capital, range?: Range): Generator<{ box: StationBox }> {
  const {joins}=orbits(city)
  yield* mastBoxes(city, range)
  for (const road of city.motorways ?? []) {
    const [, , , , , , c, s] = city.wards[road[0][3] - 1]
    const { panels } = trusses(road)
    for (let i = 0; i < road.length; i++) {
      const [x, y, z, owner, role] = road[i]
      if (i > 0) {
        const [a, , b] = road[i - 1]
        const len = Math.hypot(x - a, b - z)
        const skew = Math.abs((x - a) * s + (z - b) * c) / len
        const u = len / 2 + 13.18 * skew + 0.06
        const east = (x + a) * 0.5,
          south = (z + b) * 0.5
        if (
          !range ||
          Math.max(Math.abs(range.x - east), Math.abs(range.z - south)) <= range.radius + u + 14
        ) {
          const mouth=joins.get(road)?.get(i)
          if(!mouth)yield { box: [east, south, u, 13.18, y - 13, 14.46, (x - a) / len, (b - z) / len] }
          else {
            const half=exchange*.5,side=(u-half)*.5
            for(const h of [-1,1]){
              const run=h*(half+side)
              yield {box:[east+c*run,south-s*run,side,13.18,y-13,14.46,c,s]}
            }
            // A level, drivable threshold, with solid median and offside
            // barrier only. No invisible kerb across the exchange.
            yield {box:[east,south,half,12.4,y-13,13,c,s]}
            yield {box:[east,south,half,.44,y,1.05,c,s]}
            const edge=-mouth.hand*12.78
            yield {box:[east+s*edge,south+c*edge,half,.392,y,1.46,c,s]}
          }
          // Retain the two open ledges beside the lower chord. The
          // crown of a parabolic panel can lie between its end cuts.
          const panel = panels[i]
          if (panel.drop) {
            const n = Math.ceil(len / 99)
            const mid = (0.5 - panel.start) / panel.step
            for (let k = 0; k < n; k++) {
              const d = 14.5 + fall(panel, Math.max(k / n, Math.min((k + 1) / n, mid)))
              const f = (k + 0.5) / n
              yield {
                box: [
                  a + (x - a) * f,
                  b + (z - b) * f,
                  len / n / 2 + 6.53 * skew + 0.06,
                  6.53,
                  y - d,
                  d - 13,
                  (x - a) / len,
                  (b - z) / len,
                ],
              }
            }
          }
        }
      }
      if (
        !role ||
        (range && Math.max(Math.abs(range.x - x), Math.abs(range.z - z)) > range.radius + 67)
      )
        continue
      const w = city.wards[owner - 1]
      function box(
        a: number,
        b: number,
        u: number,
        v: number,
        bottom: number,
        top: number,
      ): { box: StationBox } {
        return { box: [x + a * c + b * s, z - a * s + b * c, u, v, bottom, top - bottom, c, s] }
      }
      yield box(0, 0, 3.4, 22, y - 19, y - 3)
      if (role === 1) yield box(0, 0, 1.65, 22, y + 5.4, y + 9)
      if (role === 3) {
        const d = footing(w, x, z)
        yield box(0, d, 3.4, 8.6, w[4], y - 9)
        yield box(0, 0, 3.4, Math.max(22, Math.abs(d) + 8.6), y - 39, y - 8)
      } else {
        for (const side of [-19, 19]) yield box(0, side, 3.4, 3.2, w[4], y + 13)
        const h = spring(y - w[4])
        if (h) {
          const top = y - 16.62
          yield box(0, 0, 3.4, 18.2, top - h / 4, top)
          if (role === 2) yield box(0, 0, 3.4, 18.2, top - h * 0.4, top - h / 4)
          for (const side of [-1, 1]) {
            yield box(0, side * 10.6, 3.4, 7.6, top - h * 0.555, top - h / 4)
            yield box(0, side * 14, 3.4, 4.2, top - h, top - h * 0.555)
          }
        }
      }
      if (role === 2) {
        const pair = bank(city, road)
        if (pair) {
          const sign = i === 0 ? 1 : -1
          const forward = groundEnd + .06
          for (const side of [-1,1]) {
            // Only the lift guide and its siding are solid below the deck.
            // Keep the entire street and the space between shafts open.
            yield box(sign*stroke, side*offset, 3.98, 2.54, w[4], y)
            yield box(sign*(11.24+forward)*.5, side*offset, (forward-11.24)*.5, 2.54, w[4], w[4]+6.29)
          }
        }
        yield box(0, 0, 3.4, 22, y + 3.7, y + 9)
        yield box(i === 0 ? 18 : -18, 0, 18, 13.48, y - 13, y + 14)
      }
    }
  }
}
