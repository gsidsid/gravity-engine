import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import type { Scene } from '@babylonjs/core/scene'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Effect } from '@babylonjs/core/Materials/effect'
import { light as illuminate, type Lamp } from '../light/lamps.ts'
import { dockTime } from '../berths/operations.ts'
import type { Tick } from '../simulation/schema.ts'
import { zero, clamp } from '../simulation/frames.ts'
import { driveHeat, driveAt } from '../vessel/driveHeat.ts'
import { burning, delivered, translation, type Delivery, type Emit, type Translation } from './nozzles.ts'

// Three drive bells, four lift motors and at most half the sixteen signed
// valves fire alongside four parallel translation ports. Lighting selects
// the eight most important nearby sources. Refraction retains every exit.
export const maxExhaust = 19
export const exhaustUniforms = ['jetStart', 'jetSpan', 'jetInfo', 'jetWind', 'jetCenter', 'jetHalf']
const byScene = new WeakMap<Scene, ReturnType<typeof make>>()
export const propulsionFor = (scene: Scene) => byScene.get(scene)

// In refractUV both centre and width vary linearly down a column, so
// enclosing its two end balls covers every accepted point between them.
// Use the actual clipped, rotated f32 spans and the same wind as the shader.
function exhaustBox(
  effect: Effect,
  count: number,
  start: Float32Array,
  path: Float32Array,
  east: number,
  south: number,
) {
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity
  east = Math.fround(east)
  south = Math.fround(south)
  for (let i = 0; i < count * 4; i += 4) {
    const x = start[i], y = start[i + 1], z = start[i + 2], r = 1.09 * start[i + 3]
    const u = path[i], v = path[i + 1], w = path[i + 2]
    const span = Math.sqrt(u * u + v * v + w * w)
    const drift = Math.min(.067, span * .005), spread = r + span * .118
    const a = x + u + east * drift, b = y + v, c = z + w + south * drift
    x0 = Math.min(x0, x - r, a - spread)
    y0 = Math.min(y0, y - r, b - spread)
    z0 = Math.min(z0, z - r, c - spread)
    x1 = Math.max(x1, x + r, a + spread)
    y1 = Math.max(y1, y + r, b + spread)
    z1 = Math.max(z1, z + r, c + spread)
  }
  // Cover f32 cancellation in the ray test for a camera up to 4 km away.
  // More distant cameras retain the original broad test alone.
  const pad = .125
  effect.setFloat3('jetCenter', .5 * (x0 + x1), .5 * (y0 + y1), .5 * (z0 + z1))
  effect.setFloat3('jetHalf', .5 * (x1 - x0) + pad, .5 * (y1 - y0) + pad, .5 * (z1 - z0) + pad)
}

