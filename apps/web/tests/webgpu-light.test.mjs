// node tests/webgpu-light.test.mjs --gpu [--bench]
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { withGPU } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu'))
  test('WGSL wavelets, bloom and exposure match their WebGPU fragment controls', async t => {
    const report = await withGPU(async bench => {
      const { engine, device, Matrix, EffectRenderer, EffectWrapper, Constants, read } = window.fixture
      const { Wavelet } = await import('/src/sandbox/light/wavelet.ts')
      const { WaveletCheck } = await import('/src/sandbox/light/waveletCheck.ts')
      const { Bloom } = await import('/src/sandbox/light/bloom.ts')
      const { smoothShader, shrinkShader, growShader, meterShader } = await import('/src/sandbox/light/passes.ts')
      const wavelet = new Wavelet(engine), check = new WaveletCheck(engine)
      const quad = new EffectRenderer(engine)
      const reference = new EffectWrapper({
        name: 'WebGPU light control', engine,
        fragmentShader: smoothShader.replace('in vec2 vUV', 'varying vec2 vUV'),
        uniformNames: ['observer', 'lens', 'clip', 'full', 'pathCorner', 'stride', 'level'],
        samplerNames: ['bounceMap', 'mirrorMap', 'guideMap', 'countMap', 'surfaceBase'],
      })
      await reference.effect.whenCompiledAsync()
      const reports = [], glare = [], times = []

      // Observe actual WebGPU commands for one untimed invocation. Restore
      // every method before measuring or recording any additional work.
      function commands(run) {
        const counters = {}, undo = []
        try {
          for (const [type, names] of [
            [GPUCommandEncoder, ['beginComputePass', 'beginRenderPass', 'copyTextureToTexture',
              'copyTextureToBuffer', 'copyBufferToTexture', 'copyBufferToBuffer']],
            [GPUComputePassEncoder, ['dispatchWorkgroups']],
            [GPURenderPassEncoder, ['draw', 'drawIndexed']],
            [GPUQueue, ['writeTexture', 'writeBuffer', 'submit']],
          ]) for (const name of names) {
            const original = type.prototype[name]
            type.prototype[name] = function (...args) {
              counters[name] = (counters[name] ?? 0) + 1
              return original.apply(this, args)
            }
            undo.push(() => { type.prototype[name] = original })
          }
          engine.beginFrame()
          run()
          engine.endFrame()
        } finally {
          for (const reset of undo) reset()
        }
        return counters
      }

      async function measure(name, compute, raster) {
        // One submission for a batch of full chains, with an idle queue on
        // either side. This removes per-frame presentation and short frame
        // quantization. Wall and CPU encoding time overlap and do not add.
        const count = 64, pairs = []
        const batch = async fn => {
          await device.queue.onSubmittedWorkDone()
          engine.beginFrame()
          const start = performance.now()
          for (let i = 0; i < count; ++i) fn()
          const encoded = performance.now()
          engine.endFrame()
          await device.queue.onSubmittedWorkDone()
          return { total: (performance.now() - start) / count, encode: (encoded - start) / count }
        }
        // Warm the slot ring, cached bind groups and per-draw uniforms.
        await batch(compute)
        await batch(raster)
        const recorded = { compute: commands(compute), raster: commands(raster) }
        for (let i = 0; i < 10; i++) {
          if (i % 2) pairs.push({ compute: await batch(compute), raster: await batch(raster) })
          else pairs.push({ raster: await batch(raster), compute: await batch(compute) })
        }
        const median = list => {
          const sorted = list.toSorted((a, b) => a - b)
          return (sorted[4] + sorted[5]) / 2
        }
        const summary = key => {
          const ms = pairs.map(pair => pair[key].total), middle = median(ms)
          return { ms: middle, mad: median(ms.map(x => Math.abs(x - middle))),
            encodeMs: median(pairs.map(pair => pair[key].encode)) }
        }
        times.push({ name, count, recorded, compute: summary('compute'), raster: summary('raster'),
          wins: pairs.filter(p => p.compute.total < p.raster.total).length,
          ratio: median(pairs.map(p => p.raster.total / p.compute.total)), pairs })
      }
      async function study(width, height, corners, timing) {
        const n = width * height
        // Include partial workgroups and borders, sky, moving ship, grazing
        // terrain, depth breaks, bright reflections and smooth-vs-rough seams.
        const mrt = (count, storage) => engine.createMultipleRenderTarget({ width, height }, {
          textureCount: count,
          types: Array(count).fill(Constants.TEXTURETYPE_HALF_FLOAT),
          formats: Array(count).fill(Constants.TEXTUREFORMAT_RGBA),
          samplingModes: Array(count).fill(Constants.TEXTURE_NEAREST_SAMPLINGMODE),
          creationFlags: storage ? Array(count).fill(Constants.TEXTURE_CREATIONFLAG_STORAGE) : undefined,
          generateDepthBuffer: false, generateMipMaps: false,
        }, true)
        const history = mrt(3, false), work = [mrt(2, true), mrt(2, true)], control = [mrt(2, false), mrt(2, false)]
        const surface = new Uint8Array(n * 16)
        const maps = history.textures.map(() => new DataView(new ArrayBuffer(n * 8)))
        const fill = (plane, i, a, b, c, d) => {
          const view = maps[plane], off = i * 8
          view.setFloat16(off, a, true)
          view.setFloat16(off + 2, b, true)
          view.setFloat16(off + 4, c, true)
          view.setFloat16(off + 6, d, true)
        }
        for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
          const i = y * width + x
          const signed = x < width / 3 ? -1 : 1
          const depth = (x + y) % 13 === 12 ? 0 : signed * (25 + .03 * y + (x > width * .7 ? 1200 : 0))
          fill(0, i, .1 + (i % 17) * .06, .13 + (i % 19) * .22, .072, 1 + i % 42)
          fill(1, i, .2 + (x % 2) * .3, .7, .1 + (i % 23) * .36, 2 + i % 87)
          fill(2, i, .07 * Math.sin(x / 8), .1 * Math.cos(y / 7), depth, (i % 11) / 10)
          for (let k = 0; k < 4; k++)
            surface[4 * ((y * 2 + (k >> 1)) * width * 2 + x * 2 + (k & 1)) + 3] = (x * 13 + y + 41 * k) & 255
        }
        for (let i = 0; i < 3; i++) {
          device.queue.writeTexture({ texture: history.textures[i]._hardwareTexture.underlyingResource },
            maps[i], { bytesPerRow: 8 * width }, [width, height])
        }
        const base = engine.createRawTexture(surface, width * 2, height * 2, Constants.TEXTUREFORMAT_RGBA,
          false, false, 1, null, Constants.TEXTURETYPE_UNSIGNED_BYTE)
        let lens, view, cornerX, cornerY
        function raster() {
          const e = reference.effect
          let input = history
          for (let level = 0; level < 4; level++) {
            const output = control[level & 1]
            engine.bindFramebuffer(output)
            quad.setViewport()
            quad.applyEffectWrapper(reference)
            engine.setDepthWrite(false)
            e._bindTexture('bounceMap', input.textures[0])
            e._bindTexture('mirrorMap', input.textures[1])
            e._bindTexture('guideMap', history.textures[2])
            e._bindTexture('countMap', history.textures[0])
            e._bindTexture('surfaceBase', base)
            e.setFloat2('pathCorner', cornerX, cornerY)
            e.setFloat2('full', width * 2, height * 2)
            e.setFloat2('clip', .12, 90000)
            e.setFloat4('lens', ...lens)
            e.setMatrix('observer', view)
            e.setFloat('stride', 1 << level)
            e.setFloat('level', level)
            quad.draw()
            input = output
          }
          engine.unBindFramebuffer(input)
          return input
        }
        const compute = () => wavelet.run(history, base, work, view, lens, cornerX, cornerY)
        for (const phase of corners) {
          lens = [.23 + .25 * phase, .18 + .14 * phase, .005, -.003]
          view = Matrix.RotationYawPitchRoll(.4, .13 * phase, .11)
          cornerX = phase & 1
          cornerY = phase >> 1
          engine.beginFrame()
          const ref = raster(), out = compute()
          check.run(out, ref)
          engine.endFrame()
          let active = 0, changed = 0, invalid = 0, max = 0, sum = 0, skyMismatch = 0
          for (let k = 0; k < 2; k++) {
            const expected = await read(ref.textures[k]), actual = await read(out.textures[k])
            for (let i = 0; i < expected.length; i++) {
              const a = expected[i], b = actual[i]
              if (!Number.isFinite(a) || !Number.isFinite(b)) { invalid++; continue }
              const error = Math.abs(a - b) / Math.max(1, Math.abs(a))
              max = Math.max(max, error)
              sum += error * error
              if (a !== 0) active++
              if ((i & 3) < 3 && Math.abs(b - maps[k].getFloat16(i * 2, true)) > .01) changed++
              if (maps[2].getFloat16((i >> 2) * 8 + 4, true) === 0 && b !== a) skyMismatch++
            }
          }
          reports.push({ width, height, phase, active, changed, invalid, skyMismatch, max, rms: Math.sqrt(sum / (n * 8)) })
        }
        if (timing) await measure('640x360 wavelet', compute, raster)
        for (const target of [history, base, ...work, ...control]) target.dispose()
      }
      await study(1, 1, [0], false)
      await study(17, 11, [1, 2], false)
      await study(145, 83, [0, 1, 2, 3], false)
      if (bench) await study(640, 360, [0], true)
      const last = JSON.parse(engine.getRenderingCanvas().dataset.lightCheck ?? 'null')
      for (const resource of [reference, wavelet, check]) resource.dispose()
      const bloom = new Bloom(engine)
      const make = (fragmentShader, uniformNames, samplerNames) => new EffectWrapper({
        engine, uniformNames, samplerNames, fragmentShader: fragmentShader.replace('in vec2 vUV', 'varying vec2 vUV'),
      })
      const shrink = make(shrinkShader, ['pitch', 'first'], ['source', 'lamps'])
      const grow = make(growShader, ['pitch', 'spread'], ['source', 'below'])
      const meter = make(meterShader, ['open'], ['glare'])
      await Promise.all([shrink, grow, meter].map(f => f.effect.whenCompiledAsync()))
      async function studyBloom(width, height, lamps, open, timing = false) {
        const single = (width, height, storage = false) => engine.createRenderTargetTexture({ width, height }, {
          type: Constants.TEXTURETYPE_HALF_FLOAT, format: Constants.TEXTUREFORMAT_RGBA,
          samplingMode: Constants.TEXTURE_BILINEAR_SAMPLINGMODE, generateDepthBuffer: false, generateMipMaps: false,
          creationFlags: storage ? Constants.TEXTURE_CREATIONFLAG_STORAGE : 0,
        })
        const image = single(width, height), core = single(Math.ceil(width * .64), Math.ceil(height * .64))
        for (const input of [image, core]) {
          const data = new DataView(new ArrayBuffer(input.width * input.height * 8))
          for (let i = 0; i < data.byteLength / 8; i++) {
            const v = input === image ? (i % 167 === 31 ? 4 : .065 + (i % 31) * .008) : (i % 107 === 0 ? 24 : 0)
            data.setFloat16(i * 8, v, true)
            data.setFloat16(i * 8 + 2, v * .45, true)
            data.setFloat16(i * 8 + 4, v * .2, true)
            data.setFloat16(i * 8 + 6, 1, true)
          }
          device.queue.writeTexture({ texture: input.texture._hardwareTexture.underlyingResource },
            data, { bytesPerRow: input.width * 8 }, [input.width, input.height])
        }
        const pyramid = storage => {
          const glow = [], wide = []
          let w = width, h = height
          for (let i = 0; i < 6; i++) {
            w = Math.max(2, w >> 1)
            h = Math.max(2, h >> 1)
            glow.push(single(w, h, storage))
            if (i < 5) wide.push(single(w, h, storage))
          }
          return { glow, wide, core, meter: single(1, 1, storage) }
        }
        const actual = pyramid(true), ref = pyramid(false)
        const draw = (wrapper, out, bind) => {
          engine.bindFramebuffer(out)
          quad.setViewport()
          quad.applyEffectWrapper(wrapper)
          engine.setDepthWrite(false)
          bind(wrapper.effect)
          quad.draw()
        }
        function raster() {
          let input = image
          for (let i = 0; i < ref.glow.length; i++) {
            draw(shrink, ref.glow[i], e => {
              e._bindTexture('source', input.texture)
              e._bindTexture('lamps', !i && lamps ? core.texture : engine.emptyTexture)
              e.setFloat2('pitch', 1 / input.width, 1 / input.height)
              e.setFloat('first', i ? 0 : lamps ? 2 : 1)
            })
            input = ref.glow[i]
          }
          for (let i = ref.wide.length - 1; i >= 0; i--) {
            draw(grow, ref.wide[i], e => {
              e._bindTexture('source', ref.glow[i].texture)
              e._bindTexture('below', input.texture)
              e.setFloat2('pitch', 1 / input.width, 1 / input.height)
              e.setFloat('spread', .62)
            })
            input = ref.wide[i]
          }
          draw(meter, ref.meter, e => {
            e._bindTexture('glare', ref.glow.at(-1).texture)
            e.setFloat('open', open)
          })
          engine.unBindFramebuffer(ref.meter)
        }
        const compute = () => bloom.run(image, actual, lamps, open, { stage: '', times: 0 })
        engine.beginFrame()
        raster()
        compute()
        engine.endFrame()
        const levels = p => [...p.glow, ...p.wide, p.meter]
        const cpu = levels(ref), gpu = levels(actual)
        let active = 0, invalid = 0, max = 0, sum = 0, pixels = 0, gain = 0
        for (let k = 0; k < cpu.length; k++) {
          const a = await read(cpu[k].texture), b = await read(gpu[k].texture)
          if (k === cpu.length - 1) gain = b[0]
          for (let i = 0; i < a.length; i++) {
            if (!Number.isFinite(a[i]) || !Number.isFinite(b[i])) { invalid++; continue }
            if ((i & 3) === 3) {
              pixels++
              if (a[i] !== 1 || b[i] !== 1) invalid++
            } else if ((i & 3) === 0 && a[i] > 0) active++
            const error = Math.abs(a[i] - b[i]) / Math.max(1, Math.abs(a[i]))
            sum += error * error
            max = Math.max(max, error)
          }
        }
        glare.push({ width, height, lamps, open, gain, pixels, active, invalid, max, rms: Math.sqrt(sum / (pixels * 4)) })
        if (timing) await measure('1280x720 bloom', compute, raster)
        for (const rt of [image, core, ...cpu, ...gpu]) rt.dispose()
      }
      await studyBloom(2, 2, false, 0)
      await studyBloom(70, 38, true, .3)
      await studyBloom(137, 81, true, .75)
      await studyBloom(256, 128, false, 1)
      if (bench) await studyBloom(1280, 720, true, 1, true)
      for (const resource of [quad, shrink, grow, meter, bloom]) resource.dispose()
      return { reports, last, glare, times }
    }, process.argv.includes('--bench'))
    t.diagnostic(JSON.stringify(report))
    for (const item of report.reports) {
      const { width, height, invalid, active, changed, max, rms, skyMismatch } = item
      assert.equal(invalid, 0)
      assert.equal(skyMismatch, 0)
      assert.ok(active > width * height * 5, 'reference contains scene light')
      if (width > 1) assert.ok(changed > width * height, 'the filter must alter noisy samples')
      assert.ok(max < .01 && rms < .0005, JSON.stringify(item))
    }
    assert.ok(report.last?.comparisons > 0)
    assert.equal(report.last.invalidFrames, 0)
    assert.equal(report.last.tested, report.last.pixels)
    assert.ok(report.last.active > 0)
    assert.ok(report.last.worst < .01)
    for (const item of report.glare) {
      assert.equal(item.invalid, 0)
      assert.equal(item.active, item.pixels)
      assert.ok(item.max < .01 && item.rms < .0005, JSON.stringify(item))
      assert.ok(item.gain >= 1 && item.gain <= 2.901)
      if (!item.open) assert.equal(item.gain, 1)
    }
    assert.ok(report.glare.some(item => item.gain > 1.02), 'the meter must react to dark scenes')
    for (const { recorded } of report.times) {
      assert.equal(recorded.compute.beginComputePass, 1)
      assert.equal(recorded.compute.dispatchWorkgroups, recorded.raster.drawIndexed)
      for (const path of Object.values(recorded)) {
        assert.equal(path.copyTextureToTexture ?? 0, 0)
        assert.equal(path.copyTextureToBuffer ?? 0, 0)
        assert.equal(path.copyBufferToTexture ?? 0, 0)
      }
    }
  })
