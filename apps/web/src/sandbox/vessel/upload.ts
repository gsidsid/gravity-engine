import { finish } from '../view/slices'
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

/** Whether the mesh of this shell can be made without waiting for its bake. */
export function shellBaked(shell: Shell) {
  const ticket = baking.get(shell)
  return !ticket || !!ticket.done || !!ticket.failed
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
  const { pos, norm, tint, finish, uv, plate } = shell.content()
  if (pos.length > large) bakeShell(shell, hardware)
  const ticket = baking.get(shell)
  const baked = ticket && (yield* collect(ticket, tint))
  baking.delete(shell)
  const light = baked
    ? baked.light
    : yield* bakeSlices(pos, shell.idx, norm, tint, 30, hardware ? 'srgb' : undefined)
  const mesh = new Mesh(name, scene)
  mesh.parent = parent
  mesh.setVerticesData('position', new Float32Array(pos))
  mesh.setVerticesData('normal', new Float32Array(norm))
  mesh.setVerticesData('color', new Float32Array(tint))
  mesh.setVerticesData('uv', new Float32Array(uv))
  mesh.setVerticesData('uv2', new Float32Array(finish))
  if (hardware) mesh.setVerticesData('plate', new Float32Array(plate), false, 3)
  if (light) {
    mesh.setVerticesData('bent', light.bent, false, 3)
    mesh.setVerticesData('transfer', light.transfer, false, 3)
  }
  mesh.setIndices(shell.idx)
  mesh.material = mat
  return mesh
}
