import { bump, bump_nearby, rubble_plan, solid_rock_epoch, solid_rocks } from '../../pkg/gravity.js'
import { person } from '../genesis/far.ts'
import { grow } from '../genesis/grow.ts'
import { wooded } from '../genesis/natives.ts'
import { chartVelocity } from '../land/prediction.ts'
import { offSite } from '../land/rubble.ts'
import { type Felled, type Hit, type Level, type Pose, type State } from './schema.ts'
import { decodeSite } from './sites.ts'
import { offsetOn } from './stations.ts'
import { treeRows, stood, type Trees } from './trees.ts'
import type { WorldKey } from './worlds.ts'
import type { Geometry } from './installation.ts'

// Rust keeps the surveyed buildings and rock shapes. This side grows the
// visible trunks. Only what the hull may touch in a step is ever made.

/** The plants of every world are grown with this number. */
const garden = 4101
/** Thinner stems bend away from a hull. */
const thinnest = 0.03
/** Nothing that grows or lies on the ground reaches higher. */
const tallest = 70

/** Points of the stems of a tree with their radii, as `pack.ts` draws them. */
export function stemsOf(species: number, x: number, z: number, height: number, seed: number): number[][] {
  const { g, key, setting } = person({ species, x, z, height, seed }, garden)
  const stems = grow(g, key, setting, height, 0).axes.filter((a) => a.order === 0 && a.radii[0] >= thinnest)
  return stems.slice(0, 4).map((a) => a.points.flatMap((p, i) => [...p, a.radii[i] * (i < 3 ? 1.5 - i / 6 : 1)]))
}

type Rock = { key: [number, number]; x: number; z: number; wide: number }
/** Side of a square of rocks. One takes about a millisecond to find. */
const square = 8
/** No rock reaches further from its middle, or higher. */
const largest = 4.5
type RockSurvey = { key: string; epoch: number; free: ReturnType<typeof offSite>; squares: Map<string, Rock[]> }
let rubble: RockSurvey | undefined
// The worker bounds individual rocks. The page bounds whole squares,
// including empty ones. Neither count predicts when the other rolls over.
function refresh(from: RockSurvey) {
  const epoch = solid_rock_epoch()
  if (epoch !== from.epoch) {
    from.squares.clear()
    from.epoch = epoch
  }
}
function rubbleOf(world: WorldKey, key: string) {
  if (rubble?.key === key) {
    refresh(rubble)
    return rubble
  }
  const site = world.port ? decodeSite(rubble_plan(key)) : undefined
  return (rubble = {
    key,
    epoch: solid_rock_epoch(),
    // The page draws none on sites and roads.
    free: site && offSite({ theme: world.theme as never, seed: world.seed, port: true, districts: site.districts, roads: site.roads }),
    squares: new Map(),
  })
}
function find(from: RockSurvey, i: number, j: number) {
  const name = i + ' ' + j,
    known = from.squares.get(name)
  if (known) return known
  if (from.squares.size > 4000) from.squares.clear()
  const rows = solid_rocks(from.key, i * square, j * square, square)
  refresh(from)
  const made: Rock[] = []
  for (let k = 0; k < rows.length; k += 5) {
    const [low, high, x, z, wide] = rows.subarray(k, k + 5)
    if (!from.free || from.free(x, z, wide)) made.push({ key: [low, high], x, z, wide })
  }
  from.squares.set(name, made)
  return made
}
/** The squares around a place, nearest first. */
function squares(x: number, z: number, reach: number) {
  const out: [number, number, number][] = []
  for (let i = Math.floor((x - reach) / square); i * square < x + reach; i++)
    for (let j = Math.floor((z - reach) / square); j * square < z + reach; j++) {
      const off = Math.hypot((i + 0.5) * square - x, (j + 0.5) * square - z)
      if (off < reach + 0.71 * square) out.push([off, i, j])
    }
  return out.sort((a, b) => a[0] - b[0])
}
/** Finds a square or two on the way ahead, so that no step has to find many. */
function scout(from: RockSurvey, x: number, z: number, reach: number) {
  let left = 2
  for (const [, i, j] of squares(x, z, reach)) {
    if (from.squares.has(i + ' ' + j)) continue
    find(from, i, j)
    if (!--left) return
  }
}

/** Fill one missing square per idle turn, nearest first. A live step
 * always surveys its complete footprint, even if interrupted. */
function idleSquares(from: RockSurvey, x: number, z: number, reach: number, limit = Infinity) {
  if (!Number.isFinite(x + z)) return
  const cells = squares(x, z, reach + largest + square).filter(([, i, j]) => !from.squares.has(i + ' ' + j))
  if (cells.length > limit) cells.length = limit
  if (!cells.length) return
  let at = 0
  return () => {
    if (rubble !== from || at === cells.length) return false
    const [, i, j] = cells[at++]
    find(from, i, j)
    return at < cells.length
  }
}

