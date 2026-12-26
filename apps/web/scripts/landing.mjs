// Shared by the landing checks: the ground that holds a ship, read through the
// production worker, and the ground that the renderer draws from the same worker.
import { existsSync, readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { descent, ground_tile, initSync } from '../src/pkg/gravity.js'
import { cell, decode, quads } from '../src/sandbox/land/tile.ts'
import { add, cross, initialPose, scale, spin, unit } from '../src/sandbox/simulation/frames.ts'
import { launchParameters } from '../src/sandbox/simulation/launch.ts'
import { goTo } from '../src/sandbox/simulation/body.ts'
import { RADIUS, preset } from '../src/sandbox/simulation/schema.ts'
import { attitudeOn, directionOn } from '../src/sandbox/simulation/stations.ts'
import { siteFor } from '../src/sandbox/simulation/worlds.ts'

initSync({ module: readFileSync(new URL('../src/pkg/gravity_bg.wasm', import.meta.url)) })

/** Six kinds of land, each with the seed that its flights use. */
export const worlds = { alpine: 7, dune: 77, ice: 50, meadow: 26, marsh: 38, badlands: 39 }
/** Seeds that no flight uses, so nobody has tuned the land for them. */
const others = [1234, 4_000_000_000]
/** Every kind of land with every seed. */
export const lands = Object.entries(worlds).flatMap(([theme, seed]) =>
  [seed, ...others].map((seed) => ({ theme, seed, port: false })),
)
export const name = ({ theme, seed }) => `${theme} ${seed}`
/** Edge of the landing patch, in metres from the site. */
export const reach = 20_544

/** Known faults run and are reported, but do not fail the suite until they are
 * fixed. `GRAVITY_FAULTS=1` makes each of them fail. */
export const fault = (reason) => (process.env.GRAVITY_FAULTS ? {} : { todo: reason })

export function stream(seed) {
  let value = (seed % 2147483646) + 1
  const next = () => (value = (value * 16807) % 2147483647) / 2147483647
  return { next, range: (low, high) => low + (high - low) * next() }
}

/** The worst value of a kind, and where it was. */
export function worst() {
  const found = { value: 0, at: '', count: 0 }
  return Object.assign(found, {
    add(value, at) {
      found.count++
      if (!(value <= found.value)) Object.assign(found, { value, at })
    },
    toString: () => `${found.value.toFixed(3)} at ${JSON.stringify(found.at)} (${found.count} samples)`,
  })
}

/** A wild flight on the small world that it had before the globe, for checks that
 * need ground they know. */
export const older = (mission) => launchParameters(`?flight=${mission}&globe=0`).setup

/** The usual flight of a mission, and one that nobody has tuned the land for: another
 * place on the globe, or another seed where a world has only one place. */
export const flights = (mission) => {
  const setup = preset(mission)
  return [setup, { ...setup, ...(siteFor(mission, 1) ?? { seed: 1234 }) }]
}

/** The state of a ship over a place of the chart at `site`, at rest on the turning
 * planet except for `vertical`. */
export function state(east, south, altitude, vertical = 0, site = undefined) {
  const up = directionOn(site, east, south)
  const position_m = scale(up, RADIUS + altitude)
  const velocity_m_s = add(cross([0, 0, spin], position_m), scale(up, vertical))
  return { position_m, velocity_m_s, time_s: 0, fuel_kg: 1350 }
}
/** A ship that stands upright on that chart. */
export function upright(east, south, altitude, site) {
  const pose = initialPose(state(east, south, altitude), true, true)
  return { ...pose, attitude_xyzw: attitudeOn(site, pose.attitude_xyzw) }
}
export function solve(world, state, step_s = 0, nose = unit(state.position_m), throttle = 0) {
  const q = { world, state, dry_kg: 8900, shield_kg: 0, throttle, nose, step_s }
  return JSON.parse(descent(JSON.stringify(q)))
}
/** What is under a ship high above a place: height, water, buildings, slope. */
export function contact(world, east, south) {
  goTo(world)
  const { ground_m, tilt_deg, environment } = solve(world, state(east, south, 4900, 0, world.place))
  return { height: ground_m, tilt: tilt_deg, ...environment }
}

/** Height of a square mesh whose quads are split from east to south. */
export function facet(height, u, v) {
  const i = Math.floor(u),
    j = Math.floor(v),
    f = u - i,
    g = v - j
  const b = height(i + 1, j),
    c = height(i, j + 1)
  return f + g <= 1
    ? height(i, j) * (1 - f - g) + b * f + c * g
    : height(i + 1, j + 1) * (f + g - 1) + b * (1 - g) + c * (1 - f)
}
/** One drawn tile. `at` reads a vertex, `height` the surface in metres. */
export function tile(world, level, x, z) {
  const step = cell * 2 ** level,
    size = quads * step
  const { position } = decode(ground_tile(JSON.stringify(world), level, x, z), { level, x, z }, () => 0)
  const at = (i, j) => position[3 * (j * (quads + 1) + i) + 1]
  return {
    step,
    size,
    position,
    at,
    height: (east, south) => facet(at, east / step - x * quads, south / step - z * quads),
  }
}
/** The finest tiles, which a landed ship always has around it. */
export function finest(world) {
  const kept = new Map()
  const size = quads * cell
  return (east, south) => {
    const x = Math.floor(east / size),
      z = Math.floor(south / size),
      key = `${x}:${z}`
    if (!kept.has(key)) kept.set(key, tile(world, 0, x, z))
    return kept.get(key).height(east, south)
  }
}

/** Let Node load renderer modules, which are written for the bundler. */
export async function renderer(load) {
  const ours = (url) => url?.includes('/src/sandbox/')
  const hooks = registerHooks({
    resolve(name, context, next) {
      if (ours(context.parentURL)) {
        if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
        if (/^\.\.?\//.test(name) && !/\.(ts|json|js)$/.test(name))
          name += existsSync(new URL(name + '.ts', context.parentURL)) ? '.ts' : '/index.ts'
      }
      return next(name, context)
    },
    load(url, context, next) {
      if (!ours(url) || !url.endsWith('.json')) return next(url, context)
      const source = 'export default ' + readFileSync(new URL(url), 'utf8')
      return { format: 'module', shortCircuit: true, source }
    },
  })
  try {
    return await load()
  } finally {
    hooks.deregister()
  }
}
