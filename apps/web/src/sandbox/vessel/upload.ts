import { type Built, finish } from '../view/slices'
import { bakeSlices } from './occlusion'
import { collect, order, type Ticket } from './bakery'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Material } from '@babylonjs/core/Materials/material'
import type { Shell } from './geometry'

// Apart from geometry.ts, so that a thread which only plans shapes does not
// load the renderer.

/** Coordinates from which a bake is worth a frame of waiting. */
const large = 9000
const baking = new WeakMap<Shell, Ticket>()

/** Start baking on another thread, once every vertex is in place. */
export function bakeShell(shell: Shell, hardware = false) {
  if (baking.has(shell)) return
  const { pos, norm, tint } = shell.content()
  const ticket = order(pos, shell.idx, norm, tint, 30, hardware ? 'srgb' : undefined)
  if (ticket) baking.set(shell, ticket)
}

export function uploadShell(...input: Parameters<typeof shellMesh>) {
  return finish(shellMesh(...input))
}

/** The same, with pauses. */
export function* shellMesh(
  shell: Shell,
  name: string,
  parent: TransformNode,
  scene: Scene,
  mat: Material,
  hardware = false,
) {
  return installShell(yield* shellBuffers(shell, hardware), name, parent, scene, mat)
}

/** Lighting uses the original doubles. Finish the single-precision draw
 * buffers on the CPU before creating any WebGL buffers or mesh bounds. */
export function* shellBuffers(shell: Shell, hardware = false) {
  const { pos, norm, tint, finish, uv, plate } = shell.content()
  if (pos.length > large) bakeShell(shell, hardware)
  const ticket = baking.get(shell)
  const baked = ticket && (yield* collect(ticket, tint))
  baking.delete(shell)
  const light = baked
    ? baked.light
    : yield* bakeSlices(pos, shell.idx, norm, tint, 30, hardware ? 'srgb' : undefined)
  return {
    position: new Float32Array(pos),
    normal: new Float32Array(norm),
    color: new Float32Array(tint),
    uv: new Float32Array(uv),
    uv2: new Float32Array(finish),
    plate: hardware ? new Float32Array(plate) : undefined,
    indices: shell.idx,
    light,
  }
}

export function installShell(
  data: Built<typeof shellBuffers>,
  name: string,
  parent: TransformNode,
  scene: Scene,
  mat: Material,
) {
  const { position, normal, color, uv, uv2, plate, light, indices } = data
  const mesh = new Mesh(name, scene)
  mesh.parent = parent
  mesh.setVerticesData('position', position)
  mesh.setVerticesData('normal', normal)
  mesh.setVerticesData('color', color)
  mesh.setVerticesData('uv', uv)
  mesh.setVerticesData('uv2', uv2)
  if (plate) mesh.setVerticesData('plate', plate, false, 3)
  if (light) {
    mesh.setVerticesData('bent', light.bent, false, 3)
    mesh.setVerticesData('transfer', light.transfer, false, 3)
  }
  mesh.setIndices(indices)
  mesh.material = mat
  return mesh
}
