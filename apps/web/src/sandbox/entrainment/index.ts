import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture.js'
import { Texture } from '@babylonjs/core/Materials/Textures/texture.js'
import type { Effect } from '@babylonjs/core/Materials/effect'
import type { Scene } from '@babylonjs/core/scene'
import type { Elevations } from '../simulation/relief.ts'
import type { Tick } from '../simulation/schema.ts'
import type { Theme } from '../simulation/worlds.ts'
import { dustField, resolution } from './field.ts'

export function createDust(scene: Scene, theme: Theme, region?: Elevations) {
  const field = dustField(theme, region)
  let map: RawTexture | undefined,
    disposed = false
  const resumed = scene.getEngine().onContextRestoredObservable.add(() => {
    if (field.active) map?.update(field.pixels)
  })
  return {
    get active() {
      return field.active
    },
    update(t: Tick, power: number, seconds: number) {
      if (disposed || !field.update(t, power, seconds)) return
      if (map) map.update(field.pixels)
      else {
        map = RawTexture.CreateRGBATexture(
          field.pixels,
          resolution,
          resolution,
          scene,
          false,
          false,
          Texture.BILINEAR_SAMPLINGMODE,
        )
        map.name = 'Surface entrainment'
        map.wrapU = map.wrapV = Texture.CLAMP_ADDRESSMODE
      }
    },
    bind(effect: Effect) {
      if (!map || !field.active) {
        effect.setFloat4('dustSite', 0, 0, 0, 0)
        return
      }
      effect.setTexture('dustMap', map)
      effect.setFloatArray4('dustSite', field.site)
      effect.setFloatArray4('dustRect', field.rect)
      effect.setFloatArray4('dustTone', field.tone)
      effect.setFloatArray4('dustFlow', field.flow)
      effect.setFloatArray4('dustSlope', field.slope)
    },
    dispose() {
      resumed.remove()
      disposed = true
      map?.dispose()
      map = undefined
      field.clear()
    },
  }
}
