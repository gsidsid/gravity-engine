import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from '../../../tests/gpu-fixture.mjs'

// node apps/web/src/sandbox/ocean/mipmaps.test.mjs --gpu [--bench]
if (process.argv.includes('--gpu'))
  test('the three wind seas preserve every channel and mip level across frames and a weather jump', async t => {
    const result = await withGPU(async bench => {
      const { engine, scene, device, RawTexture, Constants, read } = window.fixture
      const { WaveMaps } = await import('/src/sandbox/ocean/mipmaps.ts')
      const { seas } = await import('/src/sandbox/ocean/liquids.ts')
      const { tileSize } = await import('/src/sandbox/ocean/waves.ts')
      const initial = scene.textures.length
      const waves = new WaveMaps(scene, seas.ocean)
      const layers = waves.layers.map(layer => ({
        ...layer,
        reference: new RawTexture(null, tileSize, tileSize, Constants.TEXTUREFORMAT_RGBA, scene,
          true, false, Constants.TEXTURE_TRILINEAR_SAMPLINGMODE, Constants.TEXTURETYPE_UNSIGNED_BYTE),
      }))
      const reference = () => { for (const layer of layers) layer.reference.update(layer.cascade.pixels) }
      const compute = () => waves.upload()
      const differences = []
      let bytes = 0, changed = 0
      for (const [time, east, south] of [[0, 2, 1], [.03, 2, 1], [30, 22, -8]]) {
        for (const { cascade } of layers) cascade.step(time, east, south)
        reference()
        compute()
        for (const [index, layer] of layers.entries()) {
          for (let level = 0; level <= Math.log2(tileSize); ++level) {
            const before = await read(layer.reference, { level }), after = await read(layer.texture, { level })
            if (before.length !== after.length) throw Error('Wave mip size mismatch')
            if (!level && before.some((byte, i) => byte !== layer.cascade.pixels[i]))
              throw Error('Wave base no longer matches the CPU visibility map')
            let count = 0, largest = 0
            for (let i = 0; i < before.length; ++i) if (before[i] !== after[i]) {
              count++
              largest = Math.max(largest, Math.abs(before[i] - after[i]))
            }
            if (count) differences.push({ time, index, level, count, largest })
            changed += count
            bytes += before.length
          }
        }
      }

      // Time just the upload, reduction, and empty-frame submission. Queue
      // drain is included separately. Never infer in-game FPS from these.
      const batch = 24, pairs = []
      if (bench) {
        async function measure(upload) {
          const start = performance.now()
          for (let i = 0; i < batch; i++) {
            upload()
            engine.flushFramebuffer()
          }
          const submitted = performance.now()
          await device.queue.onSubmittedWorkDone()
          return { submitMs: (submitted - start) / batch, queueMs: (performance.now() - start) / batch }
        }
        for (let i = -2; i < 10; ++i) {
          const pair = {}
          for (const upload of i % 2 ? [compute, reference] : [reference, compute])
            pair[upload === compute ? 'compute' : 'reference'] = await measure(upload)
          if (i >= 0) pairs.push(pair)
        }
      }
      for (const layer of layers) layer.reference.dispose()
      waves.dispose()
      // A survey retires between update and render. Its commands must still
      // be valid until the engine drains the frame, and no map stays live.
      const retiring = new WaveMaps(scene, seas.estuary)
      retiring.upload()
      retiring.dispose()
      retiring.dispose()
      engine.flushFramebuffer()
      await device.queue.onSubmittedWorkDone()
      return { bytes, changed, differences, pairs, retained: scene.textures.length - initial }
    }, process.argv.includes('--bench'))
    t.diagnostic('Compared ' + result.bytes + ' bytes. Changed ' + result.changed)
    if (result.pairs.length) {
      for (const field of ['submitMs', 'queueMs']) {
        const series = method => result.pairs.map(p => p[method][field]).sort((a, b) => a - b)
        const median = a => (a[4] + a[5]) / 2
        t.diagnostic(JSON.stringify({ field, reference: median(series('reference')), compute: median(series('compute')),
          wins: result.pairs.filter(p => p.compute[field] < p.reference[field]).length, pairs: result.pairs.length }))
      }
    }
    assert.equal(result.bytes, 786420) // 3 frames × 3 patches × 4 channels × (128² + … + 1²)
    assert.equal(result.retained, 0)
    assert.deepEqual(result.differences, [])
  })
