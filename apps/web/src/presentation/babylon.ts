import { startGPU } from '../gpu/device'
import { Scene } from '@babylonjs/core/scene'
import { PointerEventTypes } from '@babylonjs/core/Events/pointerEvents'
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { CreateLineSystem } from '@babylonjs/core/Meshes/Builders/linesBuilder'
import '@babylonjs/core/Culling/ray'
import type { AssetLibrary, Instance } from './library.ts'
import { locate, type Policy, toAssetRotation } from './space.ts'
import type { Entity, Frame, Tool } from './views.ts'
import { type Arc, paths } from './path.ts'

export async function displayBackend(canvas: HTMLCanvasElement) {
  const engine = await startGPU(canvas)
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  return { engine, scene, canvas }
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
