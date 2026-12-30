import { Buffer, type VertexBuffer } from '@babylonjs/core/Buffers/buffer.js'
import type { RenderTargetWrapper } from '@babylonjs/core/Engines/renderTargetWrapper.js'
import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine.js'
import type { Effect } from '@babylonjs/core/Materials/effect.js'
import type { Material } from '@babylonjs/core/Materials/material.js'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh.js'
import type { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import type { SubMesh } from '@babylonjs/core/Meshes/subMesh.js'
import type { Scene } from '@babylonjs/core/scene.js'

// Occluders first. Ground and water cover most of the chart, so give
// nearer objects a chance to reject their fragments before shading.
const order = { solid: 0, cutout: 1, skyline: 2, ground: 3, water: 4, colour: 5, sky: 6 }
type Surface = Exclude<keyof typeof order, 'colour' | 'sky'>
const writers = new WeakMap<Effect, Surface>()

/** Declare the extra normal, base and metadata outputs before the first
 * readiness check. Babylon reports each variant here, including cached
 * effects and replacements that are still compiling behind a live one. */
export function surfaceMaterial(material: Material, phase: Surface | ((part: SubMesh | null) => Surface)) {
  material.onEffectCreatedObservable.add(({ effect, subMesh }) => {
    writers.set(effect, typeof phase === 'function' ? phase(subMesh) : phase)
  })
}

export function surfaceOrder(part: SubMesh) {
  const material = part.getMaterial(), effect = part.effect
  if (!material || !effect) return order.colour
  if (material.disableDepthWrite) return order.sky
  return order[writers.get(effect) ?? 'colour']
}

const reserved = new WeakMap<Effect, Set<string>>()
const opaque = new WeakMap<Scene, Map<SubMesh, Effect>>()
const transparent = new WeakMap<Scene, Map<SubMesh, Effect>>()

// Streets install their first address only once it enters a view. Give
// the launch draw the identical matrix and optional form layout without
// adding any instance to the survey or modifying the permanent geometry.
const addresses = new WeakMap<Scene, Record<string, VertexBuffer>>()
function trialAddress(scene: Scene, engine: WebGPUEngine) {
  let streams = addresses.get(scene)
  if (!streams) {
    const data = Float32Array.of(1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1, 0)
    const buffer = new Buffer(engine, data, false, 17, false, true)
    streams = { cityDrawing: buffer.createVertexBuffer('cityDrawing', 16, 1, 1) }
    for (let i = 0; i < 4; i++) {
      const key = 'world' + i
      streams[key] = buffer.createVertexBuffer(key, 4 * i, 4, 16)
    }
    scene.onDisposeObservable.addOnce(() => buffer.dispose())
    addresses.set(scene, streams)
  }
  return streams
}

// One material can use a compact street vertex, a full wall, or both.
// Babylon's hash covers format, stride and instancing. Offsets and the
// grouping of interleaved attributes also affect the WebGPU layout.
function surfaceLayout(mesh: Mesh, effect: Effect) {
  const m = mesh.material!
  let key = [m.fillMode, m.sideOrientation ?? mesh.sideOrientation, m.backFaceCulling, m.zOffset, m.zOffsetUnits].join()
  let previous
  for (const name of effect.getAttributesNames()) {
    if (mesh.metadata?.streetInstances && (name === 'cityDrawing' || name.startsWith('world'))) continue
    const v = mesh.getVertexBuffer(name)
    const current = v?.getBuffer()
    key += v ? (current === previous ? '+' : '/') + v.hashCode + ':' + v.byteOffset : '/-'
    previous = current
  }
  return key
}

export const transparencyPending = (scene: Scene) => transparent.has(scene)
export const surfacesPending = (scene: Scene) => opaque.has(scene) || transparencyPending(scene)

/** Keep one representative per layout as the builder checks each mesh. */
export function reserveSurfaces(scene: Scene, mesh: AbstractMesh, pass: 'surface' | 'overlay' = 'surface') {
  if (!mesh.subMeshes?.length || mesh.isDisposed()) return
  for (const part of mesh.subMeshes) {
    const effect = part.effect
    if (!effect || part.indexCount < 3) continue
    const phase = writers.get(effect)
    if (pass === 'surface' && phase !== 'solid' && phase !== 'cutout' && phase !== 'skyline') continue
    const source = part.getRenderingMesh()
    const copies = !!source._thinInstanceDataStorage?.matrixBuffer || !!source.metadata?.streetInstances
    if (source !== mesh || !source.material ||
        effect.defines.includes('#define THIN_INSTANCES') !== copies) continue
    const material = source.material
    const blend = material.needAlphaBlendingForMesh(source)
    if (pass === 'overlay' && !blend) continue
    const waiting = blend ? transparent : opaque
    const layout = (blend ? material.alphaMode + '/' : '-') + surfaceLayout(source, effect)
    let layouts = reserved.get(effect)
    if (!layouts) reserved.set(effect, layouts = new Set())
    if (layouts.has(layout)) continue
    layouts.add(layout)
    let queue = waiting.get(scene)
    if (!queue) waiting.set(scene, queue = new Map())
    queue.set(part, effect)
  }
}

/** A compiled module can still incur a long driver stall at its first
 * submitted draw. Spread those draws over covered frames before clearing
 * the real camera target. No other pass, parent or visibility changes. */
export function prepareSurfaces(scene: Scene, engine: WebGPUEngine, blend = false) {
  const waiting = blend ? transparent : opaque
  const queue = waiting.get(scene)
  if (!queue) return
  let budget = Math.min(queue.size, 6)
  for (const [part, effect] of queue) {
    if (!budget--) break
    queue.delete(part)
    const mesh = part.getRenderingMesh()
    // StandardMaterial can return undefined for an opaque surface if no
    // Fresnel source exists. Use the same truth test as scheduling and drawing.
    if (mesh.isDisposed() || !mesh.material || part.indexCount < 3 || !effect.isReady() ||
        scene.getActiveMeshes().contains(mesh) || !!mesh.material.needAlphaBlendingForMesh(mesh) !== blend) continue
    const count = part.indexCount, forced = mesh.forcedInstanceCount
    const alpha = engine.getAlphaMode(), depth = engine.getDepthWrite()
    const linking = engine.asynchronousPipelineCreation
    const matrix = mesh._thinInstanceDataStorage?.matrixBuffer
    const binding = !matrix && mesh.metadata?.streetInstances
      ? mesh.onBeforeDrawObservable.add(() => {
        const geometry = mesh.geometry!
        engine.bindBuffers(geometry.getVertexBuffers()!, geometry.getIndexBuffer(), part.effect!, trialAddress(scene, engine))
      }) : undefined
    engine.enableScissor(0, 0, 1, 1)
    try {
      engine.asynchronousPipelineCreation = true
      engine.setAlphaMode(0)
      engine.setDepthWrite(true)
      if (matrix || binding) mesh.forcedInstanceCount = 1
      part.indexCount = 3
      mesh.render(part, blend, mesh)
      // The asynchronous linker omits the first draw and holds all passes
      // of its owner for one further frame. Retry until actually submitted.
      const owner = mesh._internalAbstractMeshDataInfo
      if ((owner._pipelineWaitOwner ?? owner)._pipelinePendingFrameId >= engine.frameId - 1) queue.set(part, effect)
    } finally {
      binding?.remove()
      engine.asynchronousPipelineCreation = linking
      part.indexCount = count
      mesh.forcedInstanceCount = forced
      engine.disableScissor()
      engine.setAlphaMode(alpha)
      engine.setDepthWrite(depth)
      scene.resetCachedMaterial()
    }
  }
  if (!queue.size) waiting.delete(scene)
}

type Masks = { all: number[]; colour: number[]; materials: number[] }
const targets = new WeakMap<RenderTargetWrapper, Masks>()

/** Only the primary geometry target has this contract. Other views can
 * draw the same effects into a cube, depth map or display target. */
export function surfaceTarget(engine: WebGPUEngine, target: RenderTargetWrapper) {
  let masks = targets.get(target)
  if (!masks) {
    masks = {
      all: engine.buildTextureLayout([true, true, true, true]),
      colour: engine.buildTextureLayout([true, false, false, false]),
      materials: engine.buildTextureLayout([false, true, true, true]),
    }
    targets.set(target, masks)
  }
  return masks
}

/** Select the pipeline write mask just before an admitted draw. A clear
 * or an intervening pass can change it without changing the effect. */
export function selectSurfaceOutputs(engine: WebGPUEngine, effect: Effect | null) {
  const target = engine._currentRenderTarget
  const masks = target && targets.get(target)
  if (!masks) return
  const layout = effect && writers.has(effect) ? masks.all : masks.colour
  if (engine._mrtAttachments !== layout) engine.bindAttachments(layout)
}
