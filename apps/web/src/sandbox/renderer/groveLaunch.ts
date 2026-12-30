import { Buffer, VertexBuffer } from '@babylonjs/core/Buffers/buffer.js'
import type { DataBuffer } from '@babylonjs/core/Buffers/dataBuffer.js'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js'
import type { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { grown, wooded } from '../genesis/natives.ts'
import { stride } from '../genesis/quads.ts'
import type { LandData } from '../land/field.ts'
import type { Patch } from '../land/scatter.ts'
import { prepareSeedHeads, type LaunchPlant } from './landing.ts'

/** The live and launch meshes must have the same interleaving and formats.
 * A live WebGPU allocation has no CPU copy. Give both streams explicit
 * vertex counts so Babylon never reads uninitialized branches for bounds. */
export function groveStream(mesh: Mesh, data: Float32Array | DataBuffer, capacity: number) {
  const engine = mesh.getScene().getEngine()
  const buffer = new Buffer(engine, data, true, stride / 4)
  const part = (kind: string, offset: number, count: number, type: number, normal: boolean) =>
    mesh.setVerticesBuffer(new VertexBuffer(engine, buffer, kind, true, false, stride, false, offset, count, type, normal, true), false, capacity)
  part('position', 0, 3, VertexBuffer.FLOAT, false)
  part('profile', 12, 4, VertexBuffer.UNSIGNED_BYTE, true)
  part('treeNormal', 16, 3, VertexBuffer.BYTE, true)
  part('own', 20, 4, VertexBuffer.UNSIGNED_SHORT, true)
  return buffer
}

function grownTriangle(mesh: Mesh) {
  const data = new Float32Array(256 * stride / 4)
  new Int8Array(data.buffer)[17] = 127
  const buffer = groveStream(mesh, data, 3)
  mesh.setIndices(new Uint32Array(3), 3, true)
  mesh.onDisposeObservable.addOnce(() => buffer.dispose())
}

// The near species meshes use instancing. Their normals and profiles sit
// in separate float streams and their index buffer is 16-bit.
function timberTriangle(mesh: Mesh) {
  mesh.setVerticesData('position', new Float32Array(9))
  mesh.setVerticesData('profile', new Float32Array(12), false, 4)
  mesh.setVerticesData('treeNormal', new Float32Array([0,1,0, 0,1,0, 0,1,0]), false, 3)
  mesh.setIndices(new Uint16Array(3))
  const data = new Float32Array(256 * 8)
  data.set([0, 0, 0, 1, 0, .5, .5, 0])
  const stream = new Buffer(mesh.getScene().getEngine(), data, false, 8, false, true)
  mesh.setVerticesBuffer(stream.createVertexBuffer('origin', 0, 4, 8, true))
  mesh.setVerticesBuffer(stream.createVertexBuffer('detail', 4, 4, 8, true))
  mesh.forcedInstanceCount = 1
  mesh.onDisposeObservable.addOnce(() => stream.dispose())
}

export type GroveMeshes = {
  timber?: Mesh
  trees?: Mesh
  herbs?: Mesh
  heads?: { source: Mesh; triangle: LaunchPlant['triangle'] }
}

/** Turning near a stand or pulling the camera down can issue its first
 * draw long after link. Warm woody forms with real roots within twice
 * the 55 m grove selection range, and the outer beds over living ground. */
export function prepareGroves(root: TransformNode, data: LandData, patches: readonly Patch[], meshes: GroveMeshes) {
  if (!data.globe || data.port || data.town ||
      root.getScene().getEngine().getRenderingCanvas()?.dataset.launch !== 'preparing') return

  const reach = 110
  const { x, y, z } = root.position
  let timber = false, trees = false, herbs = false
  for (const p of patches) {
    // Scatter groups roots into 384 m squares relative to the survey.
    if (Math.abs(p.x + x) > 192 + reach || Math.abs(p.z + z) > 192 + reach ||
        p.yMax + y < -reach || p.yMin + y > reach) continue
    const a = p.trees
    for (let i = 0; i < a.length; i += 8) {
      const kind = a[i + 7]
      if (kind === 7 || (a[i] + x) ** 2 + (a[i + 1] + y) ** 2 + (a[i + 2] + z) ** 2 > reach ** 2) continue
      // Match the three cases in stands.groves. Reeds draw from stock.
      if (wooded(kind, a[i + 3])) trees = true
      else if (kind >= grown) herbs = true
      else timber = true
      if (trees && herbs && timber) break
    }
    if (trees && herbs && timber) break
  }
  const order: (LaunchPlant & { source: Mesh })[] = []
  function add(source: Mesh | undefined, triangle: LaunchPlant['triangle']) {
    if (source?.material) order.push({ source, material: source.material as ShaderMaterial, triangle })
  }
  if (timber) add(meshes.timber, timberTriangle)
  if (trees) add(meshes.trees, grownTriangle)
  if (herbs) add(meshes.herbs, grownTriangle)
  // Near the ground the close herbs already draw with the stock layout.
  // Above them the first outer bed can arrive only after takeoff, even in
  // treeless grass. Use the launch survey, not the world's art theme.
  const { heads } = meshes
  const { axis, south = axis, vertices, biomes, sea } = data
  if (heads && biomes) {
    const k = (south.length >> 1) * axis.length + (axis.length >> 1)
    const floor = vertices[4 * k], above = -y - floor, b = 8 * k
    if (above > reach / 2 && above <= reach && (sea === undefined || floor >= sea) &&
        biomes[b] + biomes[b + 1] + biomes[b + 2] + biomes[b + 3] + biomes[b + 4] > 0)
      add(heads.source, heads.triangle)
  }
  // The last stage is skipped if its own mesh already drew naturally.
  const last = order.pop()
  if (last) prepareSeedHeads(root, last.source, last.triangle, order)
}
