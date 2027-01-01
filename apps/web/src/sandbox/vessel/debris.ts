import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import type { EnginePack } from '../avionics/vehicle.ts'
import type { Debris } from '../simulation/debris.ts'
import type { Triple } from '../simulation/schema.ts'
import { cross, type local, spin, sub } from '../simulation/frames.ts'

/** Worker poses are inertial. Neither a new terrain chart nor a restart
 * should relocate the wreck. Undefined means an older flight without poses,
 * while an empty rows list explicitly retires every detached body. */
export type DebrisView = {
  rows: readonly Debris[]
  reference: Triple
  horizon: ReturnType<typeof local>
  visible: boolean
  time_s: number
  engines: EnginePack
}

export function projectDebris(scene: Scene, view: DebrisView) {
  const { east, up, north, project } = view.horizon
  const toLocal = Quaternion.RotationQuaternionFromAxis(
    Vector3.FromArray(east), Vector3.FromArray(up), Vector3.FromArray(north).negateInPlace(),
  ).conjugateInPlace()
  const camera = scene.activeCamera
  const focal = camera ? .5 * scene.getEngine().getRenderHeight() / Math.tan(.5 * camera.fov) : Infinity
  const arm = new Vector3(), turn = new Quaternion()
  return (node: TransformNode, row: Debris, diameter: number) => {
    // Subtract the inertial positions in double precision. A float world
    // matrix at planetary radius would lose the clearance under a wing.
    node.position.set(...project(sub(row.at_m, view.reference)))
    const distance = camera ? Vector3.Distance(node.position, camera.globalPosition) : 0
    const visible = view.visible && (!camera || (distance < camera.maxZ + diameter &&
      (distance < diameter || diameter*focal > .35*distance)))
    if (visible !== node.isEnabled(false)) node.setEnabled(visible)
    if (!visible) return false
    const localTurn = node.rotationQuaternion ??= Quaternion.Identity()
    toLocal.multiplyToRef(turn.set(...row.turn), localTurn)
    // The worker carries the COM. Mesh vertices are still measured
    // from the original body origin, including the flaps and nozzles.
    arm.set(...row.center_m).applyRotationQuaternionInPlace(localTurn)
    node.position.subtractInPlace(arm)
    return true
  }
}

export function debrisVelocity(view: DebrisView, row: Debris) {
  return view.horizon.project(sub(row.velocity_m_s, cross([0, 0, spin], row.at_m)))
}
