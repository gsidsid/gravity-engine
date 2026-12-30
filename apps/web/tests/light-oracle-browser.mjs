// Independent raster controls captured from 99f0d5008. At that revision,
// collect the inputs to compare() in tests/gpu-{rays,trace,gather}-browser.mjs:
// rays uses expected, trace uses a, gather uses [...expected, ...current].
// Only the latter includes the exact inputs to the control. Concatenate each
// in case order, signal then RGBA pixel order. Gzip unmodified LE Float32s.
// These are frozen controls. Never refresh them from the kernel under test.
// Chromium 161.0.8219.4 headless, Linux x86_64, SwiftShader Subzero 5.0.0
// Vulkan 1.3.0, GRAVITY_SOFTWARE=1 GRAVITY_BROWSER=chromium.
const cases = {
  rays: ['flat', 'dropped', 'incoming', 'movers', 'fixed', 'disabled'],
  trace: ['open', 'town', 'incoming', 'dropped', 'history'],
  gather: ['reset', 'reproject', 'still', 'moving', 'rest', 'borrow', 'poison', 'outside', 'edge'],
}

export async function rasterControl(encoded, stage, words, signals = 3) {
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
