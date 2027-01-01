import assert from 'node:assert/strict'
import test from 'node:test'
import { pacingSummary, pacingTimer } from '../scripts/flight-pacing.mjs'

function fixture() {
  const ticks = [
    { at: 15, clock: 14, pending: 2, limit: 2, hidden: false },
    { at: 29, clock: 27, pending: 1, limit: 2, hidden: false },
    { at: 56, clock: 54, pending: 1, limit: 2, hidden: true },
    { at: 64, clock: 62, pending: 0, limit: 2, hidden: false },
  ]
  const frames = [
    { at: -1, frame: 0, pacing: { end: 10, completed: 54 } },
    { at: 0, frame: 1, zoomLeg: 0, frameBeganMs: 32, ms: 39, submittedAt: 40,
      pacing: { tick: 1, begin: 30, end: 42, completed: 61 } },
    { at: 1, frame: 2, zoomLeg: 1, frameBeganMs: 66, ms: 78, submittedAt: 77,
      pacing: { tick: 3, begin: 65, end: 80, completed: 102 } },
  ]
  return { frames, ticks }
}

test('charging skipped callbacks and the entire encoder tail preserves elapsed flight time', () => {
  const { frames, ticks } = fixture()
  const r = pacingSummary(frames, ticks)
  assert.equal(r.frames, 2)
  assert.equal(r.skipped, 2)
  assert.equal(r.fullWhenSkipped, 1)
  assert.equal(r.hiddenTicks, 1)
  assert.equal(r.zoom[0].ms.beforeView.mean, 2)
  assert.equal(r.zoom[0].ms.submitFromViewEnd.mean, 1)
  assert.equal(r.zoom[1].ms.submitFromViewEnd.mean, -1)
  assert.equal(r.zoom[1].fullWhenSkipped, 0)
  assert.equal(r.ms.period.mean, 35)
  assert.equal(r.ms.queueFull.n, 1)
  assert.equal(r.ms.queueFull.mean, 12)
  assert.equal(r.ms.afterReady.mean, 11)
  assert.equal(r.ms.beginToCallback.mean, 34)
  assert.equal(r.ms.submitToCallback.mean, 23)
  assert.equal(r.ms.gap.mean + r.ms.beforeView.mean + r.ms.view.mean + r.ms.tail.mean, r.ms.period.mean)
  assert.equal(r.ms.taskInGap, undefined)
})

test('renderer task occupancy merges nested tasks, clips boundaries and ignores other threads', () => {
  const { frames, ticks } = fixture()
  const task = (a, b, tid = 2, pid = 1) => ({ name: 'RunTask', ph: 'X', pid, tid,
    ts: 1_000_000 + a * 1000, dur: (b - a) * 1000 })
  const trace = { start: 3, events: [
    { name: 'flight-pacing-origin', pid: 1, tid: 2, ts: 1_003_000 },
    task(13, 15), task(3, 14), task(12, 13), task(21, 60), task(63, 100),
    task(0, 100, 9), task(0, 100, 2, 9),
    { name: 'DrawFrame', pid: 1, tid: 9, ts: 1_044_000 },
    { name: 'DrawFrame', pid: 1, tid: 9, ts: 1_023_000 },
    { name: 'DrawFrame', pid: 8, tid: 9, ts: 1_045_000 },
    { name: 'DrawFrame', pid: 1, tid: 9, ts: 1_000_000 },
  ] }
  const r = pacingSummary(frames, ticks, trace)
  assert.equal(r.rendererEvents.DrawFrame, 2)
  assert.equal(r.rendererDrawIntervalsMs.mean, 21)
  assert.equal(r.zoom[0].ms.taskInGap.mean, 14)
  assert.equal(r.zoom[1].ms.taskInGap.mean, 20)
  assert.equal(r.zoom[1].ms.outsideTasks.mean, 3)
  assert.equal(r.ms.taskInGap.mean + r.ms.outsideTasks.mean, r.ms.gap.mean)
  assert.throws(() => pacingSummary(frames, ticks, { events: [] }), /pacing trace clock/)
})

test('missing submissions and two frames claimed against the same refresh invalidate the probe', () => {
  const { frames, ticks } = fixture()
  frames[2].pacing.tick = 1
  assert.throws(() => pacingSummary(frames, ticks), /Unmatched/)
  frames[2].pacing.tick = 3
  frames[1].pacing.failed = true
  assert.throws(() => pacingSummary(frames, ticks), /Unmatched/)
  delete frames[1].pacing.failed
  delete frames[1].submittedAt
  assert.throws(() => pacingSummary(frames, ticks), /Unmatched/)
})

test('the observation-only timer restores the original queue cap, requester and completion hook', async t => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document')
  Object.defineProperty(globalThis, 'document', { value: { hidden: false }, configurable: true })
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'document', previous)
    else delete globalThis.document
  })
  function observable() {
    const calls = new Set()
    return {
      calls,
      add(f) { calls.add(f); return { remove: () => calls.delete(f) } },
      addOnce(f) { const once = this.add(() => { once.remove(); f() }) },
      fire() { for (const f of calls) f() },
    }
  }
  const begin = observable(), end = observable(), info = {}
  let fences = 0, callback
  const done = () => { fences++; return Promise.resolve() }
  const gpu = { onSubmittedWorkDone: done }
  const owner = { framesInFlight: 1, maxFramesInFlight: 2,
    requestAnimationFrame(f) { callback = f; return 3 }, cancelAnimationFrame() {} }
  const engine = { _device: { queue: gpu }, maxFramesInFlight: 0, customAnimationFrameRequester: owner,
    onBeginFrameObservable: begin, onEndFrameObservable: end }
  const timer = pacingTimer(engine, info, 3)
  assert.equal(owner.maxFramesInFlight, 3)
  assert.equal(engine.maxFramesInFlight, 0)
  assert.equal(info.queueOwner, 'flight')
  assert.equal(callback, undefined)
  const frame = {}
  let closed
  engine.customAnimationFrameRequester.requestAnimationFrame(clock => {
    assert.equal(clock, 12)
    begin.fire()
    timer.begin()
    timer.end(frame)
    owner.framesInFlight++
    closed = timer.close()
    gpu.onSubmittedWorkDone()
    end.fire()
  })
  callback(12)
  await closed
  assert.equal(engine.customAnimationFrameRequester, owner)
  assert.equal(fences, 1)
  assert.equal(gpu.onSubmittedWorkDone, done)
  assert.equal(owner.maxFramesInFlight, 2)
  assert.ok(frame.pacing.completed >= frame.pacing.end)
  assert.ok(info.ticks[0].returned >= frame.pacing.end)
  assert.equal(info.ticks[0].pending, 1)
  assert.equal(frame.pacing.inFlight, 2)
  assert.equal(begin.calls.size + end.calls.size, 0)
})
