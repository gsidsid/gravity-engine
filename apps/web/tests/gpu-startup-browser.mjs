import { EngineStore } from '@babylonjs/core/Engines/engineStore.js'
import { Logger } from '@babylonjs/core/Misc/logger.js'
import { startGPU } from '../src/gpu/device.ts'

export async function testStart() {
  const canvas = document.querySelector('canvas')
  const original = navigator.gpu.requestAdapter
  const request = GPUAdapter.prototype.requestDevice
  const print = Logger.Error
  const descriptors = []
  const engines = () => EngineStore.Instances.filter(e => e.getRenderingCanvas() === canvas).length
  const result = {}
  let live, hold
  function delayNextDevice() {
    const offered = Promise.withResolvers(), gate = Promise.withResolvers()
    hold = { offered, gate }
    return { device: offered.promise, resume: gate.resolve }
  }
  try {
    GPUAdapter.prototype.requestDevice = async function (options) {
      descriptors.push(Object.keys(options.requiredLimits ?? {}))
      const paused = hold
      hold = undefined
      const device = await request.call(this, options)
      if (paused) {
        paused.offered.resolve(device)
        await paused.gate.promise
      }
      return device
    }
    const first = await startGPU(canvas)
    first.dispose()
    delete canvas.dataset.graphics
    result.presentationLimits = descriptors[0]

    async function timeout() {
      const error = await startGPU(canvas, { flight: true, startMs: 150 }).then(() => '', e => String(e))
      if (!error.includes('did not start')) throw Error('Missing startup timeout ' + error)
      return { engines: engines(), active: !!canvas.dataset.graphics }
    }
    navigator.gpu.requestAdapter = () => new Promise(() => {})
    result.never = await timeout()
    navigator.gpu.requestAdapter = original
    // Hold the expired request until a live engine owns the same canvas.
    const delayed = delayNextDevice()
    result.delayed = await timeout()
    const late = await delayed.device
    live = await startGPU(canvas)
    const lost = late.lost
    // The disposed Babylon engines report a removed canvas. Keep other
    // diagnostics visible, including a different reason for restore failure.
    const retired = live.name + ': context restoration failed: The rendering canvas has not been set!'
    const reported = Promise.withResolvers()
    Logger.Error = (...args) => {
      if (args[0] === retired) return reported.resolve()
      if (args[0] !== 'A fatal error occurred during WebGPU creation/initialization.') print(...args)
    }
    delayed.resume()
    result.late = (await lost).reason
    result.after = { engines: engines(), active: canvas.dataset.graphics, current: !live.isDisposed }

    // Babylon restores the orbital renderer without calling startGPU.
    // Unmount after the replacement exists, before requestDevice returns.
    const restore = delayNextDevice()
    live._device.destroy()
    const replacement = await restore.device
    live.dispose()
    const released = replacement.lost
    restore.resume()
    await reported.promise
    result.retired = { reason: (await released).reason, engines: engines() }
    return result
  } finally {
    Logger.Error = print
    navigator.gpu.requestAdapter = original
    GPUAdapter.prototype.requestDevice = request
    if (live && !live.isDisposed) live.dispose()
  }
}
