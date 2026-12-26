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
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { hingeLines } from './foils'

/** Right-handed metres, +X nose, +Y dorsal. Time is absolute in seconds.
 * The hull, current payload and all engine volumes use one draw apiece, and
 * so does each elevon and rudder.
 */
export function createVessel(scene: Scene, input?: Partial<HullShape>) {
  const root = new TransformNode('KESTREL', scene)
  const coat = finish(scene)
  attachCoating(root, coat.material)
  registerReveal(root, coat.material)
  let shape = resolveHull(input)
  let active: Pod = 'freight'
  // Left and right elevon, then left and right rudder, as the flight reports
  // them. A mesh keeps the axes of the ship and turns about its hinge line.
  let surfaces: { mesh: Mesh; pivot: Vector3; axis: Vector3; angle: number }[] = []
  function createChassis() {
    const body = new Shell(true)
    const side = () => ({ elevon: new Shell(true), rudder: new Shell(true) })
    const [left, right] = [side(), side()]
    chassis(body, shape, [left, right])
    const lines = hingeLines(shape)
    surfaces = [left.elevon, right.elevon, left.rudder, right.rudder].map((shell, i) => {
      const name = (i % 2 ? 'right ' : 'left ') + (i < 2 ? 'elevon' : 'rudder')
      const mesh = shell.upload('Kestrel • ' + name, root, scene, coat.material, true)
      const [from, to] = lines[i].map((p) => Vector3.FromArray(p))
      return { mesh, pivot: from, axis: to.subtract(from).normalize(), angle: 0 }
    })
    return body.upload('Kestrel • flight chassis', root, scene, coat.material, true)
  }
  /** Follow the flight, and swing back when it stops steering with the air. */
  function steer(dt: number, angles?: readonly number[]) {
    surfaces.forEach((s, i) => {
      const reach = angles ? 4 * dt : dt
      const angle = s.angle + Math.max(-reach, Math.min(reach, (angles?.[i] ?? 0) - s.angle))
      if (angle === s.angle) return
      s.angle = angle
      const turn = Quaternion.RotationAxis(s.axis, angle)
      s.mesh.rotationQuaternion = turn
      s.mesh.position = s.pivot.subtract(s.pivot.applyRotationQuaternion(turn))
    })
  }
  let body = createChassis()
  let plume = exhaust(scene, root, shape)
  const modules = new Map<Pod, Mesh>()

  function fit(pod: Pod) {
    active = pod
    if (!modules.has(pod)) {
      const shell = new Shell(true)
      moduleShell(shell, pod, shape)
      modules.set(pod, shell.upload('Kestrel • ' + pod, root, scene, coat.material, true))
    }
    for (const [id, mesh] of modules) mesh.setEnabled(id === pod)
  }

  let elapsed = 0,
    thrust = 0
  function update(seconds: number, throttle: number, angles?: readonly number[]) {
    const dt = seconds - elapsed
    steer(dt > 0 && dt < 1 ? dt : 1, angles)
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
      for (const { mesh } of surfaces) mesh.dispose()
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
      root.dispose()
      modules.clear()
      plume.dispose()
      coat.dispose()
    },
  }
}
