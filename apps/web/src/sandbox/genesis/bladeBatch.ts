import { Buffer } from '@babylonjs/core/Buffers/buffer.js'
import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine.js'
import type { Effect } from '@babylonjs/core/Materials/effect.js'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh.js'
import { Geometry } from '@babylonjs/core/Meshes/geometry.js'
import type { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { SubMesh } from '@babylonjs/core/Meshes/subMesh.js'
import type { WebGPUDataBuffer } from '@babylonjs/core/Meshes/WebGPU/webgpuDataBuffer.js'
import type { Scene } from '@babylonjs/core/scene.js'
import { bladeBytes, type Plot } from './pasture.ts'

// One tiny instance per blade can leave most lanes of a GPU wave empty.
// Draw a prefix of a shared list instead. Every eight vertex addresses select
// the next packed record. The low bits select one of its 3, 5 or 7 corners
// (6 for a pair of distant tufts). Preserve triangle order and winding.
const shape = [0,1,2, 1,3,2, 2,3,4, 3,5,4, 4,5,6]
const pair = [0,1,2, 3,4,5]
const templates = new WeakMap<Scene, Map<number, Geometry>>()

function topology(scene: Scene, each: number, count: number) {
  let cache = templates.get(scene)
  if (!cache) templates.set(scene, cache = new Map())
  const current = cache.get(each)
  if (current && !current.isDisposed() && current.getTotalIndices() >= each * count) return current
  const capacity = Math.max(256, 2 ** Math.ceil(Math.log2(count)))
  const corners = each === pair.length ? pair : shape
  const indices = capacity <= 8192 ? new Uint16Array(each * capacity) : new Uint32Array(each * capacity)
  for (let i = 0, n = 0; i < capacity; i++)
    for (let j = 0; j < each; j++) indices[n++] = 8 * i + corners[j]
  // Older plots keep their own geometry until the last mesh using it
  // retires. Growing a template never resets a live SubMesh's prefix.
  const geometry = new Geometry(Geometry.RandomId(), scene)
  geometry.setIndices(indices, capacity * 8)
  cache.set(each, geometry)
  return geometry
}

const batches = new WeakMap<AbstractMesh, BladeBatch>()
export const bladesOf = (mesh: AbstractMesh) => batches.get(mesh)

export class BladeBatch {
  readonly mesh: Mesh
  readonly buffer: Buffer
  readonly bytes: number
  readonly form: number
  readonly each: number
  private readonly part: SubMesh

  constructor(mesh: Mesh, plot: Plot | 'warmup', rows: number, mate = 0) {
    const scene = mesh.getScene()
    const warming = plot === 'warmup'
    const records = warming ? new ArrayBuffer(bladeBytes) : plot.blades
    const count = warming ? 1 : plot.count
    this.mesh = mesh
    this.bytes = records.byteLength
    this.form = rows || mate
    this.each = rows ? 3 * (2 * rows - 1) : mate ? 6 : 3
    // Shoreline launches exercise the live binding before reaching grass.
    // Repeat vertex zero in a private index buffer to guarantee zero
    // area without ever mutating the strip shared by real plots.
    const geometry = warming ? new Geometry(Geometry.RandomId(), scene) : topology(scene, this.each, count)
    if (warming) geometry.setIndices(new Uint16Array(this.each), 8)
    geometry.applyToMesh(mesh)
    mesh.subMeshes = []
    this.part = new SubMesh(0, 0, geometry.getTotalVertices(), 0, this.each * count, mesh, undefined, false)
    this.buffer = new Buffer(scene.getEngine(), new Uint8Array(records), false, bladeBytes, false, false, true)
    batches.set(mesh, this)
  }

  get count() { return this.part.indexCount / this.each }
  set count(n: number) { this.part.indexCount = n * this.each }

  bind(engine: WebGPUEngine, effect: Effect) {
    // WebGPUEngine's vertex allocations also carry STORAGE usage. Bind the
    // original upload on this draw, including a plot lent to a new survey.
    const records = this.buffer.getBuffer() as WebGPUDataBuffer
    engine._currentDrawContext.setBuffer('bladeRecords', records)
    effect.setFloat('bladeForm', this.form)
  }
}

export function bindBlades(material: ShaderMaterial) {
  const engine = material.getScene().getEngine() as WebGPUEngine
  material.onBindObservable.add(mesh => {
    if (mesh) bladesOf(mesh)?.bind(engine, material.getEffect())
  })
}
