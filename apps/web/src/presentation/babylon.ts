import { Engine } from '@babylonjs/core/Engines/engine'
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine'
import { Scene } from '@babylonjs/core/scene'
import { PointerEventTypes } from '@babylonjs/core/Events/pointerEvents'
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { CreateLineSystem } from '@babylonjs/core/Meshes/Builders/linesBuilder'
import '@babylonjs/core/Culling/ray'
import type { AssetLibrary, Instance } from './library.ts'
import { locate, type Policy, toAssetRotation } from './space.ts'
import type { Entity, Frame, Tool } from './views.ts'
import { type Arc, paths } from './path.ts'

async function nativeGPU(canvas: HTMLCanvasElement) {
  const { WebGPUEngine } = await import('@babylonjs/core/Engines/webgpuEngine')
  if (!(await WebGPUEngine.IsSupportedAsync)) throw Error('WebGPU adapter unavailable')
  // Native WGSL only. A deployment using GLSL translation needs separately
  // pinned local compilers. Empty paths prevent Babylon's CDN defaults.
  const local = { jsPath: '', wasmPath: '' }
  const engine = new WebGPUEngine(canvas, { glslangOptions: local, twgslOptions: local })
  try {
    await engine.initAsync(local, local)
    return engine
  } catch (error) {
    engine.dispose()
    throw error
  }
}

/** Limit the wait for a start that may never answer. An engine that comes too late is disposed. */
async function within(ms: number, start: Promise<AbstractEngine>) {
  let timer: ReturnType<typeof setTimeout> | undefined
  let late = false
  start.then(
    (engine) => {
      if (late) engine.dispose()
    },
    () => {},
  )
  const limit = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      late = true
      reject(Error(`WebGPU gave no answer in ${ms / 1000} s`))
    }, ms)
  })
  try {
    return await Promise.race([start, limit])
  } finally {
    clearTimeout(timer)
  }
}

export async function displayBackend(
  canvas: HTMLCanvasElement,
  options: {
    webGPU?: boolean
    /** Longest wait for WebGPU before WebGL 2 takes over. */
    startMs?: number
    initialize?: (canvas: HTMLCanvasElement) => Promise<AbstractEngine>
  } = {},
) {
  let failure: string | undefined, engine: AbstractEngine | undefined
  if (options.webGPU) {
    try {
      engine = await within(options.startMs ?? 5000, (options.initialize ?? nativeGPU)(canvas))
    } catch (error) {
      failure = String(error)
      // An attempted backend may already have consumed this canvas's context.
      const other = canvas.cloneNode(false) as HTMLCanvasElement
      canvas.replaceWith(other)
      canvas = other
    }
  }
  if (!engine) {
    const gl = new Engine(canvas, true, { stencil: false })
    if (gl.webGLVersion < 2) {
      gl.dispose()
      throw Error('WebGL 2 unavailable')
    }
    engine = gl
  }
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  return { engine, scene, canvas, failure }
}

export type SpatialHost = {
  scene: Scene
  assets: AssetLibrary
  policy: (frame: Frame) => Policy
  model: (entity: Entity) => { id: string; radiusM?: number } | undefined
  fault: (id: string, error: unknown) => void
  graphics?: (available: boolean) => void
  refresh?: () => void
}
type Slot = { asset: string; epoch: bigint; life: AbortController; instance?: Instance }

