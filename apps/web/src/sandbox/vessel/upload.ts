import { finish, type Built } from '../view/slices'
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
  return installShell(yield* shellBuffers(shell, hardware), name, parent, scene, mat)
}

/** Bake in the shell's original coordinates. Callers can finish the metric
 * positions and other drawing attributes before any mesh is visible. */
export function* shellBuffers(shell: Shell, hardware = false, position?: Float32Array) {
  const { pos, norm, tint, finish, uv, plate } = shell.content()
  if (pos.length > large) bakeShell(shell, hardware)
  const ticket = baking.get(shell)
  const baked = ticket && (yield* collect(ticket, tint))
  baking.delete(shell)
  const light = baked
    ? baked.light
    : yield* bakeSlices(pos, shell.idx, norm, tint, 30, hardware ? 'srgb' : undefined)
  return {
    position: position ?? new Float32Array(pos),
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
  const mesh = new Mesh(name, scene)
  mesh.parent = parent
  for (const kind of ['position', 'normal', 'color', 'uv', 'uv2'] as const)
    mesh.setVerticesData(kind, data[kind])
  if (data.plate) mesh.setVerticesData('plate', data.plate, false, 3)
  if (data.light) {
    mesh.setVerticesData('bent', data.light.bent, false, 3)
    mesh.setVerticesData('transfer', data.light.transfer, false, 3)
  }
  mesh.setIndices(data.indices)
  mesh.material = mat
  return mesh
}
