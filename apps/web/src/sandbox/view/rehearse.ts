import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { Effect } from '@babylonjs/core/Materials/effect'
import type { Node } from '@babylonjs/core/node'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Slices } from './slices'

/** Too small for any pixel, but not so small that a matrix can't be inverted. */
const speck = 1e-6

/** Whether a mesh is drawn as copies, and none of them is in sight. */
const idle = (mesh: Mesh) => !!mesh._thinInstanceDataStorage?.matrixBuffer && !mesh.hasThinInstances

/** A street mesh always draws copies, even before its first placement.
 * A district can also have an allocated matrix buffer with zero visible
 * addresses. Both must request only the shader they will actually use. */
export const drawsCopies = (mesh: AbstractMesh) =>
  mesh.hasThinInstances || !!mesh.metadata?.streetInstances || !!(mesh as Mesh)._thinInstanceDataStorage?.matrixBuffer

/** Gives such a mesh one copy, until the result is called. */
function bringOne(mesh: Mesh) {
  const still = mesh.doNotSyncBoundingInfo
  mesh.doNotSyncBoundingInfo = true
  mesh.forcedInstanceCount = 1
  return () => {
    mesh.forcedInstanceCount = 0
    mesh.doNotSyncBoundingInfo = still
  }
}

/** Request the thin-instance program even if the scene's asynchronous
 * onNewMeshAdded observer has not yet attached the readiness wrapper. */
export function readyAsCopies(mesh: Mesh, whole?: boolean, ask = mesh.isReady) {
  const back = mesh.hasThinInstances ? undefined : bringOne(mesh)
  try {
    return ask.call(mesh, whole, true)
  } finally {
    back?.()
  }
}

const queries = new WeakMap<Mesh['isReady'], Mesh['isReady']>()

// Identify the partial check without invoking it. A custom check installed
// before or after this wrapper must still run in the normal Babylon loop.
export function partialCheck(mesh: Mesh) {
  return queries.get(mesh.isReady) ?? mesh.isReady
}

/** Babylon takes a mesh whose copies are all out of sight for a single one. Asked
 * whether that is ready, it prepares a second set of shaders, with which nothing
 * is ever drawn. For a port those were half of its largest shaders. */
export function askForCopies(mesh: Mesh) {
  const ask = mesh.isReady
  mesh.isReady = (whole?: boolean, copies?: boolean) => {
    // The normal camera asks every mesh, even disabled stock. Babylon's
    // partial check returns before examining instance support or materials.
    // Preserve its loading checks without fabricating a placement.
    if (!whole) return ask.call(mesh, whole, copies)
    // Streets allocate their matrix buffers only on first visibility.
    // Ask for the instanced program even before the first address arrives.
    // This exception is only for readiness. A rehearsal must still require
    // a real matrix buffer before it can issue a draw.
    if (mesh.hasThinInstances || !drawsCopies(mesh)) return ask.call(mesh, whole, copies)
    return readyAsCopies(mesh, whole, ask)
  }
  queries.set(mesh.isReady, ask)
}

/** What a mesh is drawn with. Known once the mesh is ready. */
const shadersOf = (mesh: Mesh) =>
  mesh.subMeshes.map((part) => part.effect ?? mesh.material!.getEffect()).filter((effect) => !!effect)

/** Makes a mesh that is out of sight one that is drawn, until the result is called. */
function bringOut(mesh: Mesh, node: TransformNode) {
  const back = idle(mesh) ? bringOne(mesh) : undefined,
    asleep: Node[] = []
  for (let on: Node | null = mesh; on && on !== node; on = on.parent)
    if (!on.isEnabled(false)) {
      on.setEnabled(true)
      asleep.push(on)
    }
  return () => {
    for (const on of asleep) on.setEnabled(false)
    back?.()
  }
}

/** Starts the shaders of a few meshes, and more of them each time it is asked
 * once those are done. True when all can be drawn. Dozens at once keep the
 * graphics process busy for seconds, in which no picture comes. */
export function warm(meshes: readonly AbstractMesh[], few = 3) {
  const open = new Set<string>()
  for (const mesh of meshes) {
    if (!mesh.subMeshes?.length || mesh.isReady(true)) continue
    // Copies have shaders of their own.
    open.add(`${mesh.material?.uniqueId} ${mesh.hasThinInstances}`)
    if (open.size >= few) break
  }
  return !open.size
}

/** A graphics driver finishes a shader when something is first drawn with it.
 * Showing a whole port at once makes it do all of them in one frame. This draws
 * one hidden mesh for each shader as a speck, one in each frame, so that nothing
 * is new once the node is shown. What is still built under `except` is left out.
 * Every `yield` must last until the next frame. */
export function* rehearse(node: TransformNode, except?: TransformNode): Slices<void> {
  const scene = node.getScene()
  const known = new Set<Effect>()
  const stars: Mesh[] = [],
    cast: Mesh[] = []
  for (const mesh of node.getChildMeshes<Mesh>()) {
    if (except && mesh.isDescendantOf(except)) continue
    if (!mesh.material || !mesh.getTotalVertices()) continue
    if (mesh.isVisible) cast.push(mesh)
    // Some only cast shadows, and no camera ever sees them. One that can't be made
    // a speck would be seen.
    if (!mesh.layerMask || mesh.isWorldMatrixFrozen) continue
    const fresh = shadersOf(mesh).filter((effect) => !known.has(effect))
    if (!fresh.length) continue
    for (const effect of fresh) known.add(effect)
    stars.push(mesh)
  }
  let on: Mesh | undefined, back: (() => void) | undefined
  const enter = scene.onBeforeActiveMeshesEvaluationObservable.add(() => {
    if (!on || back) return
    const star = on,
      seen = star.isVisible,
      always = star.alwaysSelectAsActiveMesh
    for (const mesh of cast) mesh.isVisible = false
    star.isVisible = star.alwaysSelectAsActiveMesh = true
    const rest = bringOut(star, node)
    node.scaling.setAll(speck)
    node.setEnabled(true)
    back = () => {
      for (const mesh of cast) mesh.isVisible = true
      star.isVisible = seen
      star.alwaysSelectAsActiveMesh = always
      rest()
      node.scaling.setAll(1)
      node.setEnabled(false)
    }
  })
  // Only after the picture: whether a mesh can be seen, and how many copies it
  // has, is asked again when it is drawn.
  const after = () => {
    back?.()
    back = undefined
  }
  try {
    for (on of stars) {
      yield
      after()
    }
  } finally {
    after()
    scene.onBeforeActiveMeshesEvaluationObservable.remove(enter)
  }
}
