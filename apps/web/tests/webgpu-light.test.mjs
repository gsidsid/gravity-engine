// node tests/webgpu-light.test.mjs --gpu [--resolve] [--materials] [--bench]
// node tests/webgpu-light.test.mjs --gpu --material-timing  (small paired bakes)
// node tests/webgpu-light.test.mjs --gpu --materials-full   (one production-size comparison)
// node tests/webgpu-light.test.mjs --dist /path/to/production/build
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import home from '../../../worlds/home.json' with { type: 'json' }
import { withGPU } from './gpu-fixture.mjs'

if (process.argv.includes('--dist'))
  test('the production build contains compute lighting and strips comparison shaders', () => {
    const assets = join(process.argv[process.argv.indexOf('--dist') + 1], 'assets')
    const present = new Set(['Light • visibility', 'bloom and exposure', 'temporal resolve', 'fn temporal(@builtin(workgroup_id)',
      'Surface recipes', 'override ground: bool;', 'fn paint(@builtin(workgroup_id)'])
    const controls = [
      'uniform vec2 full,pathCorner;', 'layout(location=0) out vec4 resolved;',
      'vec4 there=lightAt(t,z);', 'vec3 pastAt(vec2 uv,vec4 prior)', 'void resolvePixel(',
      'textureStore(surfaceImage, id, auditSurface)', 'fn spatial_fxaa(', 'fn spatial_ssaa(', 'fn spatial_linear(',
      'vec3 inner=at(vec2(-1.,-1.))', 'vec3 band(float y)', 'uniform sampler2D source,below;', 'uniform sampler2D glare;',
      'uniform float layer,size,seed,range;', 'S learnt(vec2 p)', 'uint mixBits(uvec3 v)',
      'layout(std140,set=0,binding=0) uniform Material', 'CELL_COVERAGE', 'atomicAdd(&errors[8]',
      'fn bake(@builtin(position) pixel', 'fn band(p: vec2f,y: f32)', 'fn neighbourhood(id: vec2i) -> Samples',
    ]
    const leaked = []
    for (const file of readdirSync(assets, { recursive: true })) {
      if (!file.endsWith('.js')) continue
      const source = readFileSync(join(assets, file), 'utf8')
      for (const marker of present) if (source.includes(marker)) present.delete(marker)
      for (const marker of controls) if (source.includes(marker)) leaked.push(file + ' contains ' + marker)
    }
    assert.deepEqual(leaked, [], 'comparison shaders included in release')
    assert.deepEqual([...present], [], 'expected compute shaders missing from production assets')
  })

