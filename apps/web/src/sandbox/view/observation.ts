import { ReflectionProbe } from '@babylonjs/core/Probes/reflectionProbe'
import type { InternalTexture } from '@babylonjs/core/Materials/Textures/internalTexture'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { Scene } from '@babylonjs/core/scene'

/** One side of the flight probe's front/back pair. Only complete captures
 * are available to the vessel and the lighting pipeline. */
export function observationProbe(scene: Scene, size: number) {
  const probe = new ReflectionProbe('Forward observation', size, scene, true, false, false)
  const rtt = probe.cubeTexture
  const field = { origin: probe.position, pending: false, instant: true, trial: undefined as ShaderMaterial | undefined }
  rtt.metadata = { ...rtt.metadata, observation: field }

  // Babylon checks generateMipMaps after the sixth face unbinds, even
  // when only two faces were drawn. Suppress just this check for hidden
  // work, restoring the texture before the publication callback. The final
  // pair uses the stock filter on all six faces, including the earlier four.
  let held: InternalTexture | undefined
  rtt.onAfterRenderObservable.add(face => {
    if (face !== 5 || scene._viewHistoryIsReadOnly || (!field.pending && !field.trial)) return
    const texture = rtt.getInternalTexture()
    if (texture?.generateMipMaps) {
      held = texture
      texture.generateMipMaps = false
    }
  })
  rtt.onAfterUnbindObservable.add(() => {
    if (held) {
      held.generateMipMaps = true
      held = undefined
    }
  })
  return { probe, rtt, field }
}
