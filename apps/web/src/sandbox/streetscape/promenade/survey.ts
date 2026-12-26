import type { Fronts } from '../../districts'
import type { District } from '../../simulation/sites'
import { courtyard, standApproach } from '../../districts/courtyard'
import { routes } from '../../districts/routes'
import { portSite, type LandData } from '../../land/field'
import { elevation } from '../../simulation/relief'
import { mount, type Spot } from '../placement'

export type Point = [east: number, south: number]
type Axis = { x: number; z: number; s: number; c: number }
export type Threshold = Axis & { residential: boolean; left: number; right: number }
type Strip = { a: Point; b: Point; half: number }
export type Feature = Axis & Spot & { half: Point; use: 'garden' | 'porch'; tile: number }
export type Neighbourhood = {
  site: District
  tile: number
  doors: Threshold[]
  features: Feature[]
  trails: Strip[]
  streets: Strip[]
}

export function local(axis: Axis, a: number, b: number): Point {
  return [axis.x + axis.c * a + axis.s * b, axis.z - axis.s * a + axis.c * b]
}
export function project(axis: Axis, x: number, z: number): Point {
  const u = x - axis.x,
    v = z - axis.z
  return [axis.c * u - axis.s * v, axis.s * u + axis.c * v]
}

export function grade(data: LandData) {
  const surface = { east: data.axis, south: data.axis, vertices: data.vertices }
  const roads = routes(data, portSite(data.theme))
  // The centreline API excludes marked pedestrian links at the pad.
  // Include their true swept radius so no raised curb crosses the lane.
  const aisles = (data.districts ?? []).flatMap((site) => {
    const end = site.stop
    if (!end || !site.hub || !site.pad) return []
    const [x, z] = site.hub,
      dx = end[0] - x,
      dz = end[1] - z
    const length = Math.hypot(dx, dz)
    if (length < 0.001) return []
    return [
      {
        x,
        z,
        dx: dx / length,
        dz: dz / length,
        start: site.pad + 2.78,
        length,
        radius: site.pad,
        open: !!standApproach(site),
        equipment: site.openGround && (site.pad === 24 || site.pad === 32),
      },
    ]
  })
  return {
    height: (x: number, z: number) => elevation(surface, x, z),
    // Vegetation clearance includes an extra 4.2 m shoulder. The
    // pavement must touch the actual edge painted in streets.ts.
    edge: (x: number, z: number) => {
      let edge = Math.min(40, roads.roadClearance(x, z) + 4.2)
      for (const l of aisles) {
        const a = x - l.x,
          b = z - l.z
        if (Math.abs(a) > l.length + 43 || Math.abs(b) > l.length + 43) continue
        const u = a * l.dz - b * l.dx,
          v = a * l.dx + b * l.dz
        if (l.open) {
          const f = Math.max(l.start, Math.min(l.length, v))
          edge = Math.min(edge, Math.hypot(a - l.dx * f, b - l.dz * f) - 2.78)
        }
        if (l.equipment) {
          // A powered tug occupies the apron shoulder beside the walk.
          edge = Math.min(
            edge,
            Math.max(Math.abs(u - 5.71) - 2.52, Math.abs(v - l.radius - 1.204) - 1.997),
          )
        }
      }
      return edge
    },
  }
}

export type Grade = ReturnType<typeof grade>
export function buildingClearance(site: District, x: number, z: number) {
  let free = Math.min(site.halfX - Math.abs(x - site.x), site.halfZ - Math.abs(z - site.z))
  for (const b of site.blocks)
    free = Math.min(free, Math.max(Math.abs(x - b[0]) - b[2], Math.abs(z - b[1]) - b[3]))
  return free
}

// The cafe and tree need real soil clear of safety circles, the vehicle
// formation and all existing structural spans. Sampling a 1.2 m lattice
// with a larger margin than the cell radius protects the entire deck.
function fits(site: District, land: Grade, trial: Feature) {
  const [w, l] = trial.half
  const n = Math.ceil((w * 2) / 1.2),
    m = Math.ceil((l * 2) / 1.2)
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= m; j++) {
      const [x, z] = local(trial, ((i / n) * 2 - 1) * w, ((j / m) * 2 - 1) * l)
      if (buildingClearance(site, x, z) < 0.941 || land.edge(x, z) < 1.137) return false
      if (site.spans?.some(([a, b, u, v]) => Math.abs(a - x) < u + 1.5 && Math.abs(b - z) < v + 1.5))
        return false
      // A manufactured outdoor room cannot bridge an unmeasured drop.
      // The footway can still follow the slope when a deck cannot fit.
      if (!(Math.abs(land.height(x, z) - trial.position[1] + 0.171) < 0.091)) return false
    }
  return true
}

