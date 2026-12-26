import { pipelineOf } from '../light/pipeline'
import { webOf } from '../light/web'
import { registerReveal, visibility } from '../vessel/reveal'
import type { Scene } from '@babylonjs/core/scene'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { tau } from '../vessel/geometry'
import { uploadShell } from '../vessel/upload'
import { finish } from '../capsule/finish'
import { flow } from '../capsule/flow'
import { entryShield } from './shield'
import { debris } from './debris'

function fraction(value: number) {
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0
}

// Project a conservative body envelope onto each axis of the flow frame.
// This presents a wider bow shock when the craft enters broadside.
function support(v: Vector3) {
  const { x, y, z } = v
  return Math.max(
    Math.hypot(11.9 * x, 3.4 * y, 3.2 * z),
    Math.abs(7.56 * x) + Math.abs(4.55 * z) + Math.hypot(4.49 * x, 2.1 * y, 2.1 * z),
  )
}

/** The article is bolted to the body, while the shock and fragments follow
 * the actual world-space relative velocity. No simulation state is mutated.
 */
export function createHeat(scene: Scene, root: TransformNode) {
  const coating = finish(scene)
  registerReveal(root, coating.material)
  const hardware = uploadShell(entryShield(), 'Kestrel • ablative shield', root, scene, coating.material)
  // Rays meet the shield as charred solid where it stands this frame.
  const pose = new Float32Array(16)
  const drop = webOf(scene)?.follow(
    hardware,
    pose,
    () => (hardware.isEnabled() ? 1 : 0),
    (_triangle, _index, out) => {
      out.r = out.g = out.b = 0.2
      out.rough = 0.9
      out.metal = 0
    },
  )
  const place =
    drop &&
    scene.onBeforeRenderObservable.add(() => {
      const site = pipelineOf(scene)?.frame.site
      const world = hardware.computeWorldMatrix(true)
      const local = site?.isEnabled() ? world.multiply(Matrix.Invert(site.computeWorldMatrix(true))) : world
      local.copyToArray(pose)
    })
  const stream = new TransformNode('Kestrel • entry wind frame', scene)
  // The vessel's exterior is culled at the pilot eyepoint. Keep the
  // existing shock geometry alive there, with the same motion and phase.
  const mount = new TransformNode('Entry • body pose', scene)
  mount.rotationQuaternion = Quaternion.Identity()
  stream.parent = mount
  const orientation = Quaternion.Identity()
  stream.rotationQuaternion = orientation
  const plasma = flow(scene, stream)
  const fragments = debris(scene, root)
  const inverse = Matrix.Identity()
  const xAxis = new Vector3(1, 0, 0),
    yAxis = new Vector3(0, 1, 0),
    zAxis = new Vector3(0, 0, 1)
  const wind = new Vector3(),
    up = new Vector3(),
    side = new Vector3()

  function update(
    t: number,
    heat: number,
    skinK: number,
    shield: number,
    failed: boolean,
    velocity: Vector3,
    cockpit = 0,
    /** False when the light pipeline draws the hot air itself. */
    air = true,
  ) {
    const power = fraction(heat),
      remaining = fraction(shield)
    const phase = Number.isFinite(t) ? t % tau : 0
    hardware.setEnabled(remaining > 0)
    if (remaining > 0) coating.update(power, Number.isFinite(skinK) ? skinK : 0, remaining, failed)
    if (power > 0 || failed) {
      const body = root.computeWorldMatrix(true)
      body.decompose(mount.scaling, mount.rotationQuaternion!, mount.position)
      body.invertToRef(inverse)
      Vector3.TransformNormalToRef(velocity, inverse, wind)
      const len = wind.length()
      if (Number.isFinite(len) && len > 1e-8) wind.scaleInPlace(1 / len)
      else wind.copyFrom(xAxis)
      Quaternion.FromUnitVectorsToRef(xAxis, wind, orientation)
      yAxis.rotateByQuaternionToRef(orientation, up)
      zAxis.rotateByQuaternionToRef(orientation, side)
      const fore = Math.max(support(wind), remaining > 0 ? 12.67 * wind.x : 0)
      // Match the small capsule's 1.571 m tip and 0.939 m shoulder
      // to the tug without inheriting the craft's attitude as wind.
      const length = Math.max(4.3, fore / 1.52)
      stream.scaling.set(length, support(up) / 0.91, support(side) / 0.91)
      wind.scaleToRef(fore + 0.49 - 1.571 * length, stream.position)
    }
    const visible = visibility(root)
    const coverage = cockpit > 0 ? 1 : visible
    // The light pipeline traces the gas only around a visible hull. From the
    // seat the shell takes over, dimmed to match how that pipeline adds light.
    const shell = air || (cockpit > 0 && !root.isEnabled())
    plasma.update(phase, shell ? (air ? power : power * 0.73) * coverage : 0, failed && coverage > 0, cockpit > 0)
    fragments.update(phase, failed && visible > 0, wind)
  }
  update(0, 0, 288, 0, false, xAxis)
  return {
    update,
    dispose() {
      drop?.()
      if (place) scene.onBeforeRenderObservable.remove(place)
      hardware.dispose()
      mount.dispose()
      fragments.dispose()
      plasma.dispose()
      coating.dispose()
    },
  }
}
