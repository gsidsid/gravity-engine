import assert from 'node:assert/strict'
import test from 'node:test'
import { renderFlight } from '../src/gpu/flight.ts'

function scene(draw = () => {}) {
  const { promise, resolve } = Promise.withResolvers()
  const work = Promise.withResolvers()
  const device = Object.assign(new EventTarget(), { lost: promise, queue: { onSubmittedWorkDone: () => work.promise } })
  const errors = []
  let tick, effect, dispose, end
  const stop = renderFlight({
    _device: device,
    activeRenderLoops: [],
    maxFramesInFlight: 2,
    getHostWindow: () => ({}),
    onEndFrameObservable: { add(cb) { end = cb; return { remove() { end = null } } } },
    onEffectErrorObservable: {
      add(cb) { return effect = cb },
      remove(cb) { assert.equal(cb, effect); effect = null },
    },
    onDisposeObservable: { addOnce(cb) { dispose = cb } },
    runRenderLoop(cb) { tick = cb },
    stopRenderLoop(cb) { assert.equal(cb, tick); tick = null },
  }, draw, message => errors.push(message))
  return {
    stop, device, errors, dispose, lose: async () => { resolve(); await promise },
    get frame() { return tick },
    submit() { end() },
    async reject() {
      work.reject(new Error('frame queue failed'))
      await assert.rejects(work.promise, /frame queue failed/)
    },
    report(done, ready, disposed = false) {
      effect?.({ effect: { isDisposed: disposed, allFallbacksProcessed: () => done, isReady: () => ready },
        errors: 'material rejected' })
    },
  }
}

test('a rejected flush faults only its own live flight, including across device replacement', async () => {
  const old = scene()
  old.submit()
  await old.lose()
  const current = scene()
  await old.reject()
  assert.deepEqual(old.errors, [])
  assert.equal(typeof current.frame, 'function')
  current.submit()
  await current.reject()
  assert.equal(current.frame, null)
  assert.deepEqual(current.errors, ['frame queue failed'])
})

test('a terminal material error ends preparation once, preserving a still-usable effect', () => {
  const s = scene()
  s.report(false, false)
  s.report(true, true)
  s.report(true, false, true)
  assert.equal(typeof s.frame, 'function')
  s.report(true, false)
  assert.equal(s.frame, null)
  s.report(true, false)
  s.dispose()
  assert.deepEqual(s.errors, ['material rejected'])
})

test('a rejected compute pipeline or invalid command stops the current loop', () => {
  const failed = scene(() => { throw Error('compute rejected') })
  const late = failed.frame
  late()
  late()
  assert.equal(failed.frame, null)
  assert.deepEqual(failed.errors, ['compute rejected'])
  const s = scene()
  s.device.dispatchEvent(Object.assign(new Event('uncapturederror'), { error: { message: 'bad command' } }))
  assert.equal(s.frame, null)
  assert.deepEqual(s.errors, ['bad command'])
})

test('loss and disposal silence old callbacks without reporting a flight fault', async () => {
  for (const end of ['dispose','lose','stop']) {
    const s = scene(() => { throw Error('late callback') })
    const late = s.frame
    await s[end]()
    late()
    s.report(true, false)
    s.device.dispatchEvent(new Event('uncapturederror'))
    s.stop()
    assert.equal(s.frame, null)
    assert.deepEqual(s.errors, [])
  }
})
