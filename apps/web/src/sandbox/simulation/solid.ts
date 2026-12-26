import { bump, site_plan, solid_rocks } from '../../pkg/gravity.js'
import { person } from '../genesis/far.ts'
import { grow } from '../genesis/grow.ts'
import { wooded } from '../genesis/natives.ts'
import { offSite } from '../land/rubble.ts'
import { spin } from './frames.ts'
import { RADIUS, type Felled, type Hit, type Pose, type State, type Triple } from './schema.ts'
import { decodeSite } from './sites.ts'
import { row, type Trees } from './trees.ts'
import type { WorldKey } from './worlds.ts'

// What stands around a ship and gives no way: the rocks and trunks that are
// drawn there. Rust holds the shapes of the rocks, this grows the trunks. Only
// what the hull may touch in a step is ever made.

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

/** East and south in the landing chart. */
function chart([x, y, z]: Triple, time_s: number): [number, number] {
  const c = Math.cos(spin * time_s),
    s = Math.sin(spin * time_s)
  const out = x * c + y * s
  return [((y * c - x * s) * RADIUS) / out, (-z * RADIUS) / out]
}

type Spot = { x: number; z: number; key: string }
const cell = 32
let rocks: (Spot & { list: { key: [number, number]; x: number; z: number; wide: number }[] }) | undefined
let clear: { key: string; free: ReturnType<typeof offSite> } | undefined
function rocksNear(world: WorldKey, key: string, x: number, z: number, reach: number) {
  const a = Math.round(x / cell) * cell,
    b = Math.round(z / cell) * cell
  // A step that needs more than its cell asks for just that.
  const far = Math.max(48, reach + cell * 0.71)
  if (rocks?.key !== key || rocks.x !== a || rocks.z !== b || far > 48) {
    if (clear?.key !== key) {
      const site = world.port ? decodeSite(site_plan(key)) : undefined
      clear = {
        key,
        free: site && offSite({ theme: world.theme as never, seed: world.seed, port: true, districts: site.districts, roads: site.roads }),
      }
    }
    const { free } = clear
    const rows = solid_rocks(key, a, b, Math.min(100, far))
    const list = Array.from({ length: rows.length / 5 }, (_, i) => rows.subarray(5 * i, 5 * i + 5))
    rocks = {
      key,
      x: a,
      z: b,
      list: list
        .filter(([, , x, z, wide]) => !free || free(x, z, wide))
        .map(([low, high, x, z, wide]) => ({ key: [low, high], x, z, wide })),
    }
  }
  return rocks.list.filter((r) => Math.hypot(r.x - x, r.z - z) < reach + r.wide)
}

const grown = new Map<string, number[][]>()
let forest: (Spot & { of: Float32Array; near: number[] }) | undefined
/** Places in the list of the trees whose trunks are near. */
function treesBy(list: Float32Array, x: number, z: number, reach: number) {
  const a = Math.round(x / cell) * cell,
    b = Math.round(z / cell) * cell
  if (forest?.of !== list || forest.x !== a || forest.z !== b) {
    const near: number[] = []
    for (let k = 0; k < list.length; k += row)
      if (Math.abs(list[k] - a) < 64 && Math.abs(list[k + 1] - b) < 64 && wooded(list[k + 4], list[k + 5])) near.push(k)
    forest = { key: '', x: a, z: b, of: list, near }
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
  lost: number[]
  /** The parts of the hull as text. */
  parts: string
  trees?: Trees
  felled: readonly Felled[]
}
export type Bump = Pick<State, 'position_m' | 'velocity_m_s'> & Pick<Pose, 'attitude_xyzw' | 'omega_rad_s'> & { hits: Hit[]; felled: Felled[] }

/** What a step of flight runs into, and where it ends then. */
export function collide(s: Step): Bump | undefined {
  const step_s = s.to.time_s - s.from.time_s
  if (!(step_s > 0 && step_s <= 1) || s.over_m > tallest + s.reach_m) return
  const key = JSON.stringify(s.world)
  const [x, z] = chart(s.from.position_m, s.from.time_s),
    [x1, z1] = chart(s.to.position_m, s.to.time_s)
  const reach = s.reach_m + Math.hypot(x1 - x, z1 - z)
  const stones = s.over_m < 2 * s.reach_m + 20 ? rocksNear(s.world, key, x, z, reach) : []
  const list = s.trees && JSON.stringify(s.trees.world) === key ? s.trees.list : undefined
  const standing = (k: number) => !s.felled.some((f) => f.at[0] === list![k] && f.at[1] === list![k + 1])
  const near = list ? treesBy(list, x, z, reach).filter(standing) : []
  const trunks = near.flatMap((id) => stemsAt(list!, id).map((knots) => ({ id, east_m: list![id], south_m: list![id + 1], knots })))
  if (!stones.length && !trunks.length) return
  const end = (state: State, pose: Pose) => ({ position_m: state.position_m, velocity_m_s: state.velocity_m_s, attitude_xyzw: pose.attitude_xyzw })
  const request = JSON.stringify({
    world: s.world,
    time_s: s.from.time_s,
    step_s,
    from: end(s.from, s.pose),
    to: end(s.to, s.turned),
    omega_rad_s: s.turned.omega_rad_s,
    mass_kg: s.mass_kg,
    inertia_kg_m2: s.inertia_kg_m2,
    lost: s.lost,
    rocks: stones.slice(0, 256).map((r) => r.key),
    trunks: trunks.slice(0, 256),
  })
  const reply = bump(`${request.slice(0, -1)},"parts":${s.parts}}`)
  if (!reply) return
  const out = JSON.parse(reply) as Omit<Bump, 'felled'> & { felled: { id: number; way: [number, number]; speed_m_s: number }[] }
  const once = out.felled.filter((f, i) => out.felled.findIndex((g) => g.id === f.id) === i)
  return {
    ...out,
    felled: once.map((f) => ({ at: [list![f.id], list![f.id + 1]], height_m: list![f.id + 5], way: f.way, speed_m_s: f.speed_m_s, time_s: s.to.time_s })),
  }
}
