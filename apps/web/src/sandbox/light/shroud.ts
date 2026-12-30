import { Constants } from '@babylonjs/core/Engines/constants'
import { RawTexture3D } from '@babylonjs/core/Materials/Textures/rawTexture3D'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import { distanceField, soften } from './field'

// Air around a moving hull. The hull's own shape is kept as a small distance
// field, so shock layer, wake and vapour fit any ship without extra geometry.

export type Flow = {
  /** Direction of travel through the air, body axes, unit length. */
  ahead: [number, number, number]
  mach: number
  /** 0 to 1, brightness of the shock layer. */
  shock: number
  /** Heating before visible attenuation. This sets the length of the wake. */
  heat: number
  /** 0 to 1, water condensing in the expansion around the hull. */
  vapour: number
  time: number
}
export const stillAir = (): Flow => ({ ahead: [1, 0, 0], mach: 0, shock: 0, heat: 0, vapour: 0, time: 0 })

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