/** A cold low launch can need dozens of squares on its first thrust. */
export function launchRocks(world: WorldKey, state: State, over: number, reach: number) {
  if (world.port || world.theme === 'ocean' || !(over < reach + 2 * largest && reach > 0 && reach <= 64)) return
  const [x, z] = offsetOn(world.place, state)
  if (!Number.isFinite(x + z)) return
  return idleSquares(rubbleOf(world, JSON.stringify(world)), x, z, reach)
}

/** Rising ground can close the last few centimetres under horizontal
 * flight without any descent. Only extend an existing survey, at most
 * four missing squares per pilot reply, two cells ahead of the hull. */
export function approachRocks(world: WorldKey, state: State, over: number, reach: number) {
  const gap = over - (reach + 2 * largest)
  if (!rubble || world.port || world.theme === 'ocean' || !(reach > 0 && reach <= 64 && gap >= 0 && gap < .25)) return
  const [vx, , vz] = chartVelocity(world.place, state)
  const speed = Math.hypot(vx, vz)
  if (!(speed > 1 && gap < .01 * speed) || rubble.key !== JSON.stringify(world)) return
  const [x, z] = offsetOn(world.place, state)
  const lead = Math.min(1, 2 * square / speed)
  refresh(rubble)
  return idleSquares(rubble, x + vx * lead, z + vz * lead, reach, 4)
}

const grown = new Map<string, number[][]>()
const cell = 32
let forest: { x: number; z: number; of: Float32Array; near: number[] } | undefined
/** Places in the list of the trees whose trunks are near. */
function treesBy(list: Float32Array, x: number, z: number, reach: number) {
  const a = Math.round(x / cell) * cell,
    b = Math.round(z / cell) * cell
  if (forest?.of !== list || forest.x !== a || forest.z !== b) {
    const near = treeRows(list, a, b, 64, k => wooded(list[k + 4], list[k + 5]))
    forest = { x: a, z: b, of: list, near }
  }
  // Trunks lean by up to a third of their height.
  return forest.near.filter((k) => Math.hypot(list[k] - x, list[k + 1] - z) < reach + 0.3 * list[k + 5])
}
function stemsAt(list: Float32Array, k: number) {
  const name = list[k] + ' ' + list[k + 1]
  let stems = grown.get(name)
  if (!stems) {
    if (grown.size > 2000) grown.clear()
    grown.set(name, (stems = stemsOf(list[k + 4], list[k], list[k + 1], list[k + 5], list[k + 6])))
  }
  return stems
}

// A fixed-width numeric header followed by all knots in stem order. The
// worker makes a synchronous WASM call, so the same scratch space can serve
// the following step. Preserve the original ids used to identify fallen trees.
let packed = new Float64Array(0)
function pack(stems: { id: number; east_m: number; south_m: number; knots: number[] }[]) {
  let size = 0
  for (const s of stems) size += 4 + s.knots.length
  if (size > packed.length) packed = new Float64Array(size)
  let k = 0
  for (const s of stems) {
    packed[k++] = s.id
    packed[k++] = s.east_m
    packed[k++] = s.south_m
    packed[k++] = s.knots.length / 4
    packed.set(s.knots, k)
    k += s.knots.length
  }
  return packed.subarray(0, size)
}

export type Step = {
  world: WorldKey
  /** Height over the ground, and from the middle of the ship to its furthest point. */
  over_m: number
  reach_m: number
  from: State
  to: State
  pose: Pose
  turned: Pose
  mass_kg: number
  inertia_kg_m2: number
  balance?: Geometry
  lost: number[]
  /** Current condition and original dry mass determine how much a foil can take. */
  wear?: Level[]
  dry_kg?: number
  /** The descent step handles terrain and gear, leaving buildings to the hull sweep. */
  structures?: boolean
  /** The parts of the hull as text. */
  parts: string
  trees?: Trees
  felled: readonly Felled[]
}
export type Bump = Pick<State, 'position_m' | 'velocity_m_s'> & Pick<Pose, 'attitude_xyzw' | 'omega_rad_s'> & { hits: Hit[]; felled: Felled[] }

