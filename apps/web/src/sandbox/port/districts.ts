import { Frustum } from '@babylonjs/core/Maths/math.frustum.js'
import { Matrix } from '@babylonjs/core/Maths/math.vector.js'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Geometry, IndexedState } from '../../gpu/draw.ts'
import { RADIUS } from '../simulation/body.ts'
import { fall } from '../land/curve.ts'
import { cityStride, type CityBlock, type CityBounds, type CityShape } from '../view/cityOutline.ts'
import { districtShader } from './districts.wgsl.ts'

const stride = 4 * cityStride
const label = 'Port • surveyed districts'

function recipe(device: GPUDevice): GPURenderPipelineDescriptor {
  const module = device.createShaderModule({ label, code: districtShader })
  return {
    label, layout: 'auto',
    vertex: {
      module, entryPoint: 'vertex',
      buffers: [
        { arrayStride: 12, attributes: [{ shaderLocation: 0, format: 'float32x3', offset: 0 }] },
        { arrayStride: 12, attributes: [{ shaderLocation: 1, format: 'float32x3', offset: 0 }] },
        { arrayStride: 16, attributes: [{ shaderLocation: 2, format: 'float32x4', offset: 0 }] },
        { arrayStride: stride, stepMode: 'instance', attributes: [
          { shaderLocation: 3, format: 'float32x4', offset: 0 },
          { shaderLocation: 4, format: 'float32x4', offset: 16 },
          { shaderLocation: 5, format: 'float32', offset: 32 },
        ] },
      ],
    },
    primitive: { frontFace: 'ccw', cullMode: 'back' },
    depthStencil: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'less-equal' },
    fragment: {
      module, entryPoint: 'fragment',
      targets: [{ format: 'rgba16float' }, { format: 'rgba8unorm' }, { format: 'rgba8unorm' }, { format: 'rgba8unorm' }],
    },
  }
}

export function prepareDistricts(geometry: Geometry) {
  geometry.prepare(recipe)
}

// The chart translates and turns about Y. Enclose the entire parcel,
// including the difference in planet curvature between near and far roofs.
function inView(bounds: CityBounds, world: Matrix, planes: ReturnType<typeof Frustum.GetPlanes>) {
  const { west, east, north, south, low, high } = bounds
  const x = (west + east) / 2, z = (north + south) / 2, m = world.m
  const u = east - x, v = south - z, r = Math.hypot(u, v)
  const a = x*m[0] + z*m[8] + m[12], c = x*m[2] + z*m[10] + m[14]
  const d = Math.hypot(a,c)
  const bottom = low - fall(d+r) - 1, top = high - fall(Math.max(0,d-r)) + 1
  for (const plane of planes) {
    const n = plane.normal
    const height = m[13] + (n.y > 0 ? top : bottom)
    const reach = Math.abs(n.x*m[0]+n.z*m[2])*u + Math.abs(n.x*m[8]+n.z*m[10])*v
    if (n.x*a + n.y*height + n.z*c + plane.d + reach < 0) return false
  }
  return true
}

type Parcel = {
  firstInstance: number; instanceCount: number; indexCount: number
  bounds: CityBounds; live: boolean
}
type Page = {
  buffer: GPUBuffer; capacity: number; rows: Parcel[]; states: IndexedState[]
}

// Keep allocations in address order. Newly streamed cells fill vacancies
// without copying a single live instance, and neighbours can draw together.
function allocate(device: GPUDevice, pages: Set<Page>, row: Parcel) {
  const count = row.instanceCount
  for (const page of pages) {
    let first = 0, at = 0
    for (const other of page.rows) {
      if (first + count <= other.firstInstance) break
      first = other.firstInstance + other.instanceCount
      at++
    }
    if (first + count > page.capacity) continue
    row.firstInstance = first
    page.rows.splice(at, 0, row)
    return page
  }
  const capacity = Math.max(4096, count)
  const buffer = device.createBuffer({
    label: 'District placements', size: capacity * stride, usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
  })
  const page: Page = { buffer, capacity, rows: [row], states: [] }
  pages.add(page)
  return page
}

