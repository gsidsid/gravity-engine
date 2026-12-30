import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { moduleControl, trackModules } from '../scripts/module-control.mjs'

test('only exact translated stages of this device can share a GPU module', async t => {
  const previous = globalThis.__telemetry
  globalThis.__telemetry = {}
  t.after(() => { if (previous) globalThis.__telemetry = previous
    else delete globalThis.__telemetry })
  const create = reuse => {
    const device = { createShaderModule: () => ({ getCompilationInfo: async () => [] }) }
    const worker = { postMessage() {}, addEventListener(_, receive) { this.receive = receive } }
    trackModules(device, worker, reuse)
    const job = (id, source, code) => {
      worker.postMessage({ id, source, stage: 'fragment' })
      worker.receive({ data: { id, code } })
    }
    const make = (code, options) => device.createShaderModule({ label: 'fragment', code, ...options })
    return { job, make, trace: globalThis.__telemetry.moduleControl }
  }
  const a = create(true), b = create(false)
  for (const { job, make, trace } of [a, b]) {
    job(1, 'one', 'alpha')
    job(2, 'two', 'alpha')
    job(3, 'two', 'bravo')
    const original = make('alpha')
    const second = make('alpha')
    assert.equal(original === second, trace.reuse)
    await original.getCompilationInfo()
    assert.ok(trace.modules[0].checked >= trace.modules[0].created)
    assert.notEqual(original, make('bravo'), 'same length')
    assert.notEqual(original, make('alpha', { compilationHints: [] }))
    assert.notEqual(original, make('alpha', { label: 'vertex' }))
    assert.deepEqual(trace.modules.map(m => m.first), [1, 1, 3])
    assert.deepEqual(trace.jobs.map(j => j.source), [1, 2, 2])
    assert.deepEqual(trace.jobs.map(j => j.output), [1, 1, 3])
    assert.ok(!JSON.stringify(trace).includes('alpha'))
  }
  assert.notEqual(a.make('alpha'), create(true).make('alpha'), 'device replacement')
})

test('module control only hooks the dedicated material worker and fails closed if it moves', () => {
  const id = '/src/gpu/shader.ts', source = readFileSync(new URL('..' + id, import.meta.url), 'utf8')
  for (const mode of ['audit', 'reuse']) {
    const variant = moduleControl(mode), code = variant.transform(source, id)
    assert.ok(code.includes(')(device, worker, ' + (mode === 'reuse') + ')'))
    assert.equal(variant.transform(source, '/src/gpu/other.ts'), undefined)
    assert.throws(() => variant.transform('', id))
    assert.throws(() => variant.generateBundle({}, {}))
    variant.generateBundle({}, { flight: { code } })
  }
})
