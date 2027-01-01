import { Constants } from '@babylonjs/core/Engines/constants'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { overlay } from '../renderer/overlay.ts'
import { ventOptics } from './optics.wgsl.ts'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { bleed } from './industry'
import { type Pose, elevation } from './fabrication'
import { districts } from './layout'

export type Outlet = [x: number, y: number, z: number, scale: number]

// Cold boil-off, carried east from the active vent. The shape is evaluated
// from elapsed time. Seeking a replay needs no particle buffer or catch-up.
export function vent(
  scene: Scene,
  root: TransformNode,
  sites: readonly Pose[],
  sources?: readonly Outlet[],
) {
  const n = 24
  const vertices: number[] = [],
    uv: number[] = [],
    uv2: number[] = [],
    indices: number[] = []
  const outlets: Outlet[] = sources ? [...sources] : [[...bleed, 1.43]]
  if (!sources) {
    for (const [x, h, z, turn, sx, sy] of sites) {
      for (const t of [-1, 1])
        outlets.push([
          x - (turn ? -1 : 1) * 6.16 * (sx ?? 1),
          h + (sy ?? 1) * 39.5,
          z + t * 24.41,
          1.51 + t * 0.24,
        ])
    }
    for (const [i, [x, z]] of districts.launch.entries()) {
      const y = elevation(x, z),
        k = i ? 1.081 : 0.93
      for (const [h, u, v, d] of [
        [48, -19, -27, 2.27],
        [186, -24, 5, 1.46],
        [34, -46, 42, 1.417],
        [10, 73, -161, 1.617],
        [8, -63, 110, 1.416],
      ])
        outlets.push([x + (i ? -1 : 1) * u * k, y + k * (14.367 + h), z + (i ? -1 : 1) * v * k, d])
    }
  }
  if (!outlets.length) return { update() {}, dispose() {} }
  const material = overlay('Service • cryogenic vapour', scene, ventOptics, {
    attributes: ['position', 'uv', 'uv2'],
    uniforms: ['worldView', 'projection', 'phase'],
  }, Constants.ALPHA_COMBINE)
  for (const [id, at] of outlets.entries())
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < 4; j++) {
        vertices.push(at[0], at[1], at[2])
        uv2.push(at[3], id * 0.473)
        uv.push(j === 0 || j === 3 ? -1 : 1, j < 2 ? -1 : 1, i / n)
      }
      const k = (id * n + i) * 4
      indices.push(k, k + 1, k + 2, k, k + 2, k + 3)
    }
  const airy = new Mesh('Service • boil-off', scene)
  airy.setVerticesData('position', vertices)
  airy.setVerticesData('uv', uv, false, 3)
  airy.setVerticesData('uv2', uv2)
  airy.setIndices(indices)
  airy.parent = root
  airy.isPickable = false
  airy.material = material
  // The vertices travel downstream in the shader.
  const bounds = airy.getBoundingInfo()
  bounds.reConstruct(
    bounds.minimum.add(new Vector3(-34, -39, -71)),
    bounds.maximum.add(new Vector3(150, 95, 63)),
  )
  return {
    update: (t: number) => material.setFloat('phase', (t % 7.2) / 7.2),
    dispose: () => material.dispose(),
  }
}
