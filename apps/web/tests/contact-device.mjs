import { contactPipelines } from '../src/sandbox/land/contactGPU.ts'

// Supply a command recorder for the NullEngine topology tests. There is no
// scalar renderer here. gpu-contact.test.mjs inspects the actual GPU output.
export async function contactDevice(t, engine) {
  if (!globalThis.GPUBufferUsage) {
    globalThis.GPUBufferUsage = { COPY_SRC: 4, COPY_DST: 8, VERTEX: 32, STORAGE: 128 }
    t.after(() => { delete globalThis.GPUBufferUsage })
  }
  const calls = [], writes = []
  const device = engine._device = {
    createShaderModule() {},
    async createComputePipelineAsync({ compute }) {
      return { name: compute.entryPoint, getBindGroupLayout() {} }
    },
    createBuffer({ size }) { return { size } },
    createBindGroup({ entries }) { return entries },
    queue: {
      writeBuffer(buffer, offset, source, start, size) {
        buffer.bytes ??= new Uint8Array(buffer.size)
        buffer.bytes.set(new Uint8Array(source, start, size),offset)
        writes.push({ buffer,offset,size })
      },
    },
  }
  engine._submissionCount = 0
  engine._endCurrentRenderPass = () => {}
  engine._renderEncoder = {
    beginComputePass() {
      let program, group
      return {
        setPipeline(pipeline) { program = pipeline.name },
        setBindGroup(_slot, entries) { group = entries },
        dispatchWorkgroups(groups) {
          const buffers = Object.fromEntries(group.map(({ binding, resource }) => [binding, resource.buffer]))
          calls.push({ program, groups, buffers })
        },
        end() {},
      }
    },
  }
  const kernels = contactPipelines(engine)
  await new Promise(resolve => setImmediate(resolve))
  if (!kernels.ready()) throw Error('Test contact pipelines did not start')
  return { calls, writes, device, submit() { engine._submissionCount++ } }
}
