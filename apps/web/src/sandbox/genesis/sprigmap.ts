import { Constants } from '@babylonjs/core/Engines/constants'
import { RawTexture2DArray } from '@babylonjs/core/Materials/Textures/rawTexture2DArray'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import type { Scene } from '@babylonjs/core/scene'
import { layers, side } from './sprigs.ts'

const sheets = new WeakMap<Scene, RawTexture2DArray>()
// Drawn once for the whole visit, whatever scenes come and go.
let drawn: Promise<Uint8Array<ArrayBuffer>> | undefined
/** Settles once the sheets are drawn. */
export const draw = () =>
  (drawn ??= new Promise((done) => {
    const worker = new Worker(new URL('./sprigs.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }: MessageEvent<Uint8Array<ArrayBuffer>>) => {
      worker.terminate()
      done(data)
    }
    worker.postMessage(0)
  }))

/** The sheets of `sprigs.ts` for a scene. They are empty for the part
 * of a second that a worker needs to draw them. */
export function sprigmap(scene: Scene) {
  const known = sheets.get(scene)
  if (known) return known
  const map = new RawTexture2DArray(
    null,
    side,
    side,
    layers.length,
    Constants.TEXTUREFORMAT_RGBA,
    scene,
    true,
    false,
    Texture.TRILINEAR_SAMPLINGMODE,
  )
  map.name = 'Trees • leaves and needles'
  map.wrapU = map.wrapV = Texture.WRAP_ADDRESSMODE
  map.anisotropicFilteringLevel = 2
  sheets.set(scene, map)
  map.onDisposeObservable.addOnce(() => sheets.delete(scene))
  void draw().then((data) => sheets.get(scene) === map && map.update(data))
  return map
}
