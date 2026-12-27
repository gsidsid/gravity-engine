import { beforeCapital } from '../../urban/chart'
import { finish } from '../../view/slices'
import { serviceLanes } from '../../berths/connections'
import { aprons, field } from '../../berths/reserve'
import { routes } from '../../districts/routes'
import { portSite, elevation, type LandData } from '../../land/field'
import { planAirTraffic } from '../../simulation/aviation'
import { structures, urbanStructures, type SitePlan } from '../../simulation/sites'
import type { Available, Ground } from './survey'

type Road = {
  deck?: readonly number[]
  a: readonly number[]
  b: readonly number[]
  half: number
  endHalf: number
}

type Obstacle = {
  x: number
  z: number
  u: number
  v: number
  half: number
  scale: number
  deck?: readonly number[]
  c?: number
  s?: number
}

// Use a broad phase across all structures, pavement and reserved air
// lanes. The city road shader's short-range lookup cannot see a road
// under an overhang 100 m away from the station centre.
function exclusion() {
  const cells = new Map<number, Obstacle[]>()
  const bin = (n: number) => Math.floor(n / 256)
  function add(shape: Obstacle, x: number, z: number, u: number, v: number) {
    for (let i = bin(x - u); i <= bin(x + u); i++)
      for (let j = bin(z - v); j <= bin(z + v); j++) {
        const key = i + 65536 * j
        let bucket = cells.get(key)
        if (!bucket) cells.set(key, (bucket = []))
        bucket.push(shape)
      }
  }
  function block(x: number, z: number, u: number, v: number) {
    add({ x, z, u, v, half: 0, scale: 0 }, x, z, u, v)
  }
  function rotated(x: number, z: number, u: number, v: number, c: number, s: number) {
    add(
      { x, z, u, v, half: 0, scale: 0, c, s },
      x,
      z,
      Math.abs(c) * u + Math.abs(s) * v,
      Math.abs(s) * u + Math.abs(c) * v,
    )
  }
  function strip(x: number, z: number, u: number, v: number, half: number, deck?: readonly number[]) {
    // Capsules include both ends, even on a short dead-end siding.
    if (!(u * u + v * v > 1e-6)) return block(x, z, half, half)
    add(
      { x, z, u, v, half, deck, scale: 1 / (u * u + v * v) },
      x + u / 2,
      z + v / 2,
      Math.abs(u) / 2 + half,
      Math.abs(v) / 2 + half,
    )
  }
  const open: Available = (x, z, r) => {
    for (let i = bin(x - r); i <= bin(x + r); i++)
      for (let j = bin(z - r); j <= bin(z + r); j++) {
        const cell = cells.get(i + 65536 * j)
        if (!cell) continue
        for (const b of cell) {
          const u = x - b.x,
            v = z - b.z
          if (b.c !== undefined && b.s !== undefined) {
            if (Math.abs(b.c * u - b.s * v) <= b.u + r && Math.abs(b.s * u + b.c * v) <= b.v + r)
              return false
          } else if (!b.scale) {
            if (Math.abs(u) <= b.u + r && Math.abs(v) <= b.v + r) return false
          } else {
            const t = Math.max(0, Math.min(1, (u * b.u + v * b.v) * b.scale))
            const du = u - t * b.u,
              dv = v - t * b.v,
              h = b.half + r
            if (du * du + dv * dv <= h * h) return false
          }
        }
      }
    return true
  }
  // A narrow road cut can be absent from the coarse terrain survey.
  // Maintain headroom above its surveyed deck, including both shoulders.
  function roadLevel(x: number, z: number) {
    let top = -Infinity
    const cell = cells.get(bin(x) + 65536 * bin(z))
    if (cell)
      for (const b of cell) {
        if (!b.deck) continue
        const u = x - b.x,
          v = z - b.z
        const t = Math.max(0, Math.min(1, (u * b.u + v * b.v) * b.scale))
        if ((u - t * b.u) ** 2 + (v - t * b.v) ** 2 > b.half * b.half) continue
        top = Math.max(top, b.deck[0] + (b.deck[1] - b.deck[0]) * t)
      }
    return top
  }
  return { block, strip, open, rotated, roadLevel }
}

