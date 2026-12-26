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
import { driveHeat, drivePower, registerDrive } from './driveHeat.ts'
import { type Pod, moduleShell } from './pods'
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { hingeLines } from './foils'
import { createScars, type Wounds } from './scars'
export type { Wounds } from './scars'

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
  const scars = createScars(coat.material)
  scars.place(shape)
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
      expose(mesh)
      return { mesh, pivot: from, axis: to.subtract(from).normalize(), angle: 0 }
    })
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
      places = mesh.getVerticesData('uv')!,
      finishes = mesh.getVerticesData('uv2')!
    const pose = new Float32Array(16)
    const drop = web.follow(
      mesh,
      pose,
      () => (mesh.isEnabled() ? 1 : 0),
      (t, index, out) => {
        const a = index[t * 3],
          kind = Math.abs(finishes[a * 2 + 1])
        out.r = color[a * 4]
        out.g = color[a * 4 + 1]
        out.b = color[a * 4 + 2]
        out.rough = finishes[a * 2]
        out.clear = places[a * 2] >= 0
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
      const mesh = shell.upload('Kestrel • ' + pod, root, scene, coat.material, true)
      modules.set(pod, mesh)
      expose(mesh)
    }
    for (const [id, mesh] of modules) mesh.setEnabled(id === pod)
  }

  const fallbackHeat = driveHeat()
  let elapsed = 0,
    thrust = 0,
    retained = 0
  function update(
    seconds: number,
    throttle: number,
    angles?: readonly number[],
    wounds?: Wounds,
    frame = 0,
    heat?: number,
  ) {
    const dt = seconds - elapsed
    scars.update(frame, wounds)
    steer(dt > 0 && dt < 1 ? dt : 1, angles)
    elapsed = seconds
    const power = drivePower(throttle)
    thrust = power
    retained =
      heat === undefined
        ? fallbackHeat(seconds, power)
        : Number.isFinite(heat)
          ? Math.min(1, Math.max(0, heat))
          : 0
    // The classic shaders use integer multiples of this phase. Wrap in double
    // precision before the GPU loses sub-frame steps at large time values.
    const t = Number.isFinite(seconds) ? seconds % tau : 0
    const flash = signal(seconds)
    coat.update(t, power, flash, retained)
    plume.update(t, power, flash, seconds)
  }

  registerDrive(root, (seconds, power, heat) => {
    if (heat !== retained) {
      retained = heat
      coat.material.setFloat('linerHeat', heat)
    }
    // Most frames are cold coast. Touch the volume only if firing or
    // cutting out, keeping the controller's beacon on its original clock.
    if (power === thrust && (!power || seconds === elapsed)) return
    thrust = power
    coat.material.setFloat('power', power)
    plume.update(seconds % tau, power, signal(elapsed), seconds)
  })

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
      scars.place(shape)
      body.dispose()
      for (const { mesh } of surfaces) mesh.dispose()
      body = createChassis()
      for (const m of modules.values()) m.dispose()
      modules.clear()
      fit(active)
      plume.dispose()
      plume = exhaust(scene, root, shape)
      update(elapsed, thrust, undefined, undefined, 0, retained)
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
