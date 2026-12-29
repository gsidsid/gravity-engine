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
  let live
  try {
    // Use the normal device for the retry. Hold the previous device until
    // then, to catch late swap-chain configuration or stray worker startup.
    const gate = Promise.withResolvers()
    let late
    GPUAdapter.prototype.requestDevice = async function (options) {
      descriptors.push(Object.keys(options.requiredLimits ?? {}))
      const device = await request.call(this, options)
      if (descriptors.length === 2) {
        late = device
        await gate.promise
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
    result.delayed = await timeout()
    if (!late) throw Error('No delayed device')
    live = await startGPU(canvas)
    const lost = late.lost
    // The expired Babylon engine reports a removed canvas after disposal.
    Logger.Error = (...args) => {
      if (args[0] !== 'A fatal error occurred during WebGPU creation/initialization.') print(...args)
    }
    gate.resolve()
    result.late = (await lost).reason
    result.after = { engines: engines(), active: canvas.dataset.graphics, current: !live.isDisposed }
    return result
  } finally {
    Logger.Error = print
    navigator.gpu.requestAdapter = original
    GPUAdapter.prototype.requestDevice = request
    live?.dispose()
  }
}
