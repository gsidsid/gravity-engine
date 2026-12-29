// node tests/webgpu-light.test.mjs --gpu [--bench]
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { withGPU } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu'))
  test('WGSL wavelets match both RGBA16F outputs of the production fragment filters', async t => {
    const report = await withGPU(async bench => {
      const { engine, device, Matrix, EffectRenderer, EffectWrapper, Constants, read } = window.fixture
      const { Wavelet } = await import('/src/sandbox/light/wavelet.ts')
      const { WaveletCheck } = await import('/src/sandbox/light/waveletCheck.ts')
      const { smoothShader } = await import('/src/sandbox/light/passes.ts')
      const wavelet = new Wavelet(engine), check = new WaveletCheck(engine)
      const quad = new EffectRenderer(engine)
      const reference = new EffectWrapper({
        name: 'WebGPU light control', engine,
        fragmentShader: smoothShader.replace('in vec2 vUV', 'varying vec2 vUV'),
        uniformNames: ['observer', 'lens', 'clip', 'full', 'pathCorner', 'stride', 'level'],
        samplerNames: ['bounceMap', 'mirrorMap', 'guideMap', 'countMap', 'surfaceBase'],
      })
      await reference.effect.whenCompiledAsync()
      const reports = [], times = []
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
        if (timing) {
          // Isolated GPU queue wall time. No browser readback or renderer
          // counters inside the samples. This does not measure flight FPS.
          const measure = async fn => {
            await device.queue.onSubmittedWorkDone()
            const start = performance.now()
            for (let i = 0; i < 12; i++) {
              engine.beginFrame()
              fn()
              engine.endFrame()
            }
            await device.queue.onSubmittedWorkDone()
            return (performance.now() - start) / 12
          }
          await measure(compute)
          await measure(raster)
          for (let r = 0; r < 4; r++) {
            if (r % 2) times.push({ compute: await measure(compute), raster: await measure(raster) })
            else times.push({ raster: await measure(raster), compute: await measure(compute) })
          }
        }
        for (const target of [history, base, ...work, ...control]) target.dispose()
      }
      await study(1, 1, [0], false)
      await study(17, 11, [1, 2], false)
      await study(145, 83, [0, 1, 2, 3], false)
      if (bench) await study(640, 360, [0], true)
      const last = JSON.parse(engine.getRenderingCanvas().dataset.lightCheck ?? 'null')
      for (const resource of [quad, reference, wavelet, check]) resource.dispose()
      return { reports, last, times }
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
  })
