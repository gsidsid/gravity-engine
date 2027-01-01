import { Constants } from '@babylonjs/core/Engines/constants'
import type { Scene } from '@babylonjs/core/scene'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { overlay } from '../renderer/overlay.ts'
import { dipped } from './contact.wgsl.ts'
import type { Motion } from './fabrication'
import { thicknessOf } from '../light/haze'
import { frames, belted, offset as rollingOffset } from '../motorpool/chassis'
import { assigned } from './traffic'

const bend = Math.PI * 0.5

// A short-range projector for contact, tail lamps and low-beam spill.
// The same analytic track drives the geometry, optics and diffuse footprint.
export function contact(scene: Scene, root: TransformNode, trucks: Motion[]) {
  if (!trucks.length) return { update() {}, dispose() {} }
  const mat = overlay('Surface • tyre contact and dipped beams', scene, dipped, {
    attributes: ['position', 'uv', 'chassis', 'axle', 'cone'],
    uniforms: ['worldViewProjection', 'air'],
  }, Constants.ALPHA_PREMULTIPLIED_PORTERDUFF)
  const haze = thicknessOf(scene)
  mat.onBindObservable.add(() => mat.getEffect()?.setFloat('air', haze.value))
  mat.zOffset = -1.74
  mat.zOffsetUnits = -2.1
  const mesh = new Mesh('Surface • moving light pools', scene)
  const p = new Float32Array(12 * trucks.length),
    uv: number[] = [],
    chassis: number[] = [],
    axle: number[] = [],
    cone: number[] = [],
    idx: number[] = []
  for (let j = 0; j < trucks.length; j++) {
    const i = j * 4
    const { role, site } = assigned.get(trucks[j]) ?? { role: 'tanker', site: 'range' }
    const { half, nose, tail, axles } = frames[role]
    const belt = belted(role, site)
    const footprint = belt
      ? [axles[0], axles.at(-1)!, 100, 100]
      : [axles[0], axles[1], axles[2], axles[3] ?? axles[2]]
    const spectrum =
      role === 'tug' || role === 'service'
        ? [0.154, 0.192, 0.233]
        : role === 'cargo' || role === 'carrier'
          ? [0.173, 0.194, 0.217]
          : [0.236, 0.18, 0.101]
    for (let j = 0; j < 4; j++) {
      axle.push(...footprint)
      cone.push(...spectrum, rollingOffset(role, site))
    }
    uv.push(-8, tail - 5, 8, tail - 5, 8, nose + 18, -8, nose + 18)
    for (let k = 0; k < 4; k++) chassis.push(half, nose, tail)
    idx.push(i, i + 1, i + 2, i + 2, i + 3, i)
  }
  mesh.setVerticesData('position', p, true)
  mesh.setVerticesData('uv', uv)
  mesh.setVerticesData('chassis', chassis, false, 3)
  mesh.setVerticesData('axle', axle, false, 4)
  mesh.setVerticesData('cone', cone, false, 4)
  mesh.setIndices(idx)
  mesh.alwaysSelectAsActiveMesh = true
  mesh.parent = root
  mesh.material = mat
  mesh.isPickable = false
  return {
    update(t: number) {
      let m = 0,
        n = 0
      for (const truck of trucks) {
        const [x, y, z, angle = 0, , , , across = 0, grade = 0] = truck(t),
          future = assigned.get(truck)?.reversible ? truck(t + 0.15) : undefined,
          reversing =
            future &&
            (future[0] - x) * Math.sin(angle * bend) + (future[2] - z) * Math.cos(angle * bend) < -1e-5,
          a = (angle + (reversing ? 2 : 0)) * bend,
          co = Math.cos(a),
          si = Math.sin(a)
        for (let i = 0; i < 4; i++) {
          const u = uv[m++],
            v = uv[m++]
          p[n++] = x + co * u + si * v
          p[n++] = y + 0.036 + (reversing ? -1 : 1) * (u * across + v * grade)
          p[n++] = z - si * u + co * v
        }
      }
      mesh.updateVerticesData('position', p)
    },
    dispose() {
      mat.dispose()
    },
  }
}
