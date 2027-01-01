import { afterDraws } from '../../gpu/commands.ts'
import { ReflectionProbe } from '@babylonjs/core/Probes/reflectionProbe'
import type { InternalTexture } from '@babylonjs/core/Materials/Textures/internalTexture'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { Scene } from '@babylonjs/core/scene'
import { gpu } from '../../gpu/device.ts'
import { probeFilter } from './probeLevels.ts'

/** One side of the flight probe's front/back pair. Only complete captures
 * are available to the vessel and the lighting pipeline. */
export function observationProbe(scene: Scene, size: number) {
  const probe = new ReflectionProbe('Forward observation', size, scene, true, false, false)
  const rtt = probe.cubeTexture
  const field = { origin: probe.position, pending: false, instant: true, trial: undefined as ShaderMaterial | undefined, mipPasses: 0 }
  rtt.metadata = { ...rtt.metadata, observation: field }

  // Compile once for both targets. Babylon can produce the first complete
  // cube immediately if the native six-layer pipeline is still compiling.
  const base = scene.getEngine(), engine = base.isWebGPU ? gpu(base) : undefined
  const device = engine?._device
  let filter: Awaited<ReturnType<typeof probeFilter>> | undefined
  if (device) void probeFilter(device).then(
    draw => { filter = draw },
    error => { if (!base.isDisposed) console.warn('Using Babylon cube filtering', error) },
  )

  // Babylon checks generateMipMaps after the sixth face unbinds, even
  // when only two faces were drawn. Suppress just this check for hidden
  // work or when filtering the entire cube together. Leave the flag intact
  // during all face clears so Babylon cannot defer a clear past the filter.
  let held: InternalTexture | undefined
  let complete: GPUTexture | undefined
  rtt.onAfterRenderObservable.add(face => {
    if (face !== 5 || scene._viewHistoryIsReadOnly) return
    field.mipPasses = 0
    const texture = rtt.getInternalTexture()
    if (!texture?.generateMipMaps) return
    if (!field.pending && !field.trial) {
      const cube = texture._hardwareTexture?.underlyingResource as GPUTexture | undefined
      if (!filter || device !== engine?._device || cube?.format !== 'rgba8unorm' || cube.depthOrArrayLayers !== 6) {
        field.mipPasses = 6 * ((cube?.mipLevelCount ?? 1) - 1)
        return
      }
      complete = cube
    }
    held = texture
    texture.generateMipMaps = false
  })
  rtt.onAfterUnbindObservable.add(() => {
    if (held) {
      held.generateMipMaps = true
      held = undefined
    }
    // The last face pass has ended. Encode before the publication observer
    // so that even a same-frame draw sees the full, freshly filtered cube.
    if (complete && filter && engine) {
      const cube = complete
      complete = undefined
      field.mipPasses = filter(cube, afterDraws(engine))
    }
  })
  return { probe, rtt, field }
}
