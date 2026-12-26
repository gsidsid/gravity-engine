import { Matrix } from '@babylonjs/core/Maths/math.vector'
import { pipelineOf } from '../light/pipeline'
import { webOf } from '../light/web'
import { registerReveal, setReveal } from './reveal'
import { attachCoating } from './environment'
import { resolveHull, type HullShape } from './shape'
export { defaultHull, resolveHull, type HullSection, type HullShape } from './shape'
export { chassis } from './hull'
export { moduleShell, type Pod } from './pods'
import { signal } from './navigation'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Shell, tau } from './geometry'
import { finish } from './finish'
import { chassis } from './hull'
import { exhaust } from './plume'
import { type Pod, moduleShell } from './pods'

/** Right-handed metres, +X nose, +Y dorsal. Time is absolute in seconds.
 * The hull, current payload and all engine volumes use one draw apiece.
 */
export function createVessel(scene: Scene, input?: Partial<HullShape>) {
  const root = new TransformNode('KESTREL', scene)
  const coat = finish(scene)
  attachCoating(root, coat.material)
  registerReveal(root, coat.material)
  let shape = resolveHull(input)
  let active: Pod = 'freight'
  function createChassis() {
    const body = new Shell(true)
    chassis(body, shape)
    const mesh = body.upload('Kestrel • flight chassis', root, scene, coat.material, true)
    expose(mesh)
    return mesh
  }
  // Rays meet the ship as one moving solid for the hull and one for its load.
  const solids = new Map<Mesh, { pose: Float32Array; drop: () => void }>()
  function expose(mesh: Mesh) {
    const web = webOf(scene)
    if (!web) return
    const color = mesh.getVerticesData('color')!,
      finishes = mesh.getVerticesData('uv2')!
    const pose = new Float32Array(16)
    const drop = web.follow(
      mesh,
      pose,
      () => (mesh.isEnabled() ? 1 : 0),
      (t, index, out) => {
        const a = index[t * 3],
          kind = finishes[a * 2 + 1]
        out.r = color[a * 4]
        out.g = color[a * 4 + 1]
        out.b = color[a * 4 + 2]
        out.rough = finishes[a * 2]
        out.metal = kind > 1 && kind < 1.5 ? 0 : kind > 1.5 && kind < 2.5 ? 1 : Math.min(1, kind)
        if (kind > 3.5) out.glow = 5
        else if (kind > 2.5) out.metal = 0
      },
    )
    solids.set(mesh, { pose, drop })
    reshaped = true
    mesh.onDisposeObservable.addOnce(() => {
      drop()
      solids.delete(mesh)
    })
  }
  let reshaped = false
  const place = scene.onBeforeRenderObservable.add(() => {
    if (reshaped) pipelineOf(scene)?.shape([...solids.keys()].filter((m) => m.isEnabled()))
    reshaped = false
    const frame = pipelineOf(scene)?.frame
    if (!solids.size || !frame) return
    const ground = frame.site?.isEnabled() ? frame.site.computeWorldMatrix(true) : undefined
    const local = root.computeWorldMatrix(true)
    const pose = ground ? local.multiply(Matrix.Invert(ground)) : local
    for (const solid of solids.values()) pose.copyToArray(solid.pose)
  })
  let body = createChassis()
  let plume = exhaust(scene, root, shape)
  const modules = new Map<Pod, Mesh>()

  function fit(pod: Pod) {
    active = pod
    if (!modules.has(pod)) {
      const shell = new Shell(true)
      moduleShell(shell, pod, shape)
      const mesh = shell.upload('Kestrel • ' + pod, root, scene, coat.material, true)
      modules.set(pod, mesh)
      expose(mesh)
    }
    for (const [id, mesh] of modules) mesh.setEnabled(id === pod)
  }

  let elapsed = 0,
    thrust = 0
  function update(seconds: number, throttle: number) {
    elapsed = seconds
    thrust = throttle
    const power = Number.isFinite(throttle) ? Math.max(0, Math.min(1, throttle)) : 0
    // Both shaders use integer multiples of this phase. Wrap in double
    // precision before the GPU loses sub-frame steps at large time values.
    const t = Number.isFinite(seconds) ? seconds % tau : 0
    const flash = signal(seconds)
    coat.update(t, power, flash)
    plume.update(t, power, flash)
  }

  fit('freight')
  update(0, 0)
  return {
    root,
    fit,
    reveal: (value: number) => setReveal(root, value),
    /** Rebuild on design commits, preserving attitude, payload and material. */
    reshape(input?: Partial<HullShape>) {
      const next = resolveHull(input)
      if (JSON.stringify(next) === JSON.stringify(shape)) return
      shape = next
      body.dispose()
      body = createChassis()
      for (const m of modules.values()) m.dispose()
      modules.clear()
      fit(active)
      plume.dispose()
      plume = exhaust(scene, root, shape)
      update(elapsed, thrust)
    },
    update,
    dispose() {
      place.remove()
      root.dispose()
      modules.clear()
      plume.dispose()
      coat.dispose()
    },
  }
}
