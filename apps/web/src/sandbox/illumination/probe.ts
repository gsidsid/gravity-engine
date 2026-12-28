import type { Scene } from '@babylonjs/core/scene'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { SubMesh } from '@babylonjs/core/Meshes/subMesh'
import type { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import type { Placements } from './placements.ts'
import { terrain } from './terrain.ts'
import type { tiles } from './tiles.ts'
import { faceMask } from './bounds.ts'
import { contactRows } from './contactRows.ts'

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
      if (!origin || !list || !drawing()) return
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
          if (previous !== list) queued = true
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
  const contacts = new Map<AbstractMesh, ReturnType<typeof contactRows>>()
  const shortened: SubMesh[] = []
  function endBanks() {
    while (banks.length) banks.pop()!.endReflection()
  }
  const select: NonNullable<typeof target.getCustomRenderList> = (face, list, count) => {
    const origin = flight?.origin ?? scene.metadata?.gravityRadianceOrigin
    if (!origin || !list || !drawing()) return null
    if (face === 0) {
      endBanks()
      contacts.clear()
      for (const bucket of buckets) bucket.length = 0
      for (let i = 0; i < count; ++i) {
        const mesh = list[i]
        if (!mesh.isVisible || !mesh.isEnabled()) continue
        const bank = mesh.metadata?.snowReflection
        const mask = bank
          ? bank.reflect(origin, target.getSize?.().width ?? 0) & bits
          : faceMask(mesh, origin.x, origin.y, origin.z, bits)
        if (mask && mesh.name === 'Contact surface' && mesh.metadata?.contactRows)
          contacts.set(mesh, contactRows(mesh as Mesh, origin, scene.activeCamera?.globalPosition))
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
      const contact = mesh.name === 'Contact surface' && contacts.get(mesh)
      if (contact) {
        const { start, count } = contact.range(face)
        if (!count) continue
        if (count < contact.sub.indexCount) {
          shortened.push(contact.sub)
          contact.sub.indexStart = start
          contact.sub.indexCount = count
        }
      }
      if (streamed && mesh.name.startsWith('Ground ') && !streamed.draw(mesh, face, origin, pixels)) continue
      const visible = land && mesh === lastGround ? land.draw(face, origin) : prefix.draw(mesh, clip)
      if (visible) bucket[n++] = mesh
    }
    bucket.length = n
    return bucket
  }
  target.getCustomRenderList = select
  function restoreFace() {
    while (shortened.length) {
      const sub = shortened.pop()!
      sub.indexStart = 0
      sub.indexCount = sub.getMesh().getTotalIndices()
    }
    streamed?.restore()
    land?.restore()
    prefix.restore()
  }
  const faceEnd = target.onAfterRenderObservable.add(restoreFace)
  const after = target.onAfterUnbindObservable.add(() => {
    restoreFace()
    contacts.clear()
    endBanks()
    restoreOrigin()
    target.skipInitialClear = false
    if ((left || queued) && drawing()) target.resetRefreshCounter()
  })
  return () => {
    endBanks()
    restoreOrigin()
    if (flight) flight.pending = false
    restoreFace()
    contacts.clear()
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