// Extend the garden return to a different section of navigable pavement.
// Fit the turn and both verges before admitting the path. A failed search
// leaves a self-contained terrace rather than a dead end in vegetation.
function trail(feature: Feature, site: District, terrain: Grade, streets: Strip[]) {
  const join = local(feature, 0, -feature.half[1] + 0.71)
  let score = Infinity
  let best: Strip[] = []
  for (const { a, b, half } of streets) {
    const dx = b[0] - a[0],
      dz = b[1] - a[1],
      length = Math.hypot(dx, dz)
    if (length < 14) continue
    const approach = local(feature, 0, -feature.half[1] - 11.9)
    const f = Math.min(
      0.93,
      Math.max(0.07, ((approach[0] - a[0]) * dx + (approach[1] - a[1]) * dz) / (length * length)),
    )
    const east = a[0] + dx * f,
      south = a[1] + dz * f
    const gap = Math.hypot(join[0] - east, join[1] - south)
    if (gap < half + 13 || gap > 74 || gap > score) continue
    const t = (half + 1.681) / gap
    const end: Point = [east + (join[0] - east) * t, south + (join[1] - south) * t]
    const [ex, ez] = project(feature, ...end)
    if (ez > -feature.half[1] - 3.41) continue
    const span = Math.hypot(ex, ez + feature.half[1])
    const trace: Strip[] = []
    let last = join
    let height = terrain.height(...join)
    const pieces = Math.ceil(span / 1.27)
    for (let k = 1; k <= pieces; k++) {
      const u = k / pieces
      const v = 1 - u
      const q = local(
        feature,
        ex * (u * u * (2 - u)) + 0.016 * span * Math.sin(2 * Math.PI * u),
        (-feature.half[1] + 0.71) * v + ez * u - 0.32 * Math.min(span, 19) * v * u,
      )
      const h = terrain.height(...q)
      if (
        terrain.edge(...q) < 0.72 ||
        buildingClearance(site, ...q) < 2 ||
        !(Math.abs(h - height) < 0.087 * Math.hypot(last[0] - q[0], last[1] - q[1]))
      )
        break
      trace.push({ a: last, b: q, half: 1.173 })
      height = h
      last = q
    }
    if (trace.length === pieces) {
      score = gap
      best = trace
    }
  }
  return best
}

// Attach an arrival ramp to the service road wherever it actually passes
// the threshold. A bus stop on the road itself receives only a drop kerb.
export function survey(data: LandData, fronts: Fronts, land = grade(data)) {
  const out: Neighbourhood[] = []
  for (const [tile, site] of (data.districts ?? []).entries()) {
    if (!site.openGround || site.outpost || site.kind !== 'habitat' || !site.hub) continue
    const streets = courtyard(site).paths
    if (!streets.length) continue
    const doors: Threshold[] = [],
      features: Feature[] = []
    const records = [
      ...fronts.lobby.filter((q) => q.tile === tile).map((l) => ({ l, residential: true })),
      ...fronts.platform.filter((q) => q.tile === tile).map((l) => ({ l, residential: false })),
    ]
    records.sort(
      (a, b) =>
        Number(b.residential) - Number(a.residential) ||
        a.l.block[0] - b.l.block[0] ||
        a.l.block[1] - b.l.block[1],
    )
    for (const { l, residential } of records) {
      const [x, z] = l.block,
        c = Math.cos(l.turn),
        s = Math.sin(l.turn)
      const axis = { x, z, c, s }
      const span = (side: number) => {
        for (let i = 0; i <= 6; i++) {
          const offset = 7.1 + i * 0.95
          const r = land.edge(...local(axis, side * offset, -6.26))
          if (r < 1.87) return offset + 1.41
        }
        return 7.21
      }
      doors.push({ ...axis, residential, left: span(-1), right: span(1) })
    }
    for (const use of ['garden', 'porch'] as const) {
      const main = use === 'garden'
      const w = main ? 11.43 : 6.946,
        depth = main ? 7.17 : 4.342
      for (const { l, residential } of records) {
        if (features.length >= 3) break
        const shift = main ? 5.18 : 1.19
        // Favour the side away from the adjacent freight door.
        for (const side of residential ? [-1, 1] : [1, -1]) {
          const location = mount(l, side * shift, 0.171, -5.52 - depth)
          const [x, , z] = location.position
          if (features.some((o) => Math.hypot(x - o.x, z - o.z) < 46)) continue
          const feature: Feature = {
            ...location,
            tile,
            use,
            x,
            z,
            half: [w, depth],
            s: Math.sin(l.turn),
            c: Math.cos(l.turn),
          }
          if (fits(site, land, feature)) {
            features.push(feature)
            break
          }
        }
        if (main && features.length) break
      }
    }
    const garden = features.find((f) => f.use === 'garden')
    const trails = garden ? trail(garden, site, land, streets) : []
    if (doors.length) out.push({ site, tile, doors, features, trails, streets })
  }
  return out
}

export function busiest(rows: Neighbourhood[]) {
  // A staffed operation needs both a walk-through link and a sizeable
  // residential catchment. Never put a counter in a cabin or bus shelter.
  return rows
    .filter((d) => d.trails.length && d.doors.length >= 8 && (d.site.pad ?? 0) >= 24)
    .sort((a, b) => b.doors.length - a.doors.length || a.site.seed - b.site.seed)[0]
    ?.features.find((f) => f.use === 'garden')
}
