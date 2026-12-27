import type { LandData } from '../../land/field'
import type { SitePlan } from '../../simulation/sites'
import { concoursePlan, signs, surveyConcourse } from '../concourse/survey'
import { end, flank, local, nose } from '../concourse/access'
import { bearings, radius } from './bearings'
import { rightsOfWay, type Alignment } from './alignments'
import { finish } from '../../view/slices'
import { type reserves, reserveSteps } from './reserves'
import {
  deckHalf,
  guideway,
  surveyed,
  railHeight,
  type Ground,
  type Available,
  type Point,
  type IntercityPlan,
} from './survey'

const step = 774
// The coarse search leaves extra turning room. At a fixed station a
// circle around the largest design plus 8 m covers the whole building.
// The separate pickup parcel is surveyed on both sides below.
const setback = 121
const { halfX, halfZ } = concoursePlan.exchange
const stationRadius = Math.ceil(Math.hypot(halfX, halfZ)) + 8
const tau = Math.PI * 2
type Path = {
  points: Point[]
  stops: number[]
  direction: number
  height: number
  lastLevel: number
  cost: number
}
type Option = { line: Path; rank: number }
type Chart = ReturnType<typeof reserves>
export type IntercityNetwork = IntercityPlan &
  Pick<Chart, 'landside' | 'streetClear' | 'airClear' | 'roadDeck'> & { supports: Available }

// Coarse ground suitability. Both actual station footprints are surveyed
// again after curvature and the railway's finished profile are known.
function prospect({ clear, ground }: Chart, x: number, z: number, limit: number) {
  if (!clear(x, z, setback)) return Infinity
  const a = ground(x - 76, z),
    b = ground(x + 76, z),
    c = ground(x, z - 76),
    d = ground(x, z + 76),
    h = ground(x, z)
  const low = Math.min(a, b, c, d, h),
    range = Math.max(a, b, c, d, h) - low
  return low > 4 && range <= limit ? range : Infinity
}

// Sample a band surrounding the route head. Retain sites from all banks
// of the valley rather than choosing every terminal on the flattest parcel.
function origins(chart: Chart, reach: number, limit: number, offset: number) {
  const best = new Map<number, Path>()
  const gap = 315,
    n = Math.floor(reach / gap)
  for (let j = -n; j <= n; j++)
    for (let i = -n; i <= n; i++) {
      const x = (i + offset) * gap,
        z = (j - offset) * gap,
        d = Math.hypot(x, z)
      if (d > reach) continue
      const slope = prospect(chart, x, z, limit)
      if (!Number.isFinite(slope)) continue
      const key = Math.floor(x / 950) + Math.floor(z / 950) * 64
      const cost = d / 540 + slope * 0.49
      const height = chart.ground(x, z)
      if (!best.has(key) || best.get(key)!.cost > cost)
        best.set(key, { points: [[x, z]], stops: [0], cost, direction: 0, height, lastLevel: height })
    }
  return [...best.values()].sort((a, b) => a.cost - b.cost).slice(0, 157)
}

// Grow a small number of independent alignments. A 10.5 degree change
// over one chord leaves room for a railway curve and level station
// tangents. Check the interior of every chord: similar endpoint levels
// alone do not identify an intervening spur or ravine.
function extend(chart: Chart, path: Path, turn: number, limit: number): Path | undefined {
  const { ground, landside, offRoad } = chart
  const [x, z] = path.points.at(-1)!
  const k = path.points.length
  const heading = path.direction + turn
  const dx = Math.cos(heading) * step,
    dz = Math.sin(heading) * step
  const u = x + dx,
    v = z + dz
  const count = 14
  let last = path.height,
    low = last,
    high = last,
    roughness = 0
  if (!landside(u, v, 41) || Math.hypot(u, v) > 14800) return
  for (let j = 1; j <= count; j++) {
    const a = x + (dx * j) / count,
      b = z + (dz * j) / count
    if (j < count && !landside(a, b, 41)) return
    if (!offRoad(a, b, 32)) roughness += 4
    const y = ground(a, b)
    const gradient = Math.abs(y - last)
    if (!Number.isFinite(y) || y < 2 || gradient > 17) return
    roughness += Math.max(0, gradient - 1.75)
    low = Math.min(low, y)
    high = Math.max(high, y)
    last = y
  }
  if (high - low > 66 || Math.abs(last - path.height) > 50) return
  const since = k - path.stops.at(-1)!
  const room = step * since - 274
  const extra = Math.max(0, Math.abs(last - path.lastLevel) - room * 0.042)
  if (extra > 31) return
  const slope = since >= 2 && extra < 20 ? prospect(chart, u, v, limit) : Infinity
  const stop = Number.isFinite(slope) && (since >= 3 || slope < 14)
  if (!stop && since >= 4) return
  const cost =
    path.cost +
    roughness * 0.19 +
    (high - low) * 0.037 +
    extra * 0.3 +
    (k > 1 ? Math.abs(turn) * 3.5 : 0) +
    (stop ? slope * 0.15 : since >= 2 ? 1.6 : 0)
  return {
    points: [...path.points, [u, v]],
    stops: stop ? [...path.stops, k] : path.stops,
    lastLevel: stop ? last : path.lastLevel,
    height: last,
    cost,
    direction: heading,
  }
}

