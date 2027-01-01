// Serialized by Playwright. Count requested allocation sizes on the same device
// as the flight. The driver can use different pitches, depth storage and caches.
// Track explicit releases and device loss without retaining the GPU resources.
export function meter(allocations = true) {
  if (!navigator.gpu) throw Error('WebGPU unavailable')
  const held = new WeakMap(), active = new WeakMap(), screens = new WeakMap()
  const now = { textures: 0, buffers: 0, targets: 0 }
  const memory = window.memory = { now, peak: 0, peak_parts: {}, unknown: [] }

  function block(format) {
    const color = /^(r|rg|rgba|bgra)(8|16|32)/.exec(format)
    if (color) return [1, 1, color[1].length * Number(color[2]) / 8]
    if (/^(rgb10a2|rg11b10|rgb9e5)/.test(format)) return [1, 1, 4]
    if (format === 'stencil8') return [1, 1, 1]
    if (format === 'depth16unorm') return [1, 1, 2]
    if (format === 'depth32float-stencil8') return [1, 1, 8]
    if (/^(depth24plus|depth32float)/.test(format)) return [1, 1, 4]
    if (/^(bc[14]-|etc2-rgb8|eac-r11)/.test(format)) return [4, 4, 8]
    if (/^(bc|etc2-|eac-)/.test(format)) return [4, 4, 16]
    const astc = /^astc-(\d+)x(\d+)-/.exec(format)
    if (astc) return [Number(astc[1]), Number(astc[2]), 16]
    if (!memory.unknown.includes(format)) memory.unknown.push(format)
    return [1, 1, 0]
  }
  function size(t) {
    let w = t.width, h = t.height, d = t.depthOrArrayLayers, total = 0
    const [x, y, bytes] = block(t.format)
    for (let i = 0; i < t.mipLevelCount; i++) {
      total += Math.ceil(w / x) * Math.ceil(h / y) * d * bytes * t.sampleCount
      w = Math.max(1, w >> 1)
      h = Math.max(1, h >> 1)
      if (t.dimension === '3d') d = Math.max(1, d >> 1)
    }
    return total
  }
  function drop(record) {
    if (record?.owner.delete(record)) now[record.kind] -= record.bytes
  }
  function free(owner) {
    if (owner) for (const record of owner) drop(record)
  }
  function add(device, resource, kind, bytes) {
    let owner = active.get(device)
    if (!owner) {
      active.set(device, owner = new Set())
      void device.lost.then(() => free(owner))
    }
    const record = { owner, kind, bytes }
    owner.add(record)
    held.set(resource, record)
    now[kind] += bytes
    const sum = now.textures + now.buffers + now.targets
    if (sum > memory.peak) {
      memory.peak = sum
      memory.peak_parts = { ...now }
    }
  }
  function observe(proto, key, after) {
    const fn = proto[key]
    proto[key] = function (...args) {
      const result = fn.apply(this, args)
      after(this, result, ...args)
      return result
    }
  }
  if (allocations) {
    observe(GPUDevice.prototype, 'createBuffer', (d, b) => add(d, b, 'buffers', b.size))
    observe(GPUDevice.prototype, 'createTexture', (d, t) =>
      add(d, t, t.usage & GPUTextureUsage.RENDER_ATTACHMENT ? 'targets' : 'textures', size(t)))
    observe(GPUDevice.prototype, 'destroy', d => free(active.get(d)))
    for (const type of [GPUTexture, GPUBuffer]) observe(type.prototype, 'destroy', r => drop(held.get(r)))
  }

  // The browser owns these images. The engine creates its own multisampled
  // and depth attachments, already charged to createTexture above.
  observe(GPUCanvasContext.prototype, 'configure', (context, _, { device, format }) => {
    const info = device.adapterInfo
    const name = [info.vendor, info.architecture, info.device, info.description].filter(Boolean).join(' ')
    screens.set(context.canvas, {
      format, pixelBytes: block(format)[2], samples: 1, device: name,
      fallback: info.isFallbackAdapter, logicalCPUs: navigator.hardwareConcurrency,
    })
  })
  window.budgetScreen = (canvas) => {
    const screen = screens.get(canvas)
    if (!screen) throw Error('No active WebGPU canvas measured')
    return { ...screen, width: canvas.width, height: canvas.height }
  }
}