// Instances are Babylon's. This registration only binds authorized entity
// handles to them and invalidates pending loads on replacement or disposal.
export function spatialTool<Host extends SpatialHost, I = never>(id = 'space'): Tool<Host, I> {
  return {
    id,
    mount(host, context) {
      const { scene } = host
      if (scene.floatingOriginMode) throw Error('Spatial policies require exclusive origin ownership')
      const engine = scene.getEngine()
      const slots = new Map<string, Slot>()
      let frame: Frame | undefined,
        lost = false
      function place(slot: Slot, entity: Entity, radiusM?: number) {
        if (!frame || lost || !slot.instance) return
        const { root } = slot.instance
        const { position, scale } = locate(entity.positionM, host.policy(frame), radiusM)
        root.position.set(...position)
        root.rotationQuaternion ??= Quaternion.Identity()
        root.rotationQuaternion.set(...toAssetRotation(entity.attitude ?? [0, 0, 0, 1]))
        root.scaling.setAll(scale)
        root.setEnabled(true)
      }
      function drop(id: string, slot: Slot) {
        slots.delete(id)
        slot.life.abort()
      }
      function attach(id: string, epoch: bigint, asset: string) {
        const slot: Slot = { asset, epoch, life: new AbortController() }
        slots.set(id, slot)
        host.assets
          .acquire(asset, id, slot.life.signal)
          .then((instance) => {
            if (slot.life.signal.aborted) return
            slot.instance = instance
            instance.root.setEnabled(false)
            const current = frame?.snapshot.entities.find((e) => e.id === id && e.epoch === epoch)
            if (current) place(slot, current, host.model(current)?.radiusM)
            if (instance.failures.length) host.fault(id, instance.failures)
          })
          .catch((error) => {
            if (!slot.life.signal.aborted) {
              drop(id, slot)
              host.fault(id, error)
            }
          })
        return slot
      }
      function update(next: Frame) {
        frame = next
        const desired = new Set<string>()
        for (const e of next.snapshot.entities) {
          const model = host.model(e)
          if (!model) continue
          desired.add(e.id)
          let slot = slots.get(e.id)
          if (slot && (slot.epoch !== e.epoch || slot.asset !== model.id)) {
            drop(e.id, slot)
            slot = undefined
          }
          place(slot ?? attach(e.id, e.epoch, model.id), e, model.radiusM)
        }
        for (const [id, slot] of slots) if (!desired.has(id)) drop(id, slot)
      }
      const pick = scene.onPointerObservable.add((info) => {
        if (!frame || lost) return
        const mesh = info.pickInfo?.pickedMesh
        const id = mesh?.metadata?.stableId
        const slot = slots.get(id)
        if (
          !mesh ||
          !slot?.instance ||
          !(mesh === slot.instance.root || mesh.isDescendantOf(slot.instance.root))
        )
          return
        context.select({ id, epoch: slot.epoch, element: mesh.metadata.subElement })
      }, PointerEventTypes.POINTERPICK)
      const down = engine.onContextLostObservable.add(() => {
        lost = true
        host.graphics?.(false)
      })
      const up = engine.onContextRestoredObservable.add(() => {
        lost = false
        if (frame) update(frame)
        host.graphics?.(true)
        host.refresh?.()
      })
      return {
        update,
        suspend() {
          frame = undefined
          for (const slot of slots.values()) slot.instance?.root.setEnabled(false)
        },
        dispose() {
          pick.remove()
          down.remove()
          up.remove()
          for (const [id, slot] of slots) drop(id, slot)
        },
      }
    },
  }
}

export function trajectory(
  scene: Scene,
  arcs: readonly Arc[],
  policy: Policy,
  cssWidth: number,
  cssHeight: number,
) {
  const camera = scene.activeCamera
  if (scene.floatingOriginMode || !camera || cssWidth <= 0 || cssHeight <= 0)
    throw Error('Missing projection viewport')
  const viewport = camera.viewport.toGlobal(cssWidth, cssHeight)
  const transform = scene.getTransformMatrix().clone()
  const segments = paths(arcs, (p) => {
    const v = new Vector3(...locate(p, policy).position)
    const screen = Vector3.Project(v, Matrix.IdentityReadOnly, transform, viewport)
    return [screen.x, screen.y]
  })
  const mesh = CreateLineSystem(
    'trajectory',
    {
      lines: segments.map((run) =>
        run.map((p) => new Vector3(...locate(p.positionM, policy).position)),
      ),
    },
    scene,
  )
  mesh.isPickable = false
  return { mesh, segments }
}
