// node tests/probe-mipmaps.test.mjs --gpu [--bench] [--mrt]
import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu'))
  test('hidden probe draws hold all mips until a complete cube matches Babylon on every face and channel', async t => {
    const reports = await withGPU(async ({ bench, mrt }) => {
      const { engine, scene, device, read, FreeCamera, Vector3, EffectRenderer, EffectWrapper } = window.fixture
      const { observationProbe } = await import('/src/sandbox/view/observation.ts')
      const { together } = mrt ? await import('/tests/probe-levels.mjs') : {}
      scene.useRightHandedSystem = true
      scene.activeCamera = new FreeCamera('observer', Vector3.Zero(), scene)
      const quad = new EffectRenderer(engine)
      let face = 0, epoch = 0, mask = 0
      const paint = new EffectWrapper({
        engine, name: 'Probe orientation', uniformNames: ['stamp'],
        fragmentShader: `
          precision highp float;
          varying vec2 vUV;
          uniform vec2 stamp;
          layout(location=0) out vec4 color;
          void main() {
            color = vec4(fract(vUV * vec2(7., 11.)), stamp);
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
        const reference = mrt ? observationProbe(scene, size).probe :
          new candidate.probe.constructor('Single target', size, scene, true, false, false)
        const stock = reference.cubeTexture, flight = candidate.rtt
        const passes = together?.(engine, flight)
        attach(stock)
        attach(flight)
        let bytes = 0, changed = 0, held = 0, refreshed = 0
        const levels = Math.log2(size) + 1
        const snapshot = target => Promise.all(Array.from({ length: 6 * levels },
          (_, i) => read(target, { z: i % 6, level: Math.floor(i / 6) })))
        function draw(target, bits, stamp, pending, trial) {
          mask = bits
          epoch = stamp
          if (target === flight || mrt) {
            target.metadata.observation.pending = pending
            target.metadata.observation.trial = trial ? paint : undefined
          }
          target.render()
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