function make(
  root: TransformNode,
  lamps: Set<Lamp> | undefined,
  show?: (t: number, jets: readonly number[], exits?: readonly number[], pods?: Translation) => void,
) {
  const origins = new Float32Array(4 * maxExhaust)
  const paths = new Float32Array(4 * maxExhaust)
  const sources = lamps ?? new Set<Lamp>()
  const lights: Lamp[] = Array.from({ length: maxExhaust }, () => ({
    from: new Vector3(),
    to: new Vector3(),
    radius: 0,
    reach: 0,
    color: [0, 0, 0],
  }))
  const at = new Vector3(),
    axis = new Vector3()
  const warm = driveHeat()
  let pending: readonly number[] | undefined,
    seconds = 0
  let used = 0,
    count = 0,
    time = 0,
    heat = 0,
    gap = Infinity,
    air = 0,
    key = ''
  let east = 0,
    south = 0,
    gust = 0

  const emit: Emit = (kind, exit, dir, level, radius, share) => {
    const drive = kind === 'drive',
      lift = kind === 'lift'
    const retained = drive ? heat : 0
    if (used >= maxExhaust || (level <= 0.001 && retained < 0.04)) return
    const matrix = root.getWorldMatrix()
    Vector3.TransformCoordinatesFromFloatsToRef(exit[0], exit[1], exit[2], matrix, at)
    Vector3.TransformNormalFromFloatsToRef(dir[0], dir[1], dir[2], matrix, axis)
    axis.normalize()
    const source = lights[used]
    // Stop the luminous column above the receiving plane. A light embedded
    // in concrete illuminates the underside and leaves the top dark.
    const below = axis.y < -0.01 ? Math.max(0, (gap + at.y) / -axis.y) : Infinity
    const reach = drive
      ? 1.9 + 12 * level
      : lift
        ? 0.6 + 5.2 * Math.sqrt(level)
        : 0.23 + 1.57 * Math.sqrt(level)
    const end = Math.max(0.01, Math.min(reach, below - 0.14 * radius))
    const start = Math.min(end * 0.36, 0.48 * radius)
    at.addToRef(axis.scaleToRef(start, source.from), source.from)
    at.addToRef(axis.scaleToRef(end, source.to), source.to)
    const i = 4 * used
    // A small local source lights the actual inner bell. The particle
    // system already contributes the broad far part of the main plume.
    const k =
      level *
      (0.97 + 0.035 * Math.sin(time * 48.7 + at.x + 2 * at.z) + 0.022 * Math.sin(time * 79.1 + at.z))
    const radiance = k * (drive ? share * 105 : lift ? 51 : 8.2)
    const warmth = drive ? retained ** 3 * share : 0
    const rgb = source.color
    rgb[0] = radiance * (drive ? 0.39 : lift ? 0.31 : 0.57) + warmth * 2.1
    rgb[1] = radiance * (drive ? 0.53 : lift ? 0.59 : 0.78) + warmth * 0.38
    rgb[2] = radiance + warmth * 0.035
    source.radius = radius * (0.72 + 0.46 * level)
    source.reach = drive ? 22 : lift ? 15 : 6.7
    if (used >= count) sources.add(source)
    origins[i] = at.x
    origins[i + 1] = at.y
    origins[i + 2] = at.z
    origins[i + 3] = radius
    const extent = Math.min(below, reach * (drive ? 1.75 : 1.24))
    paths[i] = axis.x * extent
    paths[i + 1] = axis.y * extent
    paths[i + 2] = axis.z * extent
    paths[i + 3] = Math.min(1, level * (drive ? 1.34 : lift ? 1.07 : 0.41) + retained * 0.117)
    used++
  }
  function clearUnused() {
    while (count > used) sources.delete(lights[--count])
    count = used
  }
  function place(state: Delivery, pods?: Translation) {
    used = 0
    if (root.isEnabled() && (state.main || state.lift || state.jets.some(Boolean) || state.outlets?.jets.some(Boolean) || pods || heat >= 0.04)) {
      root.computeWorldMatrix()
      burning(state, emit, heat >= 0.04, pods)
    }
    clearUnused()
  }
  function observe(t: Tick, fallback = 0) {
    const id = t.setup.mission + ':' + t.setup.seed
    if (id !== key) {
      key = id
      warm.reset()
    }
    const state = delivered(t, fallback)
    const env = t.air?.environment
    time = t.craft.state.time_s + (t.air?.landed ? dockTime(t) : 0)
    heat = warm(time, state.main)
    gap = t.craft.altitude_m - (t.air?.ground_m ?? -Infinity)
    air = env ? clamp(Math.exp(-Math.max(0, t.craft.altitude_m) / 8150)) : 0
    east = env?.wind_m_s[0] ?? 0
    south = env?.wind_m_s[2] ?? 0
    gust = clamp((env?.turbulence_m_s ?? 0) * 0.16)
    pending = undefined
    driveAt(root, time, state.main, heat)
    const pods = translation(state)
    show?.(time, state.jets, state.outlets?.jets, pods)
    place(state,pods)
    return state
  }
  return {
    observe,
    // The camera reports torque first. A surface observation arriving in
    // the same frame supersedes this provisional state, including on pause.
    stage(t: number, jets: readonly number[]) {
      seconds = t
      pending = jets
    },
    flush() {
      if (!pending) return
      const jets = pending
      pending = undefined
      show?.(seconds, jets)
      heat = 0
      gap = Infinity
      air = 0
      time = seconds
      place({ main: 0, lift: 0, vanes: [0, 0], jets, trim: zero })
    },
    bind(effect: Effect, classicEye?: Vector3) {
      if (classicEye) illuminate(effect, sources, classicEye)
      effect.setFloat4('jetInfo', count, time % 120, air, heat)
      if (!count) return
      exhaustBox(effect, count, origins, paths, east, south)
      effect.setFloat3('jetWind', east, south, gust)
      effect.setFloatArray4('jetStart', origins)
      effect.setFloatArray4('jetSpan', paths)
    },
    get count() {
      return count
    },
    get heat() {
      return heat
    },
    dispose() {
      used = 0
      clearUnused()
      warm.reset()
    },
  }
}

export function installPropulsion(
  scene: Scene,
  root: TransformNode,
  lamps: Set<Lamp> | undefined,
  show?: (t: number, jets: readonly number[], exits?: readonly number[], pods?: Translation) => void,
) {
  const engine = make(root, lamps, show)
  byScene.set(scene, engine)
  return engine
}
export function removePropulsion(scene: Scene, engine: ReturnType<typeof make>) {
  if (byScene.get(scene) === engine) byScene.delete(scene)
  engine.dispose()
}