function nearby(s: Step, step_s: number) {
  const key = JSON.stringify(s.world)
  const [x, z] = offsetOn(s.world.place, s.from),
    [x1, z1] = offsetOn(s.world.place, s.to)
  const distance = Math.hypot(x1 - x, z1 - z)
  const reach = s.reach_m + distance
  const from = rubbleOf(s.world, key)
  // Forecast two squares ahead at low speed. A full second at speed
  // puts the guesses hundreds of metres past a bend or sudden stop.
  // Allow at least two integration steps, at most the original second.
  const lead = distance > 0 ? Math.min(1, Math.max(0.1, 2 * step_s, (2 * square * step_s) / distance)) : 1
  const band = s.reach_m + 2 * largest
  const falling = (Math.hypot(...s.from.position_m) - Math.hypot(...s.to.position_m)) / step_s
  // Warm a cold rock field on the first descent as early as before.
  // The exact current footprint below is independent of every forecast.
  if (s.over_m < band + Math.max(0, falling) * (from.squares.size ? lead : 1)) {
    const ahead = lead / step_s
    scout(from, x + (x1 - x) * ahead, z + (z1 - z) * ahead, reach + largest + square)
  }
  let epoch = from.epoch
  const stones =
    s.over_m < band
      ? squares(x, z, reach + largest)
          .flatMap(([, i, j]) => find(from, i, j))
          .filter((r) => Math.hypot(r.x - x, r.z - z) < reach + r.wide)
          .slice(0, 256)
      : []
  // A cell fetched late in this sweep can retire earlier registrations.
  // Restore only selected rocks, in the original collision order.
  // If that last batch nearly filled the registry, finish once more
  // with the fresh registry. Never spin if a survey exceeds capacity.
  for (let attempt = 0; from.epoch !== epoch; attempt++) {
    if (attempt === 2) throw Error('Too many rocks in a single collision sweep')
    epoch = from.epoch
    for (const r of stones) find(from, Math.floor(r.x / square), Math.floor(r.z / square))
  }
  const list = s.trees && JSON.stringify(s.trees.world) === key ? s.trees.list : undefined
  const standing = (k: number) => !s.felled.some((f) => stood(f, list![k], list![k + 1]))
  const near = list ? treesBy(list, x, z, reach).filter(standing) : []
  const trunks = near.flatMap((id) => stemsAt(list!, id).map((knots) => ({ id, east_m: list![id], south_m: list![id + 1], knots })))
  return { stones, trunks, list }
}

// Select once for either the standalone hull cast or the joint debris
// pass. The packed stems borrow the same scratch buffer until the next
// survey. Both callers consume them synchronously.
export function survey(s: Step) {
  const step_s = s.to.time_s - s.from.time_s
  const structures = !!(s.structures && s.world.port)
  if (!(step_s >= 0 && step_s <= 1)) return
  // A tower may rise hundreds of metres above the ground beneath the
  // centreline. That pass needs neither a rock survey nor a forest.
  const ground = step_s > 0 && s.over_m <= tallest + s.reach_m
  if (!ground && !structures) return
  const { stones, trunks, list } = ground ? nearby(s, step_s) : { stones: [], trunks: [], list: undefined }
  if (!structures && !stones.length && !trunks.length) return
  return {
    site: { structures, rocks: stones.map((r) => r.key) },
    packed: trunks.length ? pack(trunks.slice(0, 256)) : undefined,
    list,
    time: s.to.time_s,
  }
}
export type Survey = NonNullable<ReturnType<typeof survey>>
export type Fall = { id: number; way: [number, number]; speed_m_s: number }
export function fallen({ list, time }: Survey, events: Fall[]): Felled[] {
  if (!list || !events.length) return []
  const once = events.filter((f, i) => events.findIndex((g) => g.id === f.id) === i)
  return once.map((f) => ({ at: [list[f.id], list[f.id + 1]], height_m: list[f.id + 5], way: f.way, speed_m_s: f.speed_m_s, time_s: time }))
}

/** What a step of flight runs into, and where it ends then. */
export function collide(s?: Step): Bump | undefined {
  if (!s) return
  const targets = survey(s)
  if (!targets) return
  const end = (state: State, pose: Pose) => ({ position_m: state.position_m, velocity_m_s: state.velocity_m_s, attitude_xyzw: pose.attitude_xyzw })
  const request = JSON.stringify({
    world: s.world,
    time_s: s.from.time_s,
    step_s: s.to.time_s - s.from.time_s,
    from: end(s.from, s.pose),
    to: end(s.to, s.turned),
    omega_rad_s: s.turned.omega_rad_s,
    mass_kg: s.mass_kg,
    inertia_kg_m2: s.inertia_kg_m2,
    balance: s.balance,
    lost: s.lost,
    wear: s.wear,
    dry_kg: s.dry_kg,
    structures: targets.site.structures || undefined,
    rocks: targets.site.rocks,
    trunks: [],
  })
  const step = `${request.slice(0, -1)},"parts":${s.parts}}`
  const reply = targets.packed ? bump_nearby(step, targets.packed) : bump(step)
  if (!reply) return
  const out = JSON.parse(reply) as Omit<Bump, 'felled'> & { felled: Fall[] }
  return { ...out, felled: fallen(targets, out.felled) }
}
