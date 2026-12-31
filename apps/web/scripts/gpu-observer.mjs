// Only opt in to Chromium's software WebGPU adapter for trusted local fixtures.
// Never retry a failed hardware run with different browser settings.
export const softwareWebGPU = process.env.GRAVITY_SOFTWARE === '1'

export function webGPUArgs() {
  if (!softwareWebGPU) return ['--enable-gpu']
  // Chromium needs compatible backing for the WebGPU canvas and compositor.
  // Buffer-only probes can succeed even when the first canvas submit fails.
  return ['--enable-unsafe-webgpu', '--use-vulkan=swiftshader', '--use-angle=swiftshader',
    '--enable-features=Vulkan', '--enable-unsafe-swiftshader']
}

/**
 * Install with page.addInitScript. Keep device ownership in the renderer.
 * A test can destroy the real device and hold its replacement at requestDevice.
 */
export function observeGPU() {
  const context = HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
    if (kind.includes('webgl')) throw Error('Unexpected graphics context ' + kind)
    return context.call(this, kind, ...args)
  }
  if (!globalThis.GPUAdapter) return

  const devices = new WeakMap()
  const controlled = new WeakSet()
  const configure = GPUCanvasContext.prototype.configure
  GPUCanvasContext.prototype.configure = function (options) {
    configure.call(this, options)
    devices.set(this.canvas, options.device)
  }
  function current() {
    const device = devices.get(document.querySelector('canvas'))
    if (!device) throw Error('Canvas has no WebGPU device')
    return device
  }

  let hold, release
  const request = GPUAdapter.prototype.requestDevice
  GPUAdapter.prototype.requestDevice = async function (...args) {
    if (hold) await hold
    const device = await request.apply(this, args)
    device.addEventListener('uncapturederror', ({ error }) => console.error('WebGPU', error.message))
    // A browser never exposes a force-loss API. Simulate the reason only,
    // using a real loss event and a newly acquired device on recovery.
    const lost = device.lost.then((info) => {
      if (controlled.has(device)) return { reason: 'unknown', message: 'Test interruption' }
      if (info.reason !== 'destroyed') console.error('WebGPU device lost', info.message)
      return info
    })
    Object.defineProperty(device, 'lost', { value: lost })
    return device
  }
  window.gpuProbe = {
    info() {
      const { vendor, architecture, description, isFallbackAdapter } = current().adapterInfo
      return { vendor, architecture, description, software: isFallbackAdapter }
    },
    complete: () => current().queue.onSubmittedWorkDone(),
    interrupt() {
      const device = current()
      if (hold || controlled.has(device)) throw Error('Device still recovering')
      hold = new Promise((done) => (release = done))
      controlled.add(device)
      device.destroy()
    },
    resume() {
      if (!hold) throw Error('No device interruption')
      hold = undefined
      release()
    },
  }
}

// The browser can deliver animation callbacks while WebGPU skips draws to
// keep input latency bounded. Count only submitted command buffers with a
// render attachment on the selected canvas. Ignore auxiliary canvases, shadow
// passes, unsubmitted encoders and repeated passes on the same swap image.
// This reports submission cadence. No waits or readbacks and no inference
// about the time the OS compositor actually presented those pictures.
export function observeCanvas(selector) {
  if (!navigator.gpu) return
  const images = new WeakSet(), views = new WeakMap(), encoders = new WeakMap(), commands = new WeakMap()
  const submitted = new WeakSet()
  const frames = window.__canvasFrames = []
  const get = GPUCanvasContext.prototype.getCurrentTexture
  GPUCanvasContext.prototype.getCurrentTexture = function () {
    const image = get.call(this)
    if (selector ? this.canvas === document.querySelector(selector) : this.canvas.id === 'space') images.add(image)
    return image
  }
  const view = GPUTexture.prototype.createView
  GPUTexture.prototype.createView = function (options) {
    const v = view.call(this, options)
    if (images.has(this)) views.set(v, this)
    return v
  }
  const begin = GPUCommandEncoder.prototype.beginRenderPass
  GPUCommandEncoder.prototype.beginRenderPass = function (options) {
    const pass = begin.call(this, options)
    const primary = options.colorAttachments[0]
    const image = views.get(primary?.resolveTarget ?? primary?.view)
    if (image) encoders.set(this, image)
    return pass
  }
  const finish = GPUCommandEncoder.prototype.finish
  GPUCommandEncoder.prototype.finish = function (options) {
    const buffer = finish.call(this, options)
    const image = encoders.get(this)
    if (image) commands.set(buffer, image)
    return buffer
  }
  const submit = GPUQueue.prototype.submit
  GPUQueue.prototype.submit = function (buffers) {
    submit.call(this, buffers)
    // Babylon supplies an array. Never consume an arbitrary iterable twice.
    if (!Array.isArray(buffers)) return
    for (const buffer of buffers) {
      const image = commands.get(buffer)
      if (!image || submitted.has(image)) continue
      submitted.add(image)
      const t = performance.now(), c = document.querySelector(selector ?? '#space')
      const frame = { t, size: c.dataset.renderSize ?? c.width + 'x' + c.height }
      if (selector) frame.view = c.dataset.ship ?? c.parentElement.dataset.navigation
      frames.push(frame)
      window.__recordFlightImage?.(image, frame.size)
      window.__recordUploads?.(t, c.dataset.state)
    }
  }
}