if (process.argv.includes('--gpu'))
  test('GPU table updates preserve every float across district, lamp and dust changes', async t => {
    const report = await withGPU(async () => {
      const { engine, scene, read, Matrix, Vector3, RawTexture, Constants } = window.fixture
      const { Web } = await import('/src/sandbox/light/web.ts')
      const { Haze } = await import('/src/sandbox/light/haze.ts')
      const { Plots } = await import('/src/sandbox/particles/plots.ts')
      const web = new Web(scene)
      const original = engine.updateTextureData
      const uploads = []
      engine.updateTextureData = function (texture, data, ...args) {
        uploads.push(data.byteLength)
        return original.call(this, texture, data, ...args)
      }
      async function verify(texture, source) {
        const actual = await read(texture)
        if (actual.length !== source.length) throw Error('Wrong table size')
        const at = actual.findIndex((x, i) => !Object.is(x, source[i]))
        if (at !== -1) throw Error(texture.name + '[' + at + '] = ' + actual[at] + ', expected ' + source[at])
        return uploads.splice(0)
      }
      const shape = n => ({
        getVerticesData: () => [0, 0, 0, 12, 0, 0, 0, 0, 18],
        getIndices: () => Uint32Array.from({ length: n * 3 }, (_, i) => i % 3),
        onDisposeObservable: scene.onDisposeObservable,
      })
      const matte = (_, __, paint) => { paint.r = paint.g = paint.b = .6 }
      web.fix(shape(26000), Matrix.Identity().m, matte)
      web.update(Infinity)
      const capacity = web.data.byteLength
      const geometry = await verify(web.texture, web.data)
      web.fix(shape(24), Matrix.Translation(2, 1, 0).m, matte)
      web.update(Infinity)
      const district = await verify(web.texture, web.data)

      const haze = new Haze(scene, engine, web)
      await Promise.all(Object.values(haze.effects).map(f => f.effect.whenCompiledAsync()))
      const site = { uniqueId: 17, isEnabled: () => true, computeWorldMatrix: () => Matrix.Identity() }
      const moving = { root: site, data: Float32Array.from({ length: 257 * 12 }, (_, i) => i + .25), count: 1 }
      haze.local.add(moving)
      for (let i = 0; i < 20 && !haze.active; i++) haze.prepare(site, Vector3.Zero())
      if (haze.live.count !== 1) throw Error('Missing lamp')
      const lamp = await verify(haze.live.texture, haze.live.data)
      moving.count = 257
      haze.prepare(site, Vector3.Zero())
      const lamps = await verify(haze.live.texture, haze.live.data)
      haze.dispose()
      web.dispose()

      const field = new Plots(80 * 80)
      const map = new RawTexture(null, 80, 80, Constants.TEXTUREFORMAT_RGBA,
        scene, false, false, Constants.TEXTURE_BILINEAR_SAMPLINGMODE, Constants.TEXTURETYPE_FLOAT)
      for (let k = 0; k < 6400; k++) field.set(k, k, .1, 2, 3)
      field.flush(map)
      const initial = await verify(map, field.data)
      for (let k = 400; k < 800; k++) field.set(k, k, .1 + 1e-12, 2, 3)
      field.flush(map)
      const stable = await verify(map, field.data)
      for (let k = 400; k < 800; k++) field.set(k, k, .11, 2, 3)
      field.flush(map)
      const rows = await verify(map, field.data)
      field.set(610, -1, .2, 4, 5)
      field.flush(map)
      const cell = await verify(map, field.data)
      field.set(6399, -2, .5, 6, 7)
      field.set(0, -3, .6, 7, 8)
      field.flush(map)
      await verify(map, field.data)
      map.dispose()
      engine.updateTextureData = original
      return { capacity, geometry, district, lamp, lamps, initial, stable, rows, cell }
    })
    t.diagnostic(JSON.stringify(report))
    assert.equal(report.geometry.length, 1)
    assert.ok(report.geometry[0] < .9 * report.capacity)
    assert.equal(report.district.length, 1)
    assert.ok(report.district[0] < .1 * report.capacity)
    assert.deepEqual(report.lamp, [12 * 4])
    assert.deepEqual(report.lamps, [2 * 256 * 12 * 4])
    assert.deepEqual(report.initial, [80 * 80 * 16])
    assert.deepEqual(report.stable, [])
    assert.deepEqual(report.rows, [5 * 80 * 16])
    assert.deepEqual(report.cell, [16])
  })

