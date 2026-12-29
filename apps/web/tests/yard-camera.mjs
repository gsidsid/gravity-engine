// Serialized into Playwright before launch. The first mat4 of the temporal
// Camera block is the camera's world transform. Projection jitter and film
// grain change independently of it. Observe only dispatched, submitted work.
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
  const inputs = new WeakMap(), poses = new WeakMap()
  const encoders = new WeakMap(), commands = new WeakMap()
  watch(GPUDevice.prototype, 'createBindGroup', (_, group, { label, entries }) => {
    if (label !== 'Light • temporal inputs') return
    const input = entries.find(e => e.binding === 0)?.resource
    if (input?.buffer?.label === 'Light • reprojection' && !input.offset) inputs.set(group, input.buffer)
  })
  watch(GPUQueue.prototype, 'writeBuffer', (_, __, buffer, offset, data, at = 0, count) => {
    if (buffer.label !== 'Light • reprojection') return
    const unit = data.BYTES_PER_ELEMENT ?? 1
    const length = count === undefined ? data.byteLength - at * unit : count * unit
    if (offset || length < 64) return poses.delete(buffer)
    poses.set(buffer, Array.from(new Float32Array(data.buffer ?? data, (data.byteOffset ?? 0) + at * unit, 16)))
  })
  watch(GPUCommandEncoder.prototype, 'beginComputePass', (encoder, pass, descriptor) => {
    if (descriptor?.label !== 'Light • temporal resolve') return
    let buffer
    watch(pass, 'setBindGroup', (_, __, index, group) => {
      if (index === 0) buffer = inputs.get(group)
    })
    watch(pass, 'dispatchWorkgroups', (_, __, x, y = 1, z = 1) => {
      if (x && y && z && buffer) encoders.set(encoder, buffer)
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
