import { apronDatum, nearest } from '../berths/operations.ts'
import { field } from '../berths/reserve.ts'
import { clamp } from '../simulation/frames.ts'
import type { Tick } from '../simulation/schema.ts'
import { worldFor, type Theme } from '../simulation/worlds.ts'

// Linear colour of the suspended material, followed by how readily the
// surface releases fines. Sealed pads carry much less than open ground.
const soil: Record<Theme, readonly [number, number, number, number]> = {
  alpine: [0.57, 0.478, 0.36, 0.64],
  ice: [0.79, 0.868, 0.955, 0.84],
  meadow: [0.485, 0.406, 0.252, 0.42],
  badlands: [0.71, 0.382, 0.21, 0.94],
  dune: [0.822, 0.546, 0.302, 1],
  marsh: [0.363, 0.311, 0.226, 0.21],
  ocean: [0, 0, 0, 0],
}
const concrete = [0.506, 0.459, 0.405, 0.42] as const

export function receiver(t: Tick, theme: Theme) {
  const air = t.air,
    env = air?.environment
  if (!env || !air || env.water || theme === 'ocean') return
  const [x, z] = env.offset_m
  if (!Number.isFinite(x + z + t.craft.altitude_m)) return
  const port = worldFor(t.setup)?.port
  const stand = port ? nearest(theme, x, z) : undefined
  const dx = stand ? Math.abs(x - stand.x) : Infinity,
    dz = stand ? Math.abs(z - stand.z) : Infinity
  const u = stand?.capital?.u ?? 60,
    v = stand?.capital?.v ?? 60
  const inside = stand?.type === 'bay' && dx < u && dz < v
  const terrace = stand?.type === 'terrace' ? field(theme).terraces[stand.ordinal - 1] : undefined
  const deck =
    inside ||
    !!(terrace && dx < terrace[2] && dz < terrace[3]) ||
    !!(stand?.type === 'pad' && Math.hypot(dx, dz) < stand.radius)
  // Prefer the simulation's current survey. A stand can provide an
  // independent datum for older recordings and excavated capital bays.
  const level = Number.isFinite(air.ground_m)
    ? air.ground_m
    : deck && stand
      ? apronDatum + stand.deck
      : undefined
  if (level === undefined || (env.obstruction && !inside && !air.on_pad && !deck)) return
  const shelter = inside
    ? clamp((apronDatum + (stand?.capital?.roof ?? 100) - t.craft.altitude_m) / 19)
    : 0
  const walls =
    stand && (inside || (terrace && deck))
      ? {
          x: stand.x,
          z: stand.z,
          u: (terrace?.[2] ?? u) - 1.4,
          v: (terrace?.[3] ?? v) - 1.4,
        }
      : undefined
  const sealed = deck || !!air.on_pad
  const material = sealed ? concrete : soil[theme]
  const liquid = clamp(((env.temperature_k ?? 293) - 271.15) / 4)
  const weather = env.storm === 'dust' ? 0 : liquid * (env.precipitation ?? 0)
  const rain = Math.max(weather, (env.rain_mm_h ?? 0) * 0.12) * (1 - shelter)
  const dry = 1 - clamp(rain * 1.65)
  return { x, z, level, walls, sealed, shelter, material, yield: material[3] * dry * dry }
}