function* traverse(chart: Chart, reach: number, limit: number, offset: number) {
  let paths = origins(chart, reach, limit, offset)
  const options: Option[] = []
  const initial = Array.from({ length: 36 }, (_, i) => ((i + offset) * tau) / 36)
  const turns = [0, -0.183, 0.183]
  for (let i = 1; i <= 15 && paths.length; i++) {
    const next: Path[] = []
    let tested = 0
    for (const p of paths)
      for (const a of i === 1 ? initial : turns) {
        if ((++tested & 255) === 0) yield
        const q = extend(chart, p, a, limit)
        if (q) next.push(q)
      }
    next.sort((a, b) => a.cost - b.cost)
    paths = []
    const cells = new Set<number>()
    for (const p of next) {
      const [x, z] = p.points.at(-1)!
      const key =
        Math.floor(x / 850) + 128 * Math.floor(z / 850) + 16384 * Math.round((10 * p.direction) / tau)
      if (cells.has(key)) continue
      cells.add(key)
      paths.push(p)
      if (i >= 7 && p.stops.at(-1) === i && p.stops.length >= 4) {
        // Prefer a useful trunk with several neighbourhoods, but stop
        // before long remote extensions into expensive mountainous terrain.
        const rank = p.cost / i + 0.205 * Math.abs(i - 12) - p.stops.length * 0.14
        options.push({ line: p, rank })
      }
      if (paths.length >= 254) break
    }
  }
  return options.sort((a, b) => a.rank - b.rank)
}

function floorHeights({ points, stops }: Alignment, ground: Ground) {
  const headings = points.slice(1).map(([x, z], i) => Math.atan2(z - points[i][1], x - points[i][0]))
  return stops.map((i) => {
    const a = headings[Math.max(0, i - 1)],
      b = headings[Math.min(i, headings.length - 1)]
    const turn = Math.atan2(Math.sin(a) + Math.sin(b), Math.cos(a) + Math.cos(b))
    const [x, z] = points[i]
    const p = { x, z, turn, seed: 0, y: railHeight }
    const large = surveyConcourse(p, 'exchange', ground)
    const small = surveyConcourse(p, 'arcade', ground)
    const level = Math.max(-large.clearance, -small.clearance) + 0.85
    // Leave space for a usable street entrance before imposing the track
    // grade. The public stair can gain 4.2 m across the lobby apron. Only
    // raise the line when both sides would otherwise be above that limit.
    const court = signs.map((side) => {
      let top = -Infinity
      for (let v = halfZ + end; v >= concoursePlan.arcade.halfZ + nose; v -= 2) {
        for (let u = -flank; u <= flank; u += flank / 20) {
          const [a, b] = local(large.site, u, v * side)
          top = Math.max(top, ground(a, b))
        }
      }
      return top
    })
    return Math.max(level, Math.min(...court) + 0.85 - 4.2)
  })
}

// Never return a provisional route. Recheck every chord of the curved
// deck including the overrun buffers, and verify the entire support
// range of both station designs after the maximum grade is imposed.
function check(
  path: Alignment,
  seed: number,
  { ground, clear, landside, offRoad, formation }: Chart,
  index = 0,
) {
  const { points, stops } = path
  for (const i of stops) {
    if (!clear(points[i][0], points[i][1], stationRadius)) return
  }
  const floors = floorHeights(path, ground)
  const g = guideway({ seed, points, stops, floors }, formation, index)
  let span = 0
  for (const p of g.nodes) {
    if (!landside(p.x, p.z, deckHalf + 5) || p.y - ground(p.x, p.z) > 79) return
    // Short elevated crossings are admissible. No rail line may run
    // along a roadway or obstruct the clear span over it.
    if (!offRoad(p.x, p.z, deckHalf + 4)) {
      if ((span += 6) > 134) return
    } else span = 0
  }
  for (const p of g.stations) {
    if (!surveyConcourse(p, 'exchange', ground).fit || !surveyConcourse(p, 'arcade', ground).fit) return
  }
  const feet = bearings(g, ground, clear)
  for (let i = 1; i < feet.length; i++) if (feet[i].distance - feet[i - 1].distance > 118) return
  return g
}

function result(
  plan: IntercityPlan,
  { landside, streetClear, airClear, roadDeck }: Chart,
): IntercityNetwork {
  const feet = plan.guides.flatMap((g) => bearings(g, plan.ground, plan.clear).flatMap((p) => p.feet))
  const supports: Available = (x, z, r) => {
    for (const p of feet) {
      const h = r + radius
      if ((p.x - x) ** 2 + (p.z - z) ** 2 < h * h) return false
    }
    return true
  }
  return { ...plan, landside, supports, streetClear, airClear, roadDeck }
}

/** Coordinates in site metres (east, MSL, south), exactly like LandData.
 * Return true from avoid to reject an additional reserved disc. A region
 * with no feasible path remains unserved instead of tunnelling a train
 * through a slope or an occupied apron. */
export function intercityNetwork(data: LandData, site: SitePlan, avoid?: Available): IntercityNetwork {
  return finish(networkSteps(data, site, avoid))
}

export function* networkSteps(data: LandData, site: SitePlan, avoid?: Available) {
  const chart = yield* reserveSteps(data, site, avoid)
  yield
  const { ground, clear } = chart
  const seed = Math.imul(data.seed ^ 0x6381, 0x9e3779b1) >>> 0
  const reserved = rightsOfWay(data.theme, data.seed, data.globe)
  if (reserved) {
    const guides = []
    for (const [i, path] of reserved.entries()) {
      const g = check(path, (seed + Math.imul(i, 43019)) >>> 0, chart, guides.length)
      if (g) guides.push(g)
      yield
    }
    if (guides.length) return result(surveyed(guides, ground, clear), chart)
  }
  for (const [reach, limit, offset] of [
    [6900, 23, 0],
    [8800, 26, 0.39],
    [11500, 29, -0.31],
  ]) {
    const options = yield* traverse(chart, reach, limit, offset)
    for (const { line } of options.slice(0, 12)) {
      yield
      const g = check(line, seed, chart)
      if (g) return result(surveyed([g], ground, clear), chart)
    }
  }
  return result(surveyed([], ground, clear), chart)
}
