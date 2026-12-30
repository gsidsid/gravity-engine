// Independent raster controls captured from 99f0d5008. At that revision,
// collect the inputs to compare() in tests/gpu-{rays,trace,gather}-browser.mjs:
// rays uses expected, trace uses a, gather uses [...expected, ...current].
// Only the latter includes the exact inputs to the control. Concatenate each
// in case order, signal then RGBA pixel order. Gzip unmodified LE Float32s.
// These are frozen controls. Never refresh them from the kernel under test.
// Chromium 161.0.8219.4 headless, Linux x86_64, SwiftShader Subzero 5.0.0
// Vulkan 1.3.0, GRAVITY_SOFTWARE=1 GRAVITY_BROWSER=chromium.
// Files ending in .m4.f32.gz use the same browser build on Metal,
// Apple M4 (Virtual), Darwin 25.6 arm64. Only the ray geometry is shared.
const cases = {
  rays: ['flat', 'dropped', 'incoming', 'movers', 'fixed', 'disabled'],
  trace: ['open', 'town', 'incoming', 'dropped', 'history'],
  gather: ['reset', 'reproject', 'still', 'moving', 'rest', 'borrow', 'poison', 'outside', 'edge'],
}

export async function rasterControl(encoded, stage, words, signals = 3) {
  if (!encoded) return
  const bytes = Uint8Array.fromBase64(encoded)
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
  const data = new Float32Array(await new Response(stream).arrayBuffer())
  const modes = cases[stage]
  if (data.length !== words * modes.length * signals) throw Error('Wrong ' + stage + ' dimensions')
  return mode => {
    const index = modes.indexOf(mode)
    if (index < 0) throw Error('Unknown ' + stage + ' mode ' + mode)
    return Array.from({ length: signals }, (_, signal) => {
      const offset = (index * signals + signal) * words
      return data.subarray(offset, offset + words)
    })
  }
}

export function compareLighting(mode, expected, actual, misclassified) {
  for (const [k, signal] of actual.entries()) {
    const invalid = signal.findIndex(x => !Number.isFinite(x))
    if (invalid >= 0) throw Error('Non-finite ' + mode + ' signal ' + k + ' at channel ' + invalid)
  }
  if (!expected) return
  const result = { classification: 0, peak: [0, 0, 0], mean: [0, 0, 0], worst: [] }
  for (let i = 0; i < actual[0].length; i += 4) {
    if (misclassified(expected, actual, i)) result.classification++
    for (let k = 0; k < 3; k++) for (let c = 0; c < 4; c++) {
      const old = expected[k][i + c], value = actual[k][i + c]
      const error = Math.abs(old - value) / Math.max(1, Math.abs(old))
      if (error > result.peak[k]) result.worst[k] = [i / 4, c, old, value]
      result.peak[k] = Math.max(result.peak[k], error)
      result.mean[k] += error / actual[k].length
    }
  }
  return result
}
