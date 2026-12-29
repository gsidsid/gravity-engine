import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { cameraStream } from '../src/sandbox/visibility/stream.ts'

export async function checkStreams() {
  const { scene, engine, device } = window.fixture
  const writes = [], views = []
  const write = GPUQueue.prototype.writeBuffer
  const allocate = GPUDevice.prototype.createBuffer
  GPUDevice.prototype.createBuffer = function (input) {
    const buffer = allocate.call(this, input)
    if (buffer.label.includes('View • Vertex test')) views.push(buffer)
    return buffer
  }
  GPUQueue.prototype.writeBuffer = function (b, offset, data, at = 0, length) {
    if (b.label.includes('Vertex test')) {
      const unit = data.BYTES_PER_ELEMENT ?? 1
      writes.push(length === undefined ? data.byteLength - at * unit : length * unit)
    }
    return write.apply(this, arguments)
  }

  const empty = engine.createVertexBuffer(28, true, 'Vertex test empty')
  const ready = engine.createVertexBuffer(Float32Array.of(1.5, -2, 3.25), true, 'Vertex test typed')
  const mesh = new Mesh('Vertex test', scene)
  const stream = cameraStream(mesh, engine, ['world0', 'world1', 'world2', 'world3'])
  const data = stream.reserve(2048)
  // The three changed views must remain distinct until the next submission.
  data.fill(1.25)
  stream.bind(2, true)
  stream.restore()
  stream.bind(2, false)
  stream.restore()
  data.fill(2.5)
  stream.bind(1, true)
  stream.restore()
  data.fill(-6)
  stream.bind(17, true)
  stream.restore()
  GPUQueue.prototype.writeBuffer = write
  GPUDevice.prototype.createBuffer = allocate

  // The native usage matches Babylon's vertex/storage buffers. Read the
  // contents via storage bindings, preserving the real creation flags.
  const pipeline = device.createComputePipeline({
    layout: 'auto', compute: { module: device.createShaderModule({ code: `
      @group(0) @binding(0) var<storage, read> src: array<f32>;
      @group(0) @binding(1) var<storage, read_write> dst: array<f32>;
      @compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id: vec3u) {
        if (id.x < arrayLength(&src)) { dst[id.x] = src[id.x]; }
      }
    ` }) },
  })
  async function contents(buffer) {
    const size = buffer.size
    const storage = device.createBuffer({ size, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC })
    const read = device.createBuffer({ size, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST })
    const group = device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: [{ binding: 0, resource: { buffer } }, { binding: 1, resource: { buffer: storage } }],
    })
    const encoder = device.createCommandEncoder()
    const pass = encoder.beginComputePass()
    pass.setPipeline(pipeline)
    pass.setBindGroup(0, group)
    pass.dispatchWorkgroups(Math.ceil(size / 256))
    pass.end()
    encoder.copyBufferToBuffer(storage, 0, read, 0, size)
    device.queue.submit([encoder.finish()])
    await read.mapAsync(GPUMapMode.READ)
    const result = [...new Float32Array(read.getMappedRange())]
    read.destroy()
    storage.destroy()
    return result
  }
  const samples = await Promise.all([empty.underlyingResource, ready.underlyingResource, ...views].map(contents))
  stream.dispose()
  mesh.dispose()
  engine._releaseBuffer(empty)
  engine._releaseBuffer(ready)
  return { samples, writes }
}
