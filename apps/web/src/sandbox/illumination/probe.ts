import type { Scene } from '@babylonjs/core/scene'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import type { Placements } from './placements.ts'
import { terrain } from './terrain.ts'
import type { tiles } from './tiles.ts'
import { faceMask } from './bounds.ts'
import { contactRows } from './contact.ts'

const all = 63
const pairs = [3, 48, 12]

// Capture the full image on startup, world changes and teleports. At a port
// spread each subsequent update across three draws. Incoming motion requests
// coalesce into the next complete cycle instead of restarting the current one.
export function capture(
  scene: Scene,
  target: RenderTargetTexture,
  drawing: () => boolean,
  prefix: Placements,
  streamed: ReturnType<typeof tiles>,
) {
  // The flight probe writes the back cube while the front one remains
  // in use. A lone target still supports the original initialization and
  // teleport safeguards, including callers without a flight observer.
  const flight = target.metadata?.observation as {
    origin: Vector3; instant: boolean; pending: boolean
  } | undefined
  const buckets = Array.from({ length: 6 }, (): AbstractMesh[] => [])
  const contact = contactRows()
  const anchor = Vector3.Zero(),
    request = Vector3.Zero(),
    delta = Vector3.Zero()
  let previous: readonly AbstractMesh[] | null = null
  let lastGround: AbstractMesh | null = null
  let land: ReturnType<typeof terrain>
  function dropTerrain() {
    land?.dispose()
    land = undefined
    lastGround = null
  }
  const removed = scene.onMeshRemovedObservable.add((m) => {
    if (m === lastGround) dropTerrain()
  })
  let left = 0,
    bits = all,
    queued = false
  let shifted: Vector3 | undefined
  function restoreOrigin() {
    shifted?.copyFrom(request)
    shifted = undefined
  }
  const invalidate = () => {
    previous = null
    if (flight) flight.instant = true
    target.resetRefreshCounter()
  }
  let pending: { remove(): void } | undefined
  const restore = scene.getEngine().onContextRestoredObservable.add(() => {
    invalidate()
    // Even a paused scene needs one final capture after shader linking
    // and the first complete solar pass. The cube precedes that pass.
    pending?.remove()
    pending = scene.onReadyObservable.addOnce(() => {
      pending = scene.onAfterRenderObservable.addOnce(invalidate)
    })
  })

  // This must run before the sky is centred and before Babylon computes
  // the first face view. The terrain translates under the vessel each frame.
  // Holding the capture position fixed in that terrain's coordinates avoids
  // splitting nearby, stationary silhouettes across two viewpoints at seams.
  const begin = target.onBeforeBindObservable.add(
    () => {
      const origin = flight?.origin ?? scene.metadata?.gravityRadianceOrigin as Vector3 | undefined
      const list = target.renderList
      if (!origin || !list || !drawing() || scene._viewHistoryIsReadOnly) return
      const ground = scene.getMeshByName('Geological surface')
      const root = ground?.parent?.getWorldMatrix()
      if (root) root.getTranslationToRef(delta)
      else delta.setAll(0)
      request.copyFrom(origin)
      origin.subtractToRef(delta, delta)
      if (
        list.length < 36 ||
        (flight ? flight.instant :
          !previous || ground !== lastGround || Vector3.DistanceSquared(delta, anchor) > 64 ** 2)
      ) {
        bits = all
        left = 0
        queued = false
        anchor.copyFrom(delta)
      } else {
        if (!left) {
          left = 3
          queued = false
          anchor.copyFrom(delta)
        } else {
          // A flight handoff has already refreshed the list on the back
          // cube. Finish this anchored cycle even on consecutive handoffs.
          // Queuing a new cycle here would repaint the published front.
          if (!flight && previous !== list) queued = true
          origin.subtractInPlace(delta).addInPlace(anchor)
          shifted = origin
        }
        bits = pairs[3 - left]
        --left
      }
      if (flight) flight.pending = left > 0
      if (ground !== lastGround) dropTerrain()
      // A short list can still contain the whole terrain. Let the first
      // capture of each basin run before preparing its per-face ranges.
      if (ground && previous && ground === lastGround && !land && list.includes(ground))
        land = terrain(ground)
      previous = list
      lastGround = ground
    },
    -1,
    true,
  )
  const banks: { endReflection(): void }[] = []
  function endBanks() {
    while (banks.length) banks.pop()!.endReflection()
  }
  const select: NonNullable<typeof target.getCustomRenderList> = (face, list, count) => {
    const origin = flight?.origin ?? scene.metadata?.gravityRadianceOrigin
    if (!origin || !list || !drawing() || scene._viewHistoryIsReadOnly) return null
    if (face === 0) {
      endBanks()
      contact.reset()
      for (const bucket of buckets) bucket.length = 0
      for (let i = 0; i < count; ++i) {
        const mesh = list[i]
        if (!mesh.isVisible || !mesh.isEnabled()) continue
        const bank = mesh.metadata?.snowReflection
        const mask = bank
          ? bank.reflect(origin, target.getSize?.().width ?? 0) & bits
          : faceMask(mesh, origin.x, origin.y, origin.z, bits)
        if (bank) banks.push(bank)
        for (let j = 0; j < 6; ++j) if (mask & (1 << j)) buckets[j].push(mesh)
      }
    }
    target.skipInitialClear = !(bits & (1 << face))
    const bucket = buckets[face]
    const clip = scene.getTransformMatrix()
    const pixels = target.getSize?.().width ?? 0
    let n = 0
    for (const mesh of bucket) {
      if (streamed && mesh.name.startsWith('Ground ') && !streamed.draw(mesh, face, origin, pixels)) continue
      if (mesh.name === 'Contact surface' && !contact.draw(mesh, face, origin, scene.activeCamera?.globalPosition)) continue
      const visible = land && mesh === lastGround ? land.draw(face, origin) : prefix.draw(mesh, clip)
      if (visible) bucket[n++] = mesh
    }
    bucket.length = n
    streamed?.publish()
    return bucket
  }
  target.getCustomRenderList = select
  function restoreFace() {
    contact.restore()
    streamed?.restore()
    land?.restore()
    prefix.restore()
  }
  const faceEnd = target.onAfterRenderObservable.add(restoreFace)
  const after = target.onAfterUnbindObservable.add(() => {
    restoreFace()
    contact.reset()
    endBanks()
    restoreOrigin()
    target.skipInitialClear = false
    if ((left || queued) && drawing() && !scene._viewHistoryIsReadOnly) target.resetRefreshCounter()
  })
  return () => {
    endBanks()
    contact.reset()
    restoreOrigin()
    if (flight) flight.pending = false
    streamed?.restore()
    prefix.restore()
    removed.remove()
    dropTerrain()
    begin.remove()
    faceEnd.remove()
    after.remove()
    pending?.remove()
    restore.remove()
    if (target.getCustomRenderList === select) {
      target.getCustomRenderList = null
      target.skipInitialClear = false
      target.resetRefreshCounter()
    }
  }
}
