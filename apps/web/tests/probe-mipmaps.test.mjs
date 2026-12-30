// node tests/probe-mipmaps.test.mjs --gpu [--bench] [--mrt]
import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu'))
  test('hidden probe draws hold all mips until a complete cube matches Babylon on every face and channel', async t => {
    const reports = await withGPU(async ({ bench, mrt }) => {
      const { engine, scene, device, read, FreeCamera, Vector3, EffectRenderer, EffectWrapper } = window.fixture
      const { observationProbe } = await import('/src/sandbox/view/observation.ts')
      const { probeFilter, faceFilter } = await import('/src/sandbox/view/probeLevels.ts')
      const wide = device.limits.maxColorAttachments >= 6 && device.limits.maxColorAttachmentBytesPerSample >= 48
      const narrow = wide ? await faceFilter(device, 3) : await probeFilter(device)
      scene.useRightHandedSystem = true
      scene.activeCamera = new FreeCamera('observer', Vector3.Zero(), scene)
      const quad = new EffectRenderer(engine)
      let face = 0, epoch = 0, mask = 0
      const paint = new EffectWrapper({
        engine, name: 'Probe orientation', shaderLanguage: window.fixture.ShaderLanguage.WGSL, uniformNames: ['stamp'],
        fragmentShader: `
          varying vUV: vec2f;
          uniform stamp: vec2f;
          @fragment
          fn main(input: FragmentInputs) -> FragmentOutputs {
            fragmentOutputs.color = vec4f(fract(input.vUV * vec2f(7., 11.)), uniforms.stamp);
          }`,
      })
      paint.onApplyObservable.add(() => paint.effect.setFloat2('stamp', (face + 1) / 8, epoch / 8))
      await paint.effect.whenCompiledAsync()
      function attach(rtt) {
        rtt.renderList = []
        rtt.onBeforeRenderObservable.add(index => { face = index })
        rtt.onClearObservable.add(() => {
          if (!(mask & (1 << face))) return
          engine.clear(scene.clearColor, true, true, false)
          quad.render(paint)
        })
      }
      async function study(size) {
        const candidate = observationProbe(scene, size)
        const reference = new candidate.probe.constructor('Single target', size, scene, true, false, false)
        const stock = reference.cubeTexture, flight = candidate.rtt
        await probeFilter(device)
        const passes = Math.log2(size) * (wide ? 1 : 2)
        // --mrt times the additional benefit after both probes already
        // postpone filtering until the third pair. Pixel checks always
        // use the full, untouched six-face Babylon result as their oracle.
        let defer = false
        if (mrt) {
          const texture = stock.getInternalTexture()
          stock.onAfterRenderObservable.add(i => {
            if (i === 5 && defer) texture.generateMipMaps = false
          })
          stock.onAfterUnbindObservable.add(() => { texture.generateMipMaps = true })
        }
        attach(stock)
        attach(flight)
        let bytes = 0, changed = 0, held = 0, refreshed = 0
        const levels = Math.log2(size) + 1
        const snapshot = target => Promise.all(Array.from({ length: 6 * levels },
          (_, i) => read(target, { z: i % 6, level: Math.floor(i / 6) })))
        function draw(target, bits, stamp, pending, trial) {
          mask = bits
          epoch = stamp
          if (target === flight) {
            candidate.field.pending = pending
            candidate.field.trial = trial ? paint : undefined
          } else {
            defer = pending
          }
          target.render()
          if (target === flight && candidate.field.mipPasses !== (pending || trial ? 0 : passes))
            throw Error('Unexpected mip pass count ' + candidate.field.mipPasses)
          if (!target.getInternalTexture().generateMipMaps) throw Error('Probe left mip generation disabled')
        }
        // Full capture, a one-off terrain rehearsal, a fresh cube, a complete
        // paired cycle and an aborted cycle replaced by a teleport.
        let published
        for (const [bits, stamp, pending = false, trial = false] of [
          [63, 1], [63, 2, false, true], [63, 3], [3, 4, true], [48, 5, true], [12, 6], [3, 7, true], [63, 0],
        ]) {
          draw(stock, bits, stamp, false, false)
          draw(flight, bits, stamp, pending, trial)
          const [before, after] = await Promise.all([snapshot(stock), snapshot(flight)])
          for (let i = 0; i < before.length; i++) {
            const base = i < 6
            const old = !base && (pending || trial)
            const expected = old ? published[i] : before[i]
            if (base && bits & (1 << i)) {
              if (Math.abs(before[i][2] - (i + 1) * 255 / 8) > 1 || Math.abs(before[i][3] - stamp * 255 / 8) > 1)
                throw Error('Missing test pattern for face ' + i + ' during capture ' + stamp)
              if (before[i][0] === before[i][(size-1)*4] || before[i][1] === before[i][(size-1)*size*4+1])
                throw Error('Probe pattern must vary along both axes')
            }
            for (let j = 0; j < expected.length; j++) {
              if (expected[j] !== after[i][j]) changed++
              if (old && expected[j] !== before[i][j]) held++
              if (!base && !old && published && published[i][j] !== before[i][j]) refreshed++
            }
            bytes += expected.length
          }
          if (!pending && !trial) published = before
        }
        // Exercise the smaller attachment budget on a wide adapter, too.
        // The stale lower levels on flight make a missing write observable.
        draw(stock, 63, 7, false, false)
        draw(flight, 63, 7, true, false)
        const cube = flight.getInternalTexture()._hardwareTexture.underlyingResource
        if (narrow(cube, engine._renderEncoder) !== 2 * Math.log2(size)) throw Error('Three-face pass count')
        const [full, triples] = await Promise.all([snapshot(stock), snapshot(flight)])
        if (full.some((map, i) => map.some((byte, j) => byte !== triples[i][j])))
          throw Error('Three-face group changed the reflection')
        const pairs = []
        if (bench) {
          const cycles = 6
          async function measure(target) {
            const start = performance.now()
            for (let i = 0; i < cycles; i++) {
              for (const bits of [3, 48, 12]) {
                draw(target, bits, i + 1, bits !== 12, false)
                engine.flushFramebuffer()
              }
            }
            const submitted = performance.now()
            await device.queue.onSubmittedWorkDone()
            return { submitMs: (submitted - start) / cycles, totalMs: (performance.now() - start) / cycles }
          }
          for (let i = -2; i < 8; i++) {
            const pair = {}
            for (const target of i % 2 ? [flight, stock] : [stock, flight])
              pair[target === stock ? 'stock' : 'flight'] = await measure(target)
            if (i >= 0) pairs.push(pair)
          }
        }
        candidate.probe.dispose()
        reference.dispose()
        return { size, bytes, changed, held, refreshed, pairs, passes }
      }
      const report = [await study(64), await study(128)]
      paint.dispose()
      quad.dispose()
      return report
    }, { bench: process.argv.includes('--bench'), mrt: process.argv.includes('--mrt') })
    for (const { size, bytes, changed, held, refreshed, pairs, passes } of reports) {
      t.diagnostic(JSON.stringify({ size, bytes, changed, held, refreshed, passes }))
      assert.equal(bytes, 8 * 6 * 4 * (4 * size ** 2 - 1) / 3)
      assert.equal(changed, 0)
      assert.ok(held > 0 && refreshed > 0)
      if (pairs.length) for (const field of ['submitMs', 'totalMs']) {
        const sorted = method => pairs.map(p => p[method][field]).sort((a, b) => a - b)
        const median = a => (a[3] + a[4]) / 2
        t.diagnostic(JSON.stringify({ size, field, stock: median(sorted('stock')), flight: median(sorted('flight')),
          wins: pairs.filter(p => p.flight[field] < p.stock[field]).length, pairs: pairs.length }))
      }
    }
  })
