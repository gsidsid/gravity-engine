import type { Scene } from '@babylonjs/core/scene'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Vector2, Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Constants } from '@babylonjs/core/Engines/constants'
import { overlay } from '../renderer/overlay'
import { splash } from './spray.wgsl'

// One indexed draw. Seed attributes fix the ballistic paths in simulation
// time so paused frames, rewinds and changes in visual frame rate agree.
export function createSpray(scene: Scene, root: TransformNode) {
  const count = 2034,
    segments = 252,
    layers = 6
  const vertices = count * 4 + (segments + 1) * (layers + 1)
  const positions = new Float32Array(vertices * 3),
    uv = new Float32Array(vertices * 2)
  const indices = new Uint16Array(count * 6 + segments * layers * 6)
  let seed = 20431
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < count; i++) {
    const p = [rand(), rand(), 0.38 + 0.62 * rand()]
    for (let j = 0; j < 4; j++) positions.set(p, i * 12 + j * 3)
    uv.set([-1, -1, 1, -1, 1, 1, -1, 1], i * 8)
    const j = i * 4
    indices.set([j, j + 1, j + 2, j, j + 2, j + 3], i * 6)
  }
  for (let j = 0; j <= layers; j++) {
    for (let i = 0; i <= segments; i++) {
      const a = count * 4 + j * (segments + 1) + i,
        b = a + segments + 1
      positions.set([i / segments, j / layers, -1], a * 3)
      if (i < segments && j < layers)
        indices.set([a, b, a + 1, b, b + 1, a + 1], count * 6 + (j * segments + i) * 6)
    }
  }
  const mesh = new Mesh('Sea spray', scene)
  mesh.setVerticesData('position', positions)
  mesh.setVerticesData('uv', uv)
  mesh.setIndices(indices)
  mesh.alwaysSelectAsActiveMesh = true
  mesh.isPickable = false
  mesh.parent = root
  const material = overlay('Entrained droplets', scene, splash, {
    attributes: ['position', 'uv'],
    uniforms: ['worldView', 'projection', 'impact', 'contactPoint', 'wind'],
  }, Constants.ALPHA_COMBINE)
  mesh.material = material
  mesh.setEnabled(false)
  return {
    update(impact: Vector4, point: Vector2, wind: Vector3) {
      const active = impact.y > 0 && impact.x < 3
      mesh.setEnabled(active)
      if (active)
        material.setVector4('impact', impact).setVector2('contactPoint', point).setVector3('wind', wind)
    },
    dispose() {
      material.dispose()
      mesh.dispose()
    },
  }
}
