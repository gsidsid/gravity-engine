import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine.js'

/** Device replacement belongs to the flight owner. Material or compute
 * failures on a live device must end preparation and expose the retry UI. */
export function renderFlight(engine: WebGPUEngine, draw: () => void, fault: (message: string) => void) {
  let stopped = false
  const device = engine._device
  const stop = () => {
    if (stopped) return
    stopped = true
    engine.stopRenderLoop(frame)
    device.removeEventListener('uncapturederror', invalid)
    engine.onEffectErrorObservable.remove(effectError)
  }
  const fail = (error: unknown) => {
    if (stopped || engine.isDisposed) return
    stop()
    fault(error instanceof Error ? error.message : String(error))
  }
  function frame() {
    if (stopped) return
    try { draw() } catch (error) { fail(error) }
  }
  const invalid = (event: GPUUncapturedErrorEvent) => fail(event.error.message)
  const effectError = engine.onEffectErrorObservable.add(({ effect, errors }) => {
    // Babylon can keep an earlier successful compilation alive.
    if (!effect.isDisposed && effect.allFallbacksProcessed() && !effect.isReady()) fail(errors)
  })
  device.addEventListener('uncapturederror', invalid)
  void device.lost.then(stop)
  engine.onDisposeObservable.addOnce(stop)
  engine.runRenderLoop(frame)
  return stop
}
