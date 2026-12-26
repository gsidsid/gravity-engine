import '@babylonjs/core/Meshes/thinInstanceMesh'
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { cross, dot, sub } from '../vessel/geometry'
import { bakeShell, shellMesh } from '../vessel/upload'
import { finish } from '../view/slices'
import type { Works } from './kit'
import { plainFacades } from './finish'
import { transfer } from './relief'

// Apart from kit.ts, so that a thread which only plans a port does not load
// the renderer.

/** Bake ahead on another thread, while others are built. */
export function bakeWorks(works: Works) {
  works.fit()
  bakeShell(works.g)
}

export function uploadWorks(...input: Parameters<typeof worksMesh>) {
  return finish(worksMesh(...input))
}

/** The same, with pauses. */
export function* worksMesh(
  works: Works,
  m: StandardMaterial,
  root: TransformNode,
  name: string,
  pavement = false,
) {
  const scene = root.getScene()
  const { divisor, center } = works.fit()
  const p = works.g.pos
  // Complete finish tags and placement buffers in the same slice as mesh
  // creation. The renderer may see the mesh at the very next pause.
  yield
  const mesh = yield* shellMesh(
    works.g,
    name + (pavement ? ' • pavement' : ' • launch facilities'),
    root,
    scene,
    m,
  )
  const local = mesh.getVerticesData('position')!
  for (let i = 0; i < p.length; i++) local[i] = p[i] * divisor + center[i % 3]
  mesh.setVerticesData('position', local)
  if (works.relief) transfer(mesh, works.relief)
  const tags = mesh.getVerticesData('uv')!
  if (works.uniforms.length || works.smallEquipment) {
    if (works.smallEquipment)
      for (let i = 0; i < tags.length; i += 2)
        if (tags[i] < 0) {
          tags[i] = 0.09
          tags[i + 1] = -1.8
        }
    works.smallEquipment = false
    for (const [start, end, group, u] of works.uniforms)
      for (let i = start; i < end; i++) {
        tags[i * 2] = u
        tags[i * 2 + 1] = group
      }
    works.uniforms.length = 0
    mesh.setVerticesData('uv', tags)
  }
  const paint = mesh.getVerticesData('color')!
  const secondary = mesh.getVerticesData('uv2')!
  let panel: Float32Array | undefined
  let optical = 0
  let plain = !pavement && !works.relief
  for (let i = 0; i < paint.length; i += 4) {
    const q = (i / 4) * 3
    const x = local[q],
      y = local[q + 1],
      z = local[q + 2]
    const light =
      (0.56 + 0.44 * paint[i + 3]) * (pavement ? 1 : 0.78 + 0.22 * Math.min(1, Math.max(0, y / 4.77)))
    for (let j = 0; j < 3; j++) paint[i + j] *= light
    paint[i + 3] = 1
    // Ordinary sheet UVs are nonnegative, bare metal uses -1. Lower
    // values tag moving equipment, crew, vehicles or custom pavement.
    if (plain && tags[i / 2 + 1] < -1) plain = false
    const stock = secondary[i / 2 + 1]
    if (stock === 75) {
      optical++
      paint[i + 3] = 0.32
    }
    if (stock >= 64) {
      panel ??= new Float32Array(paint.length)
      panel[i + 2] = stock
      panel[i + 3] = secondary[i / 2]
    }
    const horizontal = Math.abs(works.g.norm[q + 1]) > 0.61
    secondary[i / 2] = (horizontal ? x : x * 0.849 + z * 0.749) / 17.3
    secondary[i / 2 + 1] = (horizontal ? z : y) / 18.41
  }
  // Special stock and hardware need the full finish even without windows.
  if (plain && !panel) plainFacades.add(mesh)
  if (works.faces.length && !pavement) {
    panel ??= new Float32Array(paint.length)
    for (const { at, id, p, normal } of works.faces) {
      const side = dot(cross(sub(p[1], p[0]), sub(p[0], p[3])), normal) < 0 ? -1 : 1
      const w = Math.hypot(...sub(p[1], p[0])),
        h = Math.hypot(...sub(p[0], p[3]))
      for (let j = 0; j < 4; j++) {
        const i = 4 * (at + j)
        panel[i] = w
        panel[i + 1] = h
        panel[i + 2] = id
        panel[i + 3] = side * (1 + (at % 613))
      }
    }
  }
  if (optical) {
    if (optical * 4 !== paint.length) throw Error('Glazing must have its own draw order')
    mesh.hasVertexAlpha = true
  }
  if (panel) mesh.setVerticesData('portFace', panel, false, 4)
  mesh.setVerticesData('uv2', secondary)
  mesh.setVerticesData('color', paint)
  mesh.isPickable = false
  // Mesh buffers now own the coordinates, indices and finish data. Keep
  // the lamp list for the optical pass without pinning authoring arrays.
  works.clear()
  return mesh
}
