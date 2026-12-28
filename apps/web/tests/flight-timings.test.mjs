import test from 'node:test'
import assert from 'node:assert/strict'
import { flightTimings, timingSummary } from '../scripts/flight-timings.mjs'

const names = ['update', 'opaque', 'trace', 'denoise', 'shade', 'transparent', 'resolve', 'finish']
function draw(clock, frame) {
  clock.begin()
  for (const name of names.slice(1)) clock.mark(name)
  clock.end(frame)
}

test('one GPU query per draw, with delayed results attached only to the sampled region', () => {
  const pending = [], frames = []
  let start, time = 0, calls = 2500
  const clock = flightTimings({
    begin() {
      assert.equal(start, undefined)
      start = time
    },
    end(sample) {
      assert.ok(start !== undefined)
      pending.push({ sample, elapsed: time - start })
      start = undefined
    },
  }, { now: () => ++time, draws: () => calls += 3 })
  for (let i = 0; i < 18; i++) {
    const frame = { at: i, ms: 20 * i + 16, frameBeganMs: 20 * i, outputWidth: 1920, output: 1080, width: 1280, internalHeight: 720 }
    draw(clock, frame)
    assert.equal(start, undefined)
    frames.push(frame)
    assert.equal(pending.length, frames.length)
  }
  assert.equal(timingSummary(frames).gpu.p50Ms, null)
  for (const { sample, elapsed } of pending) sample.gpuMs = elapsed
  const result = timingSummary([{ at: -1, gpuMs: 500 }, ...frames])
  assert.deepEqual(result.gpu, { samples: 2, p50Ms: 16, p95Ms: 16 })
  assert.deepEqual(result.output, ['1920x1080'])
  assert.deepEqual(result.internal, ['1280x720'])
  for (const [i, name] of names.entries()) {
    assert.equal(frames[i + 1].gpuMs, undefined)
    assert.equal(frames[i + 1].stages[name].gpuMs, 2)
    assert.deepEqual(result.stages[name].gpu, { samples: 2, p50Ms: 2, p95Ms: 2 })
    assert.deepEqual(result.stages[name].wall, { samples: 18, p50Ms: 1, p95Ms: 1 })
    assert.deepEqual(result.stages[name].draws, { samples: 18, p50: 3, p95: 3 })
  }
})

test('unsupported GPU timers still report wall time and omit incomplete draws', () => {
  const clock = flightTimings(undefined)
  const frame = { at: 1 }
  clock.mark('opaque') // preflight
  clock.begin()
  clock.mark('opaque')
  clock.end(frame)
  assert.equal(frame.stages, undefined)
  const good = { at: 2 }
  draw(clock, good)
  const summary = timingSummary([frame,good])
  assert.equal(summary.incomplete, 1)
  assert.equal(summary.stages.resolve.wall.samples, 1)
  assert.deepEqual(summary.stages.resolve.gpu, { samples: 0, p50Ms: null, p95Ms: null })
  clock.close()
})

test('a missing fixture or changed pass order cannot silently report wrong costs', () => {
  const clock = flightTimings(undefined)
  clock.begin()
  assert.throws(() => clock.end({}), /--timings/)
  clock.begin()
  assert.throws(() => clock.mark('shade'), /Unexpected flight stage/)
})

test('pair gaps with the right submissions, including the first interval after warmup', () => {
  const t = timingSummary([
    { at: -1, ms: 10 },
    { at: 0, ms: 110, frameBeganMs: 90, stages: { opaque: {wallMs: 15}, finish: {wallMs: 5} } },
    { at: 1, ms: 190, frameBeganMs: 115 },
  ])
  assert.deepEqual(t.gap, { samples: 2, p50Ms: 5, p95Ms: 80 })
  assert.deepEqual(t.worst, { at: 0, intervalMs: 100, gapMs: 80, wallMs: 20, largestStage: 'opaque', largestStageMs: 15 })
})
