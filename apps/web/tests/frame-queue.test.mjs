import assert from 'node:assert/strict'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { renderFlight } from '../src/gpu/flight.ts'
import { frameQueue } from '../src/gpu/frameQueue.ts'

function browser() {
  const frames = new Map(), fences = []
  let id = 0, armed
  const host = {
    document: { hidden: false },
    requestAnimationFrame(cb) {
      frames.set(++id, cb)
      armed?.resolve()
      return id
    },
    cancelAnimationFrame(handle) { frames.delete(handle) },
  }
  const queue = {
    onSubmittedWorkDone() {
      const fence = Promise.withResolvers()
      fences.push(fence)
      return fence.promise
    },
  }
  return {
    host, frames, fences, queue,
    pulse(clock) {
      assert.equal(frames.size, 1)
      const [id, cb] = frames.entries().next().value
      frames.delete(id)
      cb(clock)
    },
    rearmed() { armed = Promise.withResolvers(); return armed.promise },
  }
}

function fixture(t) {
  const page = browser(), failures = [], draws = []
  let observer
  const engine = {
    maxFramesInFlight: 2, activeRenderLoops: [],
    getHostWindow: () => page.host,
    _device: { queue: page.queue },
    onEndFrameObservable: { add(cb) {
      observer = cb
      return { remove: () => { observer = undefined } }
    } },
  }
  const close = frameQueue(engine, reason => failures.push(reason))
  const owner = engine.customAnimationFrameRequester
  t.after(close)
  return {
    ...page, engine, owner, failures, draws, close,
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
  }
}

// Exercise Babylon's actual request, cancellation and end-frame sequence.
// The browser pulse and completion promises remain under test control.
test('a resumed flight reads the latest input, and replacement retires a held pulse',
  { timeout: 3000 }, async t => {
    const { host, frames, queue, pulse, fences, rearmed } = browser()
    const draws = [], errors = []
    let input = 'chase'
    function start() {
      const lost = Promise.withResolvers(), engine = new NullEngine()
      engine.maxFramesInFlight = 2
      engine.getHostWindow = () => host
      engine._device = Object.assign(new EventTarget(), { queue, lost: lost.promise })
      const stop = renderFlight(engine, () => draws.push(input), reason => errors.push(reason))
      t.after(() => {
        stop()
        delete engine.getHostWindow
        engine.dispose()
      })
      return lost
    }
    async function frame(clock) {
      const done = rearmed()
      pulse(clock)
      await done
    }
    const lost = start()
    await frame(1)
    await frame(2)
    pulse(3)
    assert.equal(frames.size, 0)
    input = 'orbit'
    fences[0].resolve()
    await fences[0].promise
    assert.deepEqual(draws, ['chase', 'chase', 'orbit'])

    pulse(4)
    host.document.hidden = true
    fences[1].resolve()
    await fences[1].promise
    assert.equal(draws.length, 3)
    host.document.hidden = false
    input = 'cockpit'
    await frame(5)
    pulse(6)
    assert.equal(frames.size, 0)
    lost.resolve()
    await lost.promise
    start()
    input = 'restored'
    fences[2].resolve()
    fences[3].resolve()
    await frame(7)
    assert.deepEqual(draws, ['chase', 'chase', 'orbit', 'cockpit', 'restored'])
    assert.equal(fences.length, 5)
    assert.equal(frames.size, 1)
    assert.deepEqual(errors, [])
  })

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
