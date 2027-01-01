// Serialized into Playwright before launch. RaySynapse's planetary surface
// pass puts the camera's world transform first in its Camera block. Projection
// jitter and film grain change independently of it. Observe only submitted draws.
export function observeYardCamera() {
  const yard = window.yardCamera = { pose: null, release: 0, submitted: 0, samples: [] }
  addEventListener('pointerup', event => {
    if (event.target?.id !== 'space') return
    yard.release = performance.now()
    yard.samples = []
  }, true)

  function watch(object, name, inspect) {
    const original = object[name]
    object[name] = function (...args) {
      const result = original.apply(this, args)
      inspect(this, result, ...args)
      return result
    }
  }
  const surfaces = 'RaySynapse • planetary surfaces'
  const inputs = new WeakMap(), poses = new WeakMap()
  const encoders = new WeakMap(), commands = new WeakMap()
  watch(GPUDevice.prototype, 'createBindGroup', (_, group, { label, entries }) => {
    if (label !== 'RaySynapse • planetary fields') return
    const input = entries.find(e => e.binding === 0)?.resource
    if (input?.buffer?.label === surfaces && !input.offset) inputs.set(group, input.buffer)
  })
  watch(GPUQueue.prototype, 'writeBuffer', (_, __, buffer, offset, data, at = 0, count) => {
    if (buffer.label !== surfaces) return
    const unit = data.BYTES_PER_ELEMENT ?? 1
    const length = count === undefined ? data.byteLength - at * unit : count * unit
    if (offset || length < 64) return poses.delete(buffer)
    poses.set(buffer, Array.from(new Float32Array(data.buffer ?? data, (data.byteOffset ?? 0) + at * unit, 16)))
  })
  watch(GPUCommandEncoder.prototype, 'beginRenderPass', (encoder, pass) => {
    // The native camera shares this pass with forward draws. Match both
    // the planetary pipeline and its currently bound camera at draw time.
    let active = false, buffer
    watch(pass, 'setPipeline', (_, __, pipeline) => {
      active = pipeline.label === surfaces
    })
    watch(pass, 'setBindGroup', (_, __, index, group) => {
      if (index === 0) buffer = inputs.get(group)
    })
    watch(pass, 'draw', (_, __, vertices, instances = 1) => {
      if (active && vertices === 3 && instances && buffer) encoders.set(encoder, buffer)
    })
  })
  watch(GPUCommandEncoder.prototype, 'finish', (encoder, command) => {
    if (encoders.has(encoder)) commands.set(command, encoders.get(encoder))
  })
  watch(GPUQueue.prototype, 'submit', (_, __, submitted) => {
    if (!Array.isArray(submitted)) return
    for (const command of submitted) {
      const buffer = commands.get(command)
      if (!buffer) continue
      // The queue observes the last write before submission, even if it
      // came after encoding. Require a fresh matrix on every flight frame.
      const pose = poses.get(buffer)
      poses.delete(buffer)
      if (!pose?.every(Number.isFinite)) {
        yard.error = 'Missing camera transform'
        continue
      }
      yard.pose = pose
      yard.submitted = performance.now()
      if (yard.release && yard.submitted >= yard.release + 150) yard.samples.push(pose)
    }
  })
}
