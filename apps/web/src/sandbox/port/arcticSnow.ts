import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import type { Scene } from '@babylonjs/core/scene'
import { lattice, random } from '../land/field'

/** Periodic salt aggregate and broken ice. R drives reflectance, GA
 * perturbs the highlight and B stores the embedded grit distribution.
 * The same texture at a lower frequency breaks the edges of the drifts. */
export function* brine(scene: Scene) {
  const n = 512,
    noise = lattice(3711),
    rng = random(712)
  const height = new Float32Array(n * n)
  const pixels = new Uint8ClampedArray(4 * n * n)
  for (let i = 0; i < n * n; i++) {
    if (i % (64 * n) === 0) yield
    const x = (i % n) / n,
      z = (i >> 9) / n
    const ledge = noise(x * 4, z * 4, 4)
    const seam = noise(x * 16 + 0.617 * ledge, z * 16 - 0.311 * ledge, 16)
    const crack =
      1 - Math.min(1, Math.abs(noise(x * 8 + seam * 0.371, z * 8 + 0.327 * seam, 8) - 0.552) * 46)
    const pits = noise(x * 128, z * 128, 128) - 0.5
    const grit =
      0.389 * noise(x * 64, z * 64, 64) + 0.327 * noise(x * 256, z * 256, 256) + 0.284 * rng()
    const grain = (rng() - 0.5) * 42
    const cavity = Math.max(0, 0.26 - grit) * 212
    height[i] = 8 * grit + 16 * pits - 7 * crack + grain * 0.27 - cavity * 0.419
    pixels[4 * i] =
      135 + grain + 36 * (ledge - 0.5) + 56 * (seam - 0.5) + 68 * pits - 32 * crack - cavity
    pixels[4 * i + 2] = 128 + 211 * (grit - 0.5) + 68 * (seam - 0.5) - 31 * crack
  }
  for (let i = 0; i < n * n; i++) {
    pixels[4 * i + 1] = 128 + 1.761 * (height[(i + n) % (n * n)] - height[i])
    pixels[4 * i + 3] = 128 + 1.761 * (height[i % n === n - 1 ? i + 1 - n : i + 1] - height[i])
  }
  yield
  const texture = RawTexture.CreateRGBATexture(new Uint8Array(pixels.buffer), n, n, scene, true, false)
  texture.coordinatesIndex = 1
  texture.anisotropicFilteringLevel = 8
  texture.name = 'Frost • ice lenses, slush and salt'
  texture.wrapU = texture.wrapV = Texture.WRAP_ADDRESSMODE
  return texture
}