function upload(device: GPUDevice, shape: CityShape) {
  function store(data: Float32Array | Uint32Array, usage: number) {
    const buffer = device.createBuffer({ label, size: data.byteLength, usage, mappedAtCreation: true })
    new Uint8Array(buffer.getMappedRange()).set(new Uint8Array(data.buffer, data.byteOffset, data.byteLength))
    buffer.unmap()
    return { buffer }
  }
  const vertices = [shape.position, shape.normal, shape.color].map(data => store(data, GPUBufferUsage.VERTEX))
  const index = { ...store(shape.index, GPUBufferUsage.INDEX), format: 'uint32' as const }
  return { vertices, index, pages: new Set<Page>() }
}

/** One chart owns two shapes, regardless of how many cells are resident.
 * The survey is primary-only. The actual port owns radiance and shadows. */
export function districtBatches(geometry: Geometry, root: TransformNode) {
  const device = geometry.device, program = geometry.prepare(recipe)
  const models = new Map<CityShape, ReturnType<typeof upload>>()
  const clip = Matrix.Identity(), planes = Frustum.GetPlanes(clip, true)
  const data = new Float32Array(36)
  const cameras: { buffer: GPUBuffer; group: GPUBindGroup }[] = []
  let live = 0
  const state = { elapsed: 0, lower: 0, seen: false }
  const dispose = geometry.add({
    get visible() {
      return live > 0 && !!program.pipeline && state.lower < 1 && root.isEnabled() && !root.isDisposed()
    },
    draw(stream, view) {
      const pipeline = program.pipeline!, world = root.computeWorldMatrix()
      Matrix.FromArrayToRef(view.viewProjection, 0, clip)
      Frustum.GetPlanesToRef(clip, planes, true)
      let camera = cameras[view.slot]
      if (!camera) {
        const buffer = device.createBuffer({
          label: 'District camera', size: data.byteLength, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
        })
        const group = device.createBindGroup({
          label, layout: pipeline.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer } }],
        })
        camera = cameras[view.slot] = { buffer, group }
      }
      let written = false
      for (const model of models.values()) for (const page of model.pages) {
        for (const row of page.rows) {
          if (!row.live || !inView(row.bounds, world, planes)) continue
          if (!written) {
            data.set(view.viewProjection)
            data.set(world.m, 16)
            data[32] = state.elapsed
            data[33] = state.lower
            data[34] = .5 / RADIUS
            device.queue.writeBuffer(camera.buffer, 0, data)
            written = state.seen = true
          }
          const batch = page.states[view.slot] ??= {
            pipeline, groups: [camera.group], index: model.index,
            vertices: [...model.vertices, { buffer: page.buffer }], mergeInstances: true,
          }
          stream.indexed(batch, row)
        }
      }
    },
    dispose() {
      geometry.retire(() => {
        for (const camera of cameras) camera?.buffer.destroy()
        for (const model of models.values()) {
          for (const vertex of model.vertices) vertex.buffer.destroy()
          model.index.buffer.destroy()
          for (const page of model.pages) page.buffer.destroy()
        }
        models.clear()
      })
    },
  })

  function publish({ shape, instances, bounds }: CityBlock) {
    let model = models.get(shape)
    if (!model) models.set(shape, model = upload(device, shape))
    const row: Parcel = {
      firstInstance: 0, instanceCount: instances.length / cityStride, indexCount: shape.index.length,
      bounds, live: true,
    }
    const { pages } = model
    const page = allocate(device, pages, row)
    for (let i = 8; i < instances.length; i += cityStride) instances[i] = state.elapsed
    device.queue.writeBuffer(page.buffer, stride * row.firstInstance,
      instances.buffer as ArrayBuffer, instances.byteOffset, instances.byteLength)
    live++
    return () => {
      row.live = false
      live--
      geometry.retire(() => {
        page.rows.splice(page.rows.indexOf(row), 1)
        if (!page.rows.length) {
          pages.delete(page)
          page.buffer.destroy()
        }
      })
    }
  }
  return { state, publish, dispose }
}
