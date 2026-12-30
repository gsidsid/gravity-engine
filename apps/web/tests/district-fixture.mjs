import { Geometry } from '../src/gpu/draw.ts'
import { prepareDistricts } from '../src/sandbox/port/districts.ts'

// Exercise the actual publication and draw path without a browser. Read
// placement ranges and uniform uploads at the native command boundary.
export async function surveyDevice(t, scene) {
  if (!globalThis.GPUBufferUsage) {
    globalThis.GPUBufferUsage = { VERTEX: 32, INDEX: 16, UNIFORM: 64, COPY_DST: 8 }
    t.after(() => { delete globalThis.GPUBufferUsage })
  }
  const buffers = []
  const device = {
    createShaderModule() {},
    async createRenderPipelineAsync() { return { getBindGroupLayout() {} } },
    createBindGroup({ entries }) { return entries[0].resource.buffer },
    createBuffer({ size, label }) {
      const data = new ArrayBuffer(size)
      const buffer = {
        id: buffers.length, label, data,
        getMappedRange: () => data, unmap() {},
        destroy() { this.destroyed = true },
      }
      buffers.push(buffer)
      return buffer
    },
    queue: {
      writeBuffer(buffer, offset, data, start, size) {
        const bytes = ArrayBuffer.isView(data) ? new Uint8Array(data.buffer) : new Uint8Array(data, start, size)
        new Uint8Array(buffer.data, offset, bytes.length).set(bytes)
      },
    },
  }
  const geometry = scene.geometry = new Geometry(device)
  prepareDistricts(geometry)
  await Promise.resolve()
  t.after(() => geometry.dispose())
  let serial = 0
  // Inspect all resident parcels, separately from the narrower flight lens
  // used by the streaming selection above the GPU.
  const whole = new Float32Array([.000005,0,0,0, 0,.000005,0,0, 0,0,.000005,0, 0,0,.5,1])
  function draw(clip = whole) {
    const rows = [], draws = []
    let page, camera
    scene.incrementRenderId()
    geometry.draw({
      setPipeline() {}, setIndexBuffer() {},
      setBindGroup(slot, buffer) { camera = new Float32Array(buffer.data) },
      setVertexBuffer(slot, buffer) { if (slot === 3) page = buffer },
      drawIndexed(count, instances, first, base, start) {
        draws.push({ count, instances, first, base, start })
        for (let i = start; i < start + instances; i++) {
          const record = new Float32Array(page.data, 36*i, 9)
          const t = Math.min(1, Math.max(0, (camera[32] - record[8]) / .42))
          rows.push({
            count, page, id: [page.id, i], record,
            world: Array.from(camera.slice(16, 32)),
            lower: camera[33], upper: t*t*(3-2*t),
          })
        }
      },
    }, clip, 1920, 1080, serial++)
    geometry.submitted(serial)
    return { rows, draws }
  }
  return { draw, buffers, geometry, whole }
}
