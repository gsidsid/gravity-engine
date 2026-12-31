import { Constants } from '@babylonjs/core/Engines/constants'
import { RawTexture3D } from '@babylonjs/core/Materials/Textures/rawTexture3D'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import { distanceField, soften } from './field'
import { dot, mag } from '../simulation/frames.ts'
import type { Triple } from '../simulation/schema.ts'

// Air around a moving hull. The hull's own shape is kept as a small distance
// field, so shock layer, wake and vapour fit any ship without extra geometry.

export type Flow = {
  /** Direction of travel through the air, body axes, unit length. */
  ahead: [number, number, number]
  mach: number
  /** Forced film coefficient at a one metre radius, recovery temperature
   * and still-air coefficient, in W/(m² K), K and W/(m² K). */
  film: Triple
  /** 0 to 1, brightness of the shock layer. */
  shock: number
  /** Heating before visible attenuation. This sets the length of the wake. */
  heat: number
  /** 0 to 1, water condensing in the expansion around the hull. */
  vapour: number
  time: number
}
export const stillAir = (): Flow => ({ ahead: [1, 0, 0], mach: 0, film: [0, 0, 0], shock: 0, heat: 0, vapour: 0, time: 0 })

/** The incident heat load is positive even while taxiing. Only hot enough
 * air radiates visibly. Use the worker's recovery law for the current flow
 * (environment/skin.rs, cp of air = 1005 J/kg/K). Skin reports can be 0.1 s
 * old, so use them only when the current atmosphere is unavailable. */
export function luminousShock(heat: number, speed: number, ambientK?: number, recordedK?: number) {
  const live = ambientK !== undefined && ambientK > 0 && Number.isFinite(ambientK) && speed >= 0 && Number.isFinite(speed)
  const k = live ? ambientK + 0.9 * speed * speed / 2010 : recordedK
  if (k === undefined || !(k > 0 && k < 1350)) return heat
  // Use the red (610 nm) response of embers below. Ease into the original
  // full glow with zero slope at 1350 K. The integrator squares amplitude.
  const red = Math.exp(23587 * (1 / 1350 - 1 / k))
  return heat * Math.sqrt(red + red ** 4 * (1 - red))
}

/** One current wind direction and radiance for the hull, shield, gas
 * and pilot. This is an inertial vector projected onto the body axes.
 * Neither a camera change nor a delayed skin report can turn the wind.
 * q = ½ ρ v² lets us recover the worker's film law without a stale ρ. */
export function entryFlow(
  time: number, velocity: Triple, axes: { nose: Triple; roof: Triple; right: Triple },
  watts: number, pressure: number, ambientK: number,
): Flow {
  const speed = mag(velocity)
  const ahead: Triple = speed > 1e-9
    ? [dot(velocity, axes.nose) / speed, dot(velocity, axes.roof) / speed, dot(velocity, axes.right) / speed]
    : [1, 0, 0]
  const heat = Math.sqrt(Math.min(1, Math.max(0, watts) / 14e6))
  const k = ambientK > 0 && Number.isFinite(ambientK) ? ambientK : 288
  const light = luminousShock(heat, speed, k)
  const q = Math.max(0, pressure)
  // Gas::AIR and Flow::film in gravity-environment.
  const moving = 2 * 1005 * 1.7415e-4 * Math.sqrt(2 * q)
  const recovery = k + .9 * speed * speed / 2010
  const still = speed > 0 ? 5 * Math.sqrt(Math.min(1, 2 * q / (1.2 * speed * speed))) : 0
  return {
    time, ahead, mach: speed / Math.sqrt(401.8 * k), heat, film: [moving, recovery, still],
    shock: light > .002 ? light : 0, vapour: 0,
  }
}

export function shapeOf(scene: Scene, meshes: readonly Mesh[]) {
  const soups = meshes.flatMap((m) => {
    const position = m.getVerticesData('position'),
      index = m.getIndices()
    return position && index ? [{ position, index }] : []
  })
  const field = distanceField(soups)
  soften(field)
  const bytes = new Uint8Array(field.data.length)
  for (let i = 0; i < bytes.length; i++) bytes[i] = Math.min(255, field.data[i] * 32)
  const texture = new RawTexture3D(
    bytes,
    ...field.size,
    Constants.TEXTUREFORMAT_R,
    scene,
    false,
    false,
    Constants.TEXTURE_BILINEAR_SAMPLINGMODE,
  )
  texture.name = 'Hull • distance field'
  texture.wrapU = texture.wrapV = texture.wrapR = Constants.TEXTURE_CLAMP_ADDRESSMODE
  return { texture, low: field.low, extent: field.size.map((n) => n * field.cell) }
}
