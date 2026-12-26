import type { Scene } from '@babylonjs/core/scene'
import type { Camera } from '@babylonjs/core/Cameras/camera'
import type { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture'
import type { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import type { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import { placements, apron } from './placements.ts'
import { cacheHull } from './hull.ts'
import { cacheSun } from './shadow.ts'
import { capture } from './probe.ts'
import { tiles } from './tiles.ts'

export function installIllumination(scene: Scene, camera: Camera) {
  const prefix = placements(scene)
  const streamed = tiles(scene, camera)
  let cube: RenderTargetTexture | undefined
  let release: (() => void) | undefined
  // Babylon also visits the render lists during a readiness check.
  // Do not spend a refresh or advance a cache until an actual draw.
  let drawing = false
  const isDrawing = () => drawing
  // Lights are created, suspended and replaced on world changes. Attach
  // to the current PCF map only while its owning light is in service.
  function track(
    name: string,
    minSpan: number,
    attach: (map: RenderTargetTexture, generator: ShadowGenerator) => () => void,
  ) {
    let map: RenderTargetTexture | undefined
    let detach: (() => void) | undefined
    return {
      update() {
        const light = scene.getLightByName(name) as DirectionalLight | null
        const generator =
          light?.shadowEnabled && light.shadowFrustumSize >= minSpan && !scene.getEngine().isWebGPU
            ? (light.getShadowGenerator() as ShadowGenerator | null)
            : undefined
        const next = generator?.usePercentageCloserFiltering
          ? (generator.getShadowMap() ?? undefined)
          : undefined
        if (next === map) return
        detach?.()
        map = next
        detach = map && generator && !map.getCustomRenderList ? attach(map, generator) : undefined
      },
      dispose() {
        detach?.()
      },
    }
  }
  const sun = track('Sun', 3000, (map, generator) => cacheSun(scene, map, generator, isDrawing, prefix))
  const hull = track('KESTREL • depth', 1, (map, generator) =>
    cacheHull(scene, map, generator, isDrawing),
  )
  const near = track('Apron • local sun depth', 1, (map) => apron(scene, map, isDrawing, prefix))
  const after = scene.onAfterRenderObservable.add(() => {
    prefix.restore()
    drawing = false
  })
  const before = scene.onBeforeRenderObservable.add(() => {
    if (scene.activeCamera !== camera) return
    drawing = true
    sun.update()
    hull.update()
    near.update()
    const next = scene.customRenderTargets.find((t) => t.isCube && t.name === 'Forward observation')
    if (next === cube) return
    release?.()
    cube = next
    release =
      cube &&
      scene.useRightHandedSystem &&
      !cube.getCustomRenderList &&
      !cube.skipInitialClear &&
      !cube.onClearObservable.hasObservers()
        ? capture(scene, cube, isDrawing, prefix, streamed)
        : undefined
  })
  return {
    dispose() {
      before.remove()
      after.remove()
      sun.dispose()
      hull.dispose()
      near.dispose()
      release?.()
      streamed?.dispose()
      prefix.dispose()
    },
  }
}
