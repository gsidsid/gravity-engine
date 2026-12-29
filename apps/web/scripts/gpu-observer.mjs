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
