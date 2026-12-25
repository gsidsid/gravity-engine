/// <reference lib="webworker" />
import init, { orbit } from './pkg/gravity.js'
import type { Intent, Readout, Triple, Response } from './model'

const ready = init()
self.onmessage = async ({ data: q }: MessageEvent<Intent>) => {
  const { at_us, plan, samples, request, generation, revision, source } = q
  const key = { request, generation, revision }
  try {
    if (q.type !== 'sample' || !Number.isInteger(samples) || samples < 0 || samples > 4096)
      throw Error('Invalid sample request')
    await ready
    // Rust owns all trajectory sampling. Copy out of WASM before transferring.
    const { path_m, ...state }: Readout & { path_m: Triple[] } = JSON.parse(
      orbit(JSON.stringify({ at_us, ...plan, samples })),
    )
    const points = new Float64Array(path_m.flat())
    if (state.at_us !== at_us || points.length !== (samples ? samples + 1 : 0) * 3)
      throw Error('Unexpected sample')
    self.postMessage(
      { ...key, ...state, source, frame: 'Earth inertial', path_m: points } satisfies Response,
      { transfer: [points.buffer] },
    )
  } catch (e) {
    self.postMessage({ ...key, error: String(e) } satisfies Response)
  }
}
