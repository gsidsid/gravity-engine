import { Constants } from '@babylonjs/core/Engines/constants'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { overlay } from '../renderer/overlay.ts'
import { footprint } from './contact.wgsl.ts'
import { thicknessOf } from '../light/haze'

/** Grade-local contact under systems smaller than a texel of the
 * long-range depth map. This supplements sun and structural occlusion.
 * A single static buffer serves the field, with no per-tick allocations. */
export type Imprint = [
  x: number,
  y: number,
  z: number,
  turn: number,
  width: number,
  length: number,
  strength?: number,
]
export function earthContact(parent: TransformNode, marks: Imprint[]) {
  if (!marks.length) return
  const positions = [],
    uv = [],
    idx = [],
    density = []
  for (const [x, y, z, turn, w, h, k = 0.42] of marks) {
    const a = turn * Math.PI * 0.5,
      c = Math.cos(a),
      s = Math.sin(a)
    const i = positions.length / 3
    for (const v of [-1, 1])
      for (const u of [-1, 1]) {
        positions.push(x + c * u * w + s * v * h, y + 0.013, z - s * u * w + c * v * h)
        uv.push(u, v)
        density.push(k)
      }
    idx.push(i, i + 1, i + 3, i, i + 3, i + 2)
  }
  const scene = parent.getScene()
  const shader = overlay('Terminal • contact occlusion', scene, footprint, {
    attributes: ['position', 'uv', 'strength'],
    uniforms: ['worldViewProjection', 'air'],
  }, Constants.ALPHA_COMBINE)
  const haze = thicknessOf(scene)
  shader.onBindObservable.add(() => shader.getEffect()?.setFloat('air', haze.value))
  shader.zOffset = -1.717
  shader.zOffsetUnits = -3.17
  const mesh = new Mesh('Terminal • equipment contact', scene)
  mesh.setVerticesData('position', positions)
  mesh.setVerticesData('uv', uv)
  mesh.setVerticesData('strength', density, false, 1)
  mesh.setIndices(idx)
  mesh.parent = parent
  mesh.material = shader
  mesh.isPickable = false
  mesh.onDisposeObservable.addOnce(() => shader.dispose())
}
