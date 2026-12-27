import { Constants } from '@babylonjs/core/Engines/constants'
import { RawTexture2DArray } from '@babylonjs/core/Materials/Textures/rawTexture2DArray'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import type { Scene } from '@babylonjs/core/scene'
import { depth, side } from './sprigs.ts'
import { plantFrames } from './kinds.ts'

const sheets = new WeakMap<Scene, { map: RawTexture2DArray; first: number }>()
// Drawn once for the whole visit, whatever scenes come and go.
type Sheet = Uint8Array<ArrayBuffer>
let drawn: Promise<Sheet | undefined> | undefined
let ready: Sheet | undefined
/** Settles once the sheets are drawn. */
export const draw = () =>
  (drawn ??= new Promise<Sheet | undefined>((done) => {
    let worker: Worker | undefined
    const finish = (data?: Sheet) => {
      worker?.terminate()
      done(data?.length === side * side * depth * 4 ? data : undefined)
    }
    try {
      worker = new Worker(new URL('./sprigs.worker.ts', import.meta.url), { type: 'module' })
      worker.onmessage = ({ data }: MessageEvent<Sheet>) => finish(data)
      worker.onerror = worker.onmessageerror = () => finish()
      worker.postMessage(0)
    } catch {
      finish()
    }
  }).then((data) => {
    // Leave the crown intact on failure. A later site can retry.
    if (!data) drawn = undefined
    ready = data
    return data
  }))

/** Fraction of the crown still standing in for its leaves. All three
 * forms see the same value, even when a paused scene resumes. */
export function sprigCover(scene: Scene) {
  const sheet = sheets.get(scene)
  if (!sheet) return 0
  const t = Math.min(1, Math.max(0, (scene.getFrameId() - sheet.first) / plantFrames))
  return 1 - t * t * (3 - 2 * t)
}

/** The sheets of `sprigs.ts` for a scene. */
export function sprigmap(scene: Scene) {
  const known = sheets.get(scene)
  if (known) return known.map
  // If the shared worker finished before these meshes, build mip levels
  // once from the actual pixels instead of allocating a blank first set.
  const map = new RawTexture2DArray(
    ready ?? null,
    side,
    side,
    depth,
    Constants.TEXTUREFORMAT_RGBA,
    scene,
    true,
    false,
    Texture.TRILINEAR_SAMPLINGMODE,
  )
  map.name = 'Trees • leaves and needles'
  map.wrapU = map.wrapV = Texture.WRAP_ADDRESSMODE
  map.anisotropicFilteringLevel = 2
  const sheet = { map, first: ready ? scene.getFrameId() : Infinity }
  sheets.set(scene, sheet)
  map.onDisposeObservable.addOnce(() => sheets.delete(scene))
  if (!ready) void draw().then((data) => {
    if (data && sheets.get(scene) === sheet) {
      map.update(data)
      sheet.first = scene.getFrameId()
    }
  })
  return map
}
