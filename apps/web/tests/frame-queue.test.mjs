import assert from 'node:assert/strict'
import test from 'node:test'
import { frameQueue } from '../src/gpu/frameQueue.ts'

function fixture(t) {
  const frames = new Map(), fences = [], failures = [], draws = []
  let id = 0, observer, armed
  const host = {
    document: { hidden: false },
    requestAnimationFrame(cb) {
      frames.set(++id, cb)
      armed?.resolve()
      return id
    },
    cancelAnimationFrame(handle) { frames.delete(handle) },
  }
  const engine = {
    maxFramesInFlight: 2, activeRenderLoops: [],
    getHostWindow: () => host,
    _device: { queue: { onSubmittedWorkDone() {
      const fence = Promise.withResolvers()
      fences.push(fence)
      return fence.promise
    } } },
    onEndFrameObservable: { add(cb) {
      observer = cb
      return { remove: () => { observer = undefined } }
    } },
  }
  const close = frameQueue(engine, reason => failures.push(reason))
  const owner = engine.customAnimationFrameRequester
  t.after(close)
  return {
    host, engine, owner, frames, fences, failures, draws, close,
    request() {
      const result = Promise.withResolvers()
      const { requestAnimationFrame } = owner
      const id = requestAnimationFrame(clock => {
        draws.push(clock)
        observer()
        result.resolve()
      })
      return { id, done: result.promise }
    },
    pulse(clock) {
      assert.equal(frames.size, 1)
      const [id, cb] = frames.entries().next().value
      frames.delete(id)
      cb(clock)
    },
    rearmed() { armed = Promise.withResolvers(); return armed.promise },
  }
}

test('one post-paint request per pulse and exactly one fence per submitted frame', { timeout: 3000 }, async t => {
  const { engine, owner, frames, pulse, request, draws, fences, close } = fixture(t)
  assert.equal(engine.maxFramesInFlight, 0)
  assert.equal(owner.maxFramesInFlight, 2)
  const first = request()
  assert.throws(request, /concurrent/)
  pulse(1)
  assert.deepEqual(draws, [])
  await first.done
  const second = request()
  pulse(2)
  await second.done
  const third = request()
  pulse(3)
  assert.equal(frames.size, 0)
  assert.equal(owner.framesInFlight, 2)
  assert.equal(fences.length, 2)
  fences[0].resolve()
  await third.done
  assert.deepEqual(draws, [1, 2, 3])
  assert.equal(owner.framesInFlight, 2)
  assert.equal(fences.length, 3)
  // A ready frame after a deferred one cannot overwrite it in this paint.
  fences[1].resolve()
  await fences[1].promise
  const fourth = request()
  pulse(4)
  assert.deepEqual(draws, [1, 2, 3])
  await fourth.done
  assert.deepEqual(draws, [1, 2, 3, 4])
  close()
  assert.equal(engine.maxFramesInFlight, 2)
  assert.equal(engine.customAnimationFrameRequester, null)
})

test('hide between pulse and draw waits for a fresh pulse, stale posts cannot consume a newer one',
  { timeout: 3000 }, async t => {
    const { request, host, pulse, owner, draws, rearmed, frames } = fixture(t)
    const stale = request()
    pulse(5)
    owner.cancelAnimationFrame(stale.id)
    const active = request()
    pulse(6)
    host.document.hidden = true
    await rearmed()
    assert.equal(frames.size, 1)
    assert.deepEqual(draws, [])
    host.document.hidden = false
    pulse(7)
    await active.done
    assert.deepEqual(draws, [7])
    owner.cancelAnimationFrame(request().id)
    assert.equal(frames.size, 0)
  })

test('cancellation, device teardown and rejected queue work never wake a retired request',
  { timeout: 3000 }, async t => {
    const { request, pulse, fences, failures, close, owner, draws } = fixture(t)
    for (let i = 0; i < 2; i++) {
      const draw = request()
      pulse(i)
      await draw.done
    }
    const held = request()
    pulse(3)
    owner.cancelAnimationFrame(held.id)
    const error = new Error('submission failed')
    fences[0].reject(error)
    await assert.rejects(fences[0].promise, /submission failed/)
    assert.deepEqual(failures, [error])
    close()
    fences[1].resolve()
    await fences[1].promise
    assert.deepEqual(draws, [0, 1])
  })