export function reserves(data: LandData, site: SitePlan, avoid?: Available) {
  return finish(reserveSteps(data, site, avoid))
}
export function* reserveSteps(data: LandData, site: SitePlan, avoid?: Available) {
  site=beforeCapital(site)
  const ground: Ground = (x, z) => elevation(data, x, z)
  const { axis, vertices, theme } = data
  const port = portSite(theme),
    air = field(theme)
  const { block, open } = exclusion()
  const buildings = exclusion()
  const airways = exclusion()
  const roadways = exclusion()
  // Never cross a runway axis, including distant final approach. Reserve
  // uncluttered apertures and launch space around the outlying stands.
  block(0, 0, 245, Math.max(Math.abs(axis[0]), axis[axis.length - 1]))
  block(port.center[0], port.center[1], port.half[0] + 50, port.half[1] + 50)
  for (const [x, z, u, v] of air.areas) block(x, z, u + 46, v + 46)
  for (const [x, z, u, v] of air.piers) block(x, z, u + 30, v + 30)
  for (const [x, z] of air.bays) block(x, z, 242, 242)
  for (const [x, z] of air.pads) block(x, z, 166, 166)
  for (const [x, z, r] of site.pads ?? []) block(x, z, r + 122, r + 122)
  for (const [x, z, u, v] of site.terraces ?? []) block(x, z, u + 140, v + 140)
  if (air.capital) {
    const { x, z, wing, end } = air.capital
    block(x, z, wing + 194, end + 194)
  }
  if (air.carrier) {
    const [x, z, r] = air.carrier
    block(x, z, r + 244, r + 244)
  }
  for (const { x, z } of aprons(theme, site.districts)) block(x, z, 60, 60)
  for (const d of site.districts) {
    block(d.x, d.z, d.halfX + 26, d.halfZ + 26)
    if (d.hub && d.pad) block(d.hub[0], d.hub[1], d.pad + 96, d.pad + 96)
  }
  // Urban lots have a rotated index below. Counting their coarse
  // axis-aligned hologram envelopes again would block the side streets.
  const { stationLots: _lots, stationBoxes: _boxes, ...town } = site
  const { halls: _halls, urban: _urban, courts: _courts, landings: _stops, overlooks: _overlooks, ...primary } = town
  for (const {
    block: [x, z, u, v],
  } of structures(primary))
    block(x, z, u + 14, v + 14)
  yield
  let count = 0
  for (const {
    box: [x, z, u, v, , , c, s],
  } of urbanStructures(town)) {
    if ((++count & 511) === 0) yield
    // Reserve even the far corner of an obliquely surveyed tower.
    buildings.rotated(x, z, u, v, c, s)
  }
  yield
  const network = routes(data)
  yield
  function road({ a, b, half, endHalf, deck }: Road) {
    roadways.strip(a[0], a[1], b[0] - a[0], b[1] - a[1], Math.max(half, endHalf) + 7, deck)
  }
  for (const piece of site.roads ?? network.sections) {
    road(piece)
    if ((++count & 511) === 0) yield
  }
  for (const piece of serviceLanes(data)) road(piece)
  for (const piece of network.courts) road(piece)
  yield
  const flights = planAirTraffic(town, { east: axis, south: axis, vertices }, data.seed)
  for (const { east, south, dx, dz, bend } of flights)
    airways.strip(east, south, dx, dz, Math.abs(bend) + 52)
  const unoccupied: Available = (x, z, r) =>
    Math.min(x, z) - r > axis[0] &&
    Math.max(x, z) + r < axis[axis.length - 1] &&
    open(x, z, r) &&
    !avoid?.(x, z, r)
  const landside: Available = (x, z, r) =>
    unoccupied(x, z, r) && buildings.open(x, z, r + 6) && airways.open(x, z, r)
  // A pickup lane can continue beneath a high flyover. Reserve the
  // full 34 m aerial envelope above its 5.5 m lights and either verge.
  // Drift is perpendicular to the chord and the height arc is concave,
  // so the lower of the endpoint heights bounds the whole interval.
  function streetClear(x: number, z: number, r: number, joining: boolean) {
    return unoccupied(x, z, r) && buildings.open(x, z, r + 1) && (joining || roadways.open(x, z, r))
  }
  function airClear(x: number, z: number, y: number) {
    const radius = 34 + 5.5 + 4
    for (const { east, south, dx, dz, bend, length, low, high, lift } of flights) {
      const a = x - east,
        b = z - south
      if (Math.abs(a * dz - b * dx) > length * (radius + Math.abs(bend))) continue
      const d = (a * dx + b * dz) / length
      if (d < -radius || d > length + radius) continue
      const altitude = (u: number) => low + u * (high - low) + 4 * lift * u * (1 - u)
      if (
        y + 40 >
        Math.min(
          altitude(Math.max(0, (d - radius) / length)),
          altitude(Math.min(1, (d + radius) / length)),
        )
      )
        return false
    }
    return true
  }
  const clear: Available = (x, z, r) => landside(x, z, r) && roadways.open(x, z, r)
  const formation: Ground = (x, z) => Math.max(ground(x, z), roadways.roadLevel(x, z) + 1.1)
  return {
    ground,
    clear,
    landside,
    offRoad: roadways.open,
    formation,
    streetClear,
    airClear,
    roadDeck: network.deck,
  }
}
