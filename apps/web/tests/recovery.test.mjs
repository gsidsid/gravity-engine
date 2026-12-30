import assert from 'node:assert/strict'
import { setImmediate } from 'node:timers/promises'
import test from 'node:test'
import { recoverGraphics } from '../src/sandbox/view/recovery.ts'

test('unavailable adapters back off, including a device race after a successful probe', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  let probes = 0, opens = 0
  const engine = { dispose: assert.fail }
  const replacement = recoverGraphics(new AbortController().signal, async () => {
    if (++opens === 1) throw 'Could not retrieve a WebGPU adapter (adapter is null or undefined).'
    return engine
  }, async () => ++probes > 1 ? {} : null)
  await setImmediate()
  assert.deepEqual([probes, opens], [1, 0])
  t.mock.timers.tick(100)
  await setImmediate()
  assert.deepEqual([probes, opens], [2, 1])
  t.mock.timers.tick(250)
  assert.equal(await replacement, engine)
  assert.deepEqual([probes, opens], [3, 2])
})

test('a missing or stalled adapter has a bounded wait and cannot start a device later', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  let probes = 0, opens = 0
  const signal = new AbortController().signal
  const open = () => { opens++; return Promise.resolve({ dispose: assert.fail }) }
  const unavailable = assert.rejects(recoverGraphics(signal, open, async () => {
    probes++
    return null
  }), /WebGPU adapter is still unavailable/)
  for (let i = 0; i < 20; i++) {
    await setImmediate()
    t.mock.timers.tick(500)
  }
  await unavailable
  assert.ok(probes > 1 && probes < 12)
  const late = Promise.withResolvers()
  const stalled = assert.rejects(recoverGraphics(signal, open, () => late.promise), /WebGPU adapter is still unavailable/)
  t.mock.timers.tick(10_000)
  await stalled
  late.resolve({})
  await setImmediate()
  assert.equal(opens, 0)
})

test('timeouts, shader errors and rejected probes are reported without repeated device creation', async () => {
  for (const stage of ['probe', 'compile', 'timeout']) {
    const fault = new Error(stage === 'timeout' ? 'WebGPU did not start within 30 seconds' : stage)
    let probes = 0, opens = 0
    await assert.rejects(recoverGraphics(new AbortController().signal, async () => {
      opens++
      throw fault
    }, async () => {
      probes++
      if (stage === 'probe') throw fault
      return {}
    }), e => e === fault)
    assert.equal(probes, 1)
    assert.equal(opens, stage === 'probe' ? 0 : 1)
  }
})

test('unmount cancels retry, adapter wait and startup, disposing any late replacement', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  for (const stage of ['before', 'adapter', 'backoff', 'device']) {
    const lifetime = new AbortController(), gate = Promise.withResolvers()
    let probes = 0, opens = 0, disposed = 0
    if (stage === 'before') lifetime.abort()
    const result = assert.rejects(recoverGraphics(lifetime.signal, async () => {
      opens++
      await gate.promise
      return { dispose() { disposed++ } }
    }, async () => {
      probes++
      if (stage === 'adapter') await gate.promise
      return stage === 'backoff' ? null : {}
    }), { name: 'AbortError' })
    await setImmediate()
    lifetime.abort()
    await result
    gate.resolve()
    t.mock.timers.tick(20_000)
    await setImmediate()
    assert.equal(probes, stage === 'before' ? 0 : 1)
    assert.equal(opens, stage === 'device' ? 1 : 0)
    assert.equal(disposed, opens)
  }
})

test('the device is released once if unmount races the handoff microtask', async () => {
  const lifetime = new AbortController(), device = Promise.withResolvers()
  let disposed = 0
  const result = recoverGraphics(lifetime.signal, () => device.promise, async () => ({}))
  await setImmediate()
  device.resolve({ dispose() { disposed++ } })
  queueMicrotask(() => lifetime.abort())
  await assert.rejects(result, { name: 'AbortError' })
  assert.equal(disposed, 1)
})