if (process.argv.includes('--gpu'))
  test('WGSL lighting and surfaces match their WebGPU fragment controls', async t => {
    const bench = process.argv.includes('--bench')
    const timing = process.argv.includes('--material-timing')
    const full = process.argv.includes('--materials-full')
    const materials = full || timing || process.argv.includes('--materials')
    const homeGround = home.seed + 1
    const report = await withGPU(async ({ bench, materials, full, materialTiming, homeGround, resolve }) => {
      const { engine, device, Matrix, EffectRenderer, EffectWrapper, Constants, read } = window.fixture
      const { Wavelet } = await import('/src/sandbox/light/wavelet.ts')
      const { WaveletCheck } = await import('/src/sandbox/light/waveletCheck.ts')
      const { Bloom } = await import('/src/sandbox/light/bloom.ts')
      const { glarePyramid } = await import('/src/sandbox/light/images.ts')
      const { smoothShader, shrinkShader, growShader, meterShader } = await import('/tests/lighting-control-browser.mjs')
      const wavelet = new Wavelet(engine), check = new WaveletCheck(engine)
      const quad = new EffectRenderer(engine)
      const reference = new EffectWrapper({
        name: 'WebGPU light control', engine,
        fragmentShader: smoothShader, shaderLanguage: window.fixture.ShaderLanguage.WGSL,
        uniformNames: ['observer', 'lens', 'clip', 'full', 'pathCorner', 'stride', 'level'],
        samplerNames: ['bounceMap', 'mirrorMap', 'guideMap', 'countMap', 'surfaceBase'],
      })
      await reference.effect.whenCompiledAsync()
      const reports = [], glare = [], times = []
      const bindings = {}

      // Observe actual WebGPU commands for one untimed invocation. Restore
      // every method before measuring or recording any additional work.
      function commands(run) {
        const counters = {}, undo = []
        try {
          for (const [type, names] of [
            [GPUDevice, ['createBindGroup']],
            [GPUCommandEncoder, ['beginComputePass', 'beginRenderPass', 'copyTextureToTexture',
              'copyTextureToBuffer', 'copyBufferToTexture', 'copyBufferToBuffer']],
            [GPUComputePassEncoder, ['dispatchWorkgroups']],
            [GPURenderPassEncoder, ['draw', 'drawIndexed']],
            [GPUQueue, ['writeTexture', 'writeBuffer', 'submit']],
          ]) for (const name of names) {
            const original = type.prototype[name]
            type.prototype[name] = function (...args) {
              counters[name] = (counters[name] ?? 0) + 1
              if (name === 'createBindGroup' && args[0].label?.startsWith('Light • '))
                counters.groups = (counters.groups ?? 0) + 1
              if (name === 'writeBuffer' && ['Light • filter camera', 'Light • glare parameters'].includes(args[0].label))
                counters.uniformBytes = (counters.uniformBytes ?? 0) + (args[4] ?? args[2].byteLength)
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

      async function measure(name, compute, raster, count = 64) {
        // One submission for a batch of full chains, with an idle queue on
        // either side. This removes per-frame presentation and short frame
        // quantization. Wall and CPU encoding time overlap and do not add.
        const pairs = []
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
          if (width === 145 && !phase) {
            bindings.wavelet = commands(compute)
            bindings.reused = commands(compute)
          }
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
        engine, uniformNames, samplerNames, fragmentShader, shaderLanguage: window.fixture.ShaderLanguage.WGSL,
      })
      const shrink = make(shrinkShader, ['pitch', 'first'], ['source', 'lamps'])
      const grow = make(growShader, ['pitch', 'spread'], ['source', 'below'])
      const meter = make(meterShader, ['open', 'glareScale'], ['glare'])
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
        const pyramid = storage => ({
          ...glarePyramid(image, (_, size) => single(size.width, size.height, storage)), core,
        })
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
            e.setFloat2('glareScale', ...ref.glareScale)
            e.setFloat('open', open)
          })
          engine.unBindFramebuffer(ref.meter)
        }
        const compute = () => bloom.run(image, actual, lamps, open, { stage: '', times: 0 })
        if (width === 137) {
          bindings.bloom = commands(compute)
          bindings.stable = commands(compute)
          bindings.exposure = commands(() => bloom.run(image, actual, lamps, 0, { stage: '', times: 0 }))
          const blank = single(width, height)
          bindings.flip = commands(() => bloom.run(blank, actual, false, 0, { stage: '', times: 0 }))
          const dark = await read(actual.wide[0].texture)
          if (!dark.every((value, i) => value === Number((i & 3) === 3))) throw Error('Stale bloom input or lamp state')
          if ((await read(actual.meter.texture))[0] !== 1) throw Error('Stale auto-exposure')
          bindings.resized = commands(() => bloom.run(image, { ...actual, core: blank }, lamps, open, { stage: '', times: 0 }))
          await device.queue.onSubmittedWorkDone()
          blank.dispose()
        }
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
      for (const resource of [shrink, grow, meter, bloom]) resource.dispose()
      const temporal = []
      if (resolve) {
        const { scene, RawTexture, Vector4 } = window.fixture
        const { Temporal } = await import('/src/sandbox/light/temporal.ts')
        const { resolveShader } = await import('/tests/temporal-control-browser.mjs')
        const { bodyLimit } = await import('/src/sandbox/light/motion.ts')
        const program = new Temporal(engine)
        const check = new WaveletCheck(engine, true)
        const control = make(resolveShader, [
          'observer', 'lens', 'clip', 'siteBefore', 'shipBefore', 'full', 'outputSize', 'jitter', 'age', 'moving',
          'shipDepth', 'gale', 'bodies', 'bodyBefore', 'cloudView', 'cloudy', 'planet',
        ], ['lit', 'past', 'surfaceMeta', 'depthMap', 'cloudLight', 'cloudAway', 'emission'])
        await Promise.all([control.effect.whenCompiledAsync(), program.prepared])
        async function studyResolve(w, h, width, height, timing, bodies = 1) {
          const texture = (width, height, storage = false) => engine.createRenderTargetTexture({ width, height }, {
            type: Constants.TEXTURETYPE_HALF_FLOAT, format: Constants.TEXTUREFORMAT_RGBA,
            creationFlags: storage ? Constants.TEXTURE_CREATIONFLAG_STORAGE : 0,
            samplingMode: Constants.TEXTURE_BILINEAR_SAMPLINGMODE, generateMipMaps: false, generateDepthBuffer: false,
          })
          const lit = texture(w, h), previous = texture(width, height)
          const output = texture(width, height, true), ref = texture(width, height)
          const plane = new Float32Array(w * h), labels = new Uint8Array(w * h * 4)
          const near = .2, far = 1e5
          const damaged = 2 * width + Math.floor(width / 2)
          // The leading ship, a passing vehicle and a restless object carry
          // separate motion codes. Then foliage, banks, water and open sky.
          function fill(t, old, poisonFilter = false) {
            const { width: xN, height: yN } = t, pixels = new DataView(new ArrayBuffer(xN * yN * 8))
            for (let y = 0; y < yN; y++) for (let x = 0; x < xN; x++) {
              const i = x + y * xN
              const group = Math.floor(x / xN * 7)
              const kind = [9, 17 + 8 * Math.floor(y * bodies / yN), 249, 3, 1, 5, 0][group]
              const d = [4, 36, 16, 51, 977, 1800, 0][group] * (1 + .2 * y / yN)
              if (!old) {
                plane[i] = kind ? (1 - near / d) / (1 - near / far) : 1
                labels[4 * i + 3] = kind
              }
              const phase = x + y * 11 + Number(old)
              pixels.setFloat16(8 * i, .04 + .014 * (phase % 13), true)
              pixels.setFloat16(8 * i + 2, .31 + .015 * (phase % 7), true)
              pixels.setFloat16(8 * i + 4, phase % 57 === 0 ? 5 : .09 + .012 * (phase % 9), true)
              pixels.setFloat16(8 * i + 6, old ? kind === 9 ? -d : d : kind === 3 ? .92 : 1, true)
            }
            // Corrupt direct history loads on the stationary strip. Filtered
            // NaNs have no portable interpolation value, even at zero weight.
            if (old) {
              pixels.setFloat16(8 * damaged, NaN, true)
              pixels.setFloat16(8 * (damaged + 2) + 6, Infinity, true)
            }
            if (!old || poisonFilter) pixels.setFloat16(8 * (xN * 2 + 6), NaN, true)
            device.queue.writeTexture({ texture: t.texture._hardwareTexture.underlyingResource },
              pixels, { bytesPerRow: xN * 8 }, [xN, yN])
          }
          fill(lit, false)
          fill(previous, true)
          const depth = engine.createRawTexture(plane, w, h, Constants.TEXTUREFORMAT_R,
            false, false, 1, null, Constants.TEXTURETYPE_FLOAT)
          const meta = engine.createRawTexture(labels, w, h, Constants.TEXTUREFORMAT_RGBA,
            false, false, 1, null, Constants.TEXTURETYPE_UNSIGNED_BYTE)
          const field = values => new RawTexture(new Float32Array(values), 1, 1, Constants.TEXTUREFORMAT_RGBA,
            scene, false, false, 2, Constants.TEXTURETYPE_FLOAT)
          const lens = [.7, .4, -.4/w, .6/h]
          const projection = x => Matrix.FromArray([1/lens[0], 0, 0, 0, 0, 1/lens[1], 0, 0, x, 0, 0, -1, 0, 0, 0, 0])
          const clouds = { light: field([.1, .2, .3, .3]), away: field([.65, .12, .25, 1]), toScreen: projection(.001) }
          const transforms = new Float32Array(bodyLimit * 16)
          for (let i = 0; i < bodies; i++) transforms.set(projection(-.02 + i * .0015).m, 16 * i)
          const emission = texture(w, h)
          const f = { lit, depth, meta, emission: emission.texture, previous, output, near, far, lens, jitter: [.2, -.3],
            observer: Matrix.Identity(), siteBefore: projection(0), shipBefore: projection(.005), cabin: 2,
            transforms, bodies, age: 0, moving: false, gale: 12, planet: new Vector4(0, -6371280, 0, 280) }
          function raster() {
            engine.bindFramebuffer(ref)
            quad.setViewport()
            quad.applyEffectWrapper(control)
            engine.setDepthWrite(false)
            const e = control.effect
            e.setMatrix('observer', f.observer)
            e.setMatrix('siteBefore', f.siteBefore)
            e.setMatrix('shipBefore', f.shipBefore)
            e.setMatrices('bodyBefore', transforms)
            e.setFloat('bodies', f.bodies)
            e.setFloat4('lens', ...f.lens)
            e.setFloat2('clip', near, far)
            e.setFloat2('jitter', ...f.jitter)
            e.setFloat2('outputSize', width, height)
            e.setFloat2('full', w, h)
            e.setFloat('age', f.age)
            e.setFloat('moving', Number(f.moving))
            e.setFloat('gale', f.gale)
            e.setFloat('shipDepth', f.cabin)
            e.setFloat('cloudy', Number(!!f.clouds))
            e.setVector4('planet', f.planet)
            e.setMatrix('cloudView', clouds.toScreen)
            e.setTexture('cloudLight', clouds.light)
            e.setTexture('cloudAway', clouds.away)
            e._bindTexture('lit', lit.texture)
            e._bindTexture('past', previous.texture)
            e._bindTexture('emission', emission.texture)
            e._bindTexture('surfaceMeta', meta)
            e._bindTexture('depthMap', depth)
            quad.draw()
            engine.unBindFramebuffer(ref)
          }
          const compute = () => program.run(f)
          let first, firstCompute
          for (const age of [0, 4, 21]) {
            f.age = age
            f.moving = age > 10
            f.clouds = f.moving ? clouds : undefined
            engine.beginFrame()
            raster()
            compute()
            check.run(output, ref)
            engine.endFrame()
            const a = await read(ref.texture), b = await read(output.texture)
            first ??= a
            firstCompute ??= b
            if (age) for (const pixel of [damaged, damaged + 2]) {
              for (let i = 4 * pixel; i < 4 * pixel + 4; i++)
                if (a[i] !== first[i] || b[i] !== firstCompute[i]) throw Error('Used invalid direct history at ' + pixel)
            }
            let active = 0, invalid = 0, changed = 0, max = 0, sum = 0, tags = 0, maxDepth = 0
            for (let i = 0; i < a.length; i++) {
              if (!Number.isFinite(a[i]) || !Number.isFinite(b[i])) { invalid++; continue }
              const d = Math.abs(b[i] - a[i]) / Math.max(1, Math.abs(a[i]))
              if ((i & 3) === 3) {
                if (Math.sign(a[i]) !== Math.sign(b[i])) tags++
                maxDepth = Math.max(maxDepth, d)
              } else {
                if (a[i]) active++
                if (a[i] !== first[i]) changed++
                max = Math.max(max, d)
                sum += d * d
              }
            }
            let oracle = 0
            // Independently locate the closest valid source surface at
            // exact pixel centres, including the ties on a 3:2 upsample.
            if (age === 0) for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
              const cx = Math.floor((x + .5) * w / width), cy = Math.floor((y + .5) * h / height)
              let z = 1, front = 0
              for (let v = Math.max(0, cy - 1); v <= Math.min(h - 1, cy + 1); v++)
                for (let u = Math.max(0, cx - 1); u <= Math.min(w - 1, cx + 1); u++) {
                  if (v === 2 && u === 6) continue // nonfinite lit texel above
                  const i = v * w + u
                  if (plane[i] < z) { z = plane[i]; front = i }
                }
              const sign = labels[front * 4 + 3] === 9 ? -1 : 1
              const expected = z === 1 ? 0 : sign * near / (1 - z + z * near / far)
              const i = (y * width + x) * 4 + 3
              // RGBA16F stores can round in either direction. Measure in
              // units of the actual binary16 spacing for this depth.
              const step = expected === 0 ? 2 ** -24 : 2 ** (Math.floor(Math.log2(Math.abs(expected))) - 10)
              oracle = Math.max(oracle, Math.max(Math.abs(a[i] - expected), Math.abs(b[i] - expected)) / step)
            }
            // Also stress the moving ship with the original invalid pixel.
            // Its projection shifts by <0.37px, so the Catmull-Rom footprint
            // cannot reach beyond ±3 pixels. Require finite, bounded colour,
            // bit-exact tags and bit-exact containment on each implementation.
            let affected = 0
            if (age && !timing) {
              fill(previous, true, true)
              engine.beginFrame()
              raster()
              compute()
              engine.endFrame()
              for (const [clean, target] of [[a, ref], [b, output]]) {
                const stress = await read(target.texture)
                for (let i = 0; i < stress.length; i++) {
                  if (clean[i] === stress[i]) continue
                  const p = i >> 2
                  if ((i & 3) === 3 || !(stress[i] >= 0 && stress[i] <= 64) ||
                      Math.abs(p % width - 6) > 3 || Math.abs(Math.floor(p / width) - 2) > 3)
                    throw Error('Invalid filtered history escaped its footprint at ' + p)
                  affected++
                }
              }
              fill(previous, true)
            }
            temporal.push({ w, h, width, height, age, active, invalid, changed, tags, maxDepth, max, oracle, affected,
              rms: Math.sqrt(sum / (width * height * 3)) })
          }
          // Two cameras sharing a command buffer must not share the last
          // camera's uniforms. Compare the first result after both writes.
          const again = texture(width, height, true)
          engine.beginFrame()
          program.run({ ...f, output: again, age: 0, moving: false, clouds: undefined })
          compute()
          engine.endFrame()
          const early = await read(again.texture)
          const late = await read(output.texture)
          const different = early.some((value, i) => Math.abs(value - late[i]) > .01)
          if (!different || !early.every((value, i) => Math.abs(value - first[i]) < .001 * Math.max(1, Math.abs(first[i]))))
            throw Error('The second camera changed the first temporal resolve')
          again.dispose()
          if (timing) await measure(w + 'x' + h + ' temporal to ' + width + 'x' + height, compute, raster)
          for (const t of [lit, previous, output, ref, depth, meta, emission, clouds.light, clouds.away]) t.dispose()
        }
        await studyResolve(146, 84, 145, 83, false)
        await studyResolve(88, 54, 145, 83, false)
        // Exact 3:2 ties across partial workgroups. Give every body a
        // four-row stripe, including the final matrix in the uniform block.
        await studyResolve(96, 4 * bodyLimit, 144, 6 * bodyLimit, false, bodyLimit)
        if (bench) {
          await studyResolve(1280, 720, 1280, 720, true)
          await studyResolve(1280, 720, 1920, 1080, true)
        }
        for (const t of [check, program, control]) t.dispose()
      }
      quad.dispose()
      const surfaces = [], pipelines = [], edgeChange = []
      if (materials) {
        const { surfaceFixture, grounds, layers: flightLayers, studyLayers } = await import('/src/sandbox/light/substance.ts')
        for (const group of [flightLayers, studyLayers])
          if (Object.values(group).some((value, index) => value !== index)) throw Error('Port material slots must stay dense')
        // Count real compilations as libraries, sizes and planet seeds change.
        // Discard the interceptor before any timed work, including warm-up.
        const modules = new Set()
        function nativeLibrary(ground, size, mode) {
          const create = GPUDevice.prototype.createComputePipelineAsync
          GPUDevice.prototype.createComputePipelineAsync = function (descriptor) {
            if (descriptor.label?.startsWith('Surface ')) {
              const { entryPoint, module, constants } = descriptor.compute
              modules.add(module)
              pipelines.push([entryPoint, constants?.ground ?? null, modules.size])
            }
            return create.call(this, descriptor)
          }
          try { return surfaceFixture(window.fixture.scene, ground, size, mode) }
          finally { GPUDevice.prototype.createComputePipelineAsync = create }
        }
        async function studyMaterials(ground, size, timing, mode = 'all') {
          const name = size + 'x' + size + (ground ? ' ground' : mode === 'flight' ? ' flight port' : ' port') + ' layers'
          const n = ground ? grounds.length : Object.keys(mode === 'flight' ? flightLayers : studyLayers).length
          const levels = Math.log2(size) + 1
          const { rasterLibrary } = await import('/tests/surface-control-browser.mjs')
          const ref = rasterLibrary(window.fixture, ground, size, mode)
          const actual = nativeLibrary(ground, size, mode)
          for (const map of actual.maps)
            if (map.getInternalTexture()._hardwareTexture.underlyingResource.depthOrArrayLayers !== n)
              throw Error('Unexpected material array depth')
          // Keep the original hard switch as an independent art comparison
          // at shipping resolution. It never substitutes for the strict
          // pixel-by-pixel test of the two implementations of coverage.
          const changed = ground ? ['soil', 'sand', 'alpine'].map(name => grounds.indexOf(name)) : [studyLayers.gravel]
          const old = size === 1024 && rasterLibrary(window.fixture, ground, size, 'original')
          const until = performance.now() + 30000
          while (!ref.generator.ready() || !actual.generator.ready() || (old && !old.generator.ready())) {
            if (performance.now() > until) throw new Error('Material compiler timed out')
            await new Promise(done => setTimeout(done, 10))
          }
          function bake(set, partial = false) {
            // Single-row ends and an interior cut through a workgroup.
            const ends = partial ? [1, 37, size - 1, size] : [size]
            for (let i = 0; i < n; i++) {
              let from = 0
              for (const end of ends) {
                set.generator.draw(i, from, end - from, i === n - 1 && end === size)
                from = end
              }
            }
          }
          engine.beginFrame()
          bake(ref)
          bake(actual, size <= 128)
          if (old) for (const z of changed) old.generator.draw(z, 0, size, z === changed.at(-1))
          engine.endFrame()
          const layers = []
          for (let map = 0; map < 2; map++) {
            for (let z = 0; z < n; z++) {
              let max = 0, sum = 0, bytes = 0, delta = 0, empty = 0, energy = 0, varying = false
              let worst
              for (let level = 0; level < levels; level++) {
                const a = await read(ref.maps[map], { z, level })
                const b = await read(actual.maps[map], { z, level })
                if (a.length !== 4 * (size >> level) ** 2 || a.length !== b.length)
                  throw Error('Incomplete material readback at mip ' + level)
                if (old && changed.includes(z)) {
                  const source = await read(old.maps[map], { z, level })
                  if (source.length !== b.length || !source.some(Boolean)) throw Error('Missing original surface map')
                  const bias = [0, 0, 0, 0]
                  let sum = 0, square = 0, peak = 0, delta = 0
                  for (let i = 0; i < b.length; ++i) {
                    const d = b[i] - source[i]
                    bias[i & 3] += d
                    sum += Math.abs(d)
                    square += d * d
                    peak = Math.max(peak, Math.abs(d))
                    if (d) delta++
                  }
                  edgeChange.push({ ground, z, map, level, delta, bytes: b.length, max: peak, mean: sum / b.length,
                    rms: Math.sqrt(square / b.length), bias: bias.map(n => n * 4 / b.length) })
                }
                let active = 0
                for (let i = 0; i < a.length; i++) {
                  if (a[i]) active++
                  if (level === 0 && a[i] !== a[i & 3]) varying = true
                  if (level === 0) energy += a[i] * (1 + (i & 3))
                  const d = Math.abs(a[i] - b[i])
                  if (d > 1 && d > max) {
                    const pixel = i >>> 2, width = size >> level
                    worst = { ground, size, level, x: pixel % width, y: Math.floor(pixel / width),
                      reference: [...a.slice(pixel * 4, pixel * 4 + 4)], compute: [...b.slice(pixel * 4, pixel * 4 + 4)] }
                  }
                  max = Math.max(d, max)
                  if (d) delta++
                  sum += d * d
                }
                if (!active) empty++
                bytes += a.length
              }
              layers.push({ map, z, varying, empty, energy, bytes, delta, max, rms: Math.sqrt(sum / bytes), worst })
            }
          }
          surfaces.push({ name, ground, size, n, levels, layers })
          if (timing) await measure(name, () => bake(actual), () => bake(ref), 1)
          for (const set of [ref, actual, old].filter(Boolean)) {
            set.generator.dispose()
            set.maps.forEach(map => map.dispose())
          }
        }
        await studyMaterials(0, 128, materialTiming)
        await studyMaterials(17, 128, materialTiming)
        await studyMaterials(0, 64, false)
        await studyMaterials(0, 128, materialTiming, 'flight')
        await studyMaterials(homeGround, 128, false)
        if (full || bench) {
          await studyMaterials(0, 1024, bench)
          await studyMaterials(homeGround, 1024, bench)
        }
      }
      return { reports, last, glare, surfaces, pipelines, edgeChange, temporal, times, bindings }
    }, { bench, materials, full, materialTiming: timing, homeGround,
      resolve: process.argv.includes('--resolve') },
    { timeout: 240000 })
    t.diagnostic(JSON.stringify(report))
    const { wavelet, reused, bloom, stable, exposure, flip, resized } = report.bindings
    assert.equal(wavelet.groups, 3, 'both forward passes share one bind group')
    assert.equal(reused.groups ?? 0, 0)
    assert.equal(reused.uniformBytes, 96)
    assert.equal(bloom.groups, 10)
    assert.equal(bloom.dispatchWorkgroups, 10)
    assert.equal(stable.groups ?? 0, 0)
    assert.equal(stable.uniformBytes ?? 0, 0)
    assert.equal(exposure.uniformBytes, 16)
    assert.equal(flip.groups, 1, 'history swap only changes the first binding')
    assert.equal(resized.groups, 1, 'inner resolution only changes the first binding')
    assert.ok(flip.uniformBytes <= 272 && resized.uniformBytes <= 272)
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
    for (const item of report.temporal) {
      assert.equal(item.tags, 0)
      assert.equal(item.invalid, 0)
      assert.ok(item.oracle <= 1.001, JSON.stringify(item))
      assert.ok(item.active > item.width * item.height * 2)
      if (item.age) assert.ok(item.changed > item.width * item.height / 10, JSON.stringify(item))
      assert.ok(item.maxDepth < .001 && item.max < .001 && item.rms < .0001, JSON.stringify(item))
    }
    if (materials) {
      assert.deepEqual(report.pipelines, [['reduce', null, 1], ['paint', 0, 2], ['paint', 1, 2]],
        'one mip pipeline plus two specialisations of one paint module for the whole device')
      const cases = [[0, 128, 8], [17, 128, 7], [0, 64, 8], [0, 128, 7], [homeGround, 128, 7]]
      if (full || bench) {
        cases.push([0, 1024, 8], [homeGround, 1024, 7])
        assert.equal(report.edgeChange.length, 4 * 2 * 11, 'four original recipes, two maps at all eleven levels')
        assert.equal(report.edgeChange.filter(item => !item.level && !item.map && item.delta).length, 4,
          'all four independent hard-edge pigment references were exercised')
      }
      assert.deepEqual(report.surfaces.map(({ ground, size, n }) => [ground, size, n]), cases)
      assert.deepEqual(report.surfaces[3].layers.map(l => l.energy),
        report.surfaces[0].layers.filter(l => l.z < 7).map(l => l.energy), 'retained port materials keep their slots')
      if (timing) assert.ok(report.times.some(t => t.name === '128x128 flight port layers'))
      assert.notDeepEqual(report.surfaces[1].layers.map(l => l.energy), report.surfaces[4].layers.map(l => l.energy),
        'a second planet seed must change the material content')
      for (const size of [timing && 128, bench && 1024].filter(Boolean))
        for (const kind of ['port', 'ground'])
          assert.ok(report.times.some(t => t.name === size + 'x' + size + ' ' + kind + ' layers'))
    }
    for (const { n, layers } of report.surfaces) {
      assert.equal(layers.length, n * 2)
      assert.equal(new Set(layers.map(layer => layer.energy)).size, n * 2, 'different surfaces occupy different layers')
      for (const layer of layers) {
        assert.equal(layer.empty, 0, 'every mip in the reference was written')
        assert.ok(layer.varying, 'the reference contains material detail')
        assert.ok(layer.max <= 1 && layer.rms < .05, JSON.stringify(layer))
      }
    }
    for (const { name, recorded } of report.times) {
      const surface = report.surfaces.find(s => s.name === name)
      if (surface) {
        const { n, levels } = surface
        assert.equal(recorded.compute.beginComputePass, n)
        assert.equal(recorded.compute.dispatchWorkgroups, n * levels)
        assert.equal(recorded.raster.beginRenderPass, n + n * (levels - 1) * 2)
      } else {
        assert.equal(recorded.compute.beginComputePass, 1)
        assert.equal(recorded.compute.dispatchWorkgroups, recorded.raster.drawIndexed)
      }
      for (const path of Object.values(recorded)) {
        assert.equal(path.copyTextureToTexture ?? 0, 0)
        assert.equal(path.copyTextureToBuffer ?? 0, 0)
        assert.equal(path.copyBufferToTexture ?? 0, 0)
      }
    }
  })
