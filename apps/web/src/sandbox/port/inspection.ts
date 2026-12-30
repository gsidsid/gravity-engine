import type { DirectionalLight } from '@babylonjs/core/Lights/directionalLight.js'
import type { Effect } from '@babylonjs/core/Materials/effect.js'
import type { Scene } from '@babylonjs/core/scene.js'
import { beamBearing, beaconSites } from '../berths/operations.ts'
import type { Flux } from './irradiance.ts'
import { lampUniforms, sockets } from './practicals.ts'

/** A one-colour inspection camera has no deferred lighting stage. The
 * landing surface and the architecture share its sky, probe and fog. */
export const inspectionUniforms = ['sunColour', 'skyColour', 'haze', 'portFocus']
export function inspectionSky(e: Effect, scene: Scene) {
  const key = scene.getLightByName('Sun') as DirectionalLight | null
  const d = key?.direction
  const length = Math.max(0.001, d?.length() ?? 1)
  e.setFloat3('sun', -(d?.x ?? 0) / length, -(d?.y ?? -1) / length, -(d?.z ?? 0) / length)
  const energy = key?.intensity ?? 1,
    colour = key?.diffuse
  e.setFloat3(
    'sunColour',
    energy * (colour?.r ?? 1),
    energy * (colour?.g ?? 1),
    energy * (colour?.b ?? 1),
  )
  const a = scene.ambientColor
  const fill = scene.lights.find((l) => l.getClassName() === 'HemisphericLight')
  const strength = fill?.intensity ?? 0.6
  e.setFloat3(
    'skyColour',
    a.r + 0.41 * strength * (fill?.diffuse.r ?? 1),
    a.g + 0.49 * strength * (fill?.diffuse.g ?? 1),
    a.b + 0.56 * strength * (fill?.diffuse.b ?? 1),
  )
  const mist = scene.fogColor
  e.setFloat4('haze', mist.r, mist.g, mist.b, scene.fogEnabled && scene.fogMode ? scene.fogDensity : 0)
  const env = scene.metadata,
    focus = env?.gravityRadianceOrigin,
    cube = env?.gravityRadiance
  if (
    !env?.portCapture &&
    env?.gravityRadianceTarget === 'vessel' &&
    focus &&
    cube?.isCube &&
    cube.isReady()
  ) {
    e.setTexture('portScene', cube)
    e.setFloat4('portFocus', focus.x, focus.y, focus.z, 1)
  } else {
    e._bindTexture('portScene', scene.getEngine().emptyCubeTexture)
    e.setFloat4('portFocus', 0, 0, 0, 0)
  }
}

export const taskUniforms = ['lockLens', 'lockAngle', 'lockBay', 'apronEye', ...lampUniforms]
export function inspectionLamps(e: Effect, field: Flux) {
  if (field.lock) {
    const { bay, warning, seconds, lift, open } = field.lock
    const [x, y, z] = beaconSites(bay)[0],
      a = beamBearing(seconds, 0)
    e.setFloat4('lockBay', bay.x, bay.z, bay.deck + lift * (bay.capital?.hoist ?? 34), open)
    e.setFloat4('lockLens', bay.x - x, y, bay.z - z, bay.capital ? 2.22 : 1)
    e.setFloat4('lockAngle', Math.cos(a), Math.sin(a), warning, 1)
  } else e.setFloat4('lockAngle', 0, 0, 0, 0)
  const fixtures = field.local,
    eye = fixtures?.eye
  e.setFloat4('apronEye', eye?.x ?? 0, eye?.y ?? 0, eye?.z ?? 0, fixtures?.lights.length ? 1 : 0)
  for (let i = 0; i < sockets; i++) {
    const source = fixtures?.lights[i]
    if (!source) {
      e.setFloat4(lampUniforms[i * 2], 0, 0, 0, 0)
      continue
    }
    const {
      lamp: {
        at: [x, y, z],
        size,
        color,
        mode = 0,
      },
      strength,
    } = source
    const glow = ((mode < 0 ? -mode : 0.211) * strength) / 255
    e.setFloat4(lampUniforms[i * 2], x, y, z, mode < 0 ? size : Math.min(8, size * 1.29))
    e.setFloat4(
      lampUniforms[i * 2 + 1],
      (color >> 16) * glow,
      ((color >> 8) & 255) * glow,
      (color & 255) * glow,
      mode,
    )
  }
}
