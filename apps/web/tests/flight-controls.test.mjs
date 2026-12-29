import assert from 'node:assert/strict'
import test from 'node:test'
import { options, report } from '../scripts/flight-controls.mjs'

const coast = '?start=air&at=-0.8,1.88,48&heading=278&weather=82&time=12:45'

test('the manual control run uses a single real air launch', () => {
  const defaults = options([])
  assert.equal(defaults.expect.at, '49076400,-13617900')
  assert.equal(defaults.expect.seed, '2026')
  assert.equal(defaults.profile, false)
  const config = options(['--query', coast, '--turn', 'left', '--width', '1280',
    '--height', '720', '--seconds', '24', '--dpr', '2', '--profile'])
  assert.equal(config.query, coast)
  assert.deepEqual(config.expect, { start: 'air', at: '-800000,1880000', globe: 'true',
    heading: '278', seed: '2026', noon: '-9370000', weather: '82' })
  assert.equal(config.key, 'KeyA')
  assert.equal(config.turnAt, 8)
  assert.equal(config.dpr, 2)
  assert.equal(config.profile, true)
  assert.equal(options(['--turn', 'none']).key, null)
})

test('reject probes, ambiguous launch URLs and impossible control schedules', () => {
  for (const query of [coast + '&probe=1', coast + '&flight=forest', coast + '&weather=0',
    coast + '#flight', coast.replace('12:45', '27:00'), coast.replace('-0.8', '94'),
    coast.replace('air', 'landed'), coast.split('&time')[0]]) {
    assert.throws(() => options(['--query', query]), query)
  }
  for (const args of [['--seconds', 'NaN'], ['--turn', 'Space'], ['--dpr', '0'],
    ['--width', '12'], ['--turn-ms', '0'], ['--turn-at', '25'], ['--renderer']])
    assert.throws(() => options(args))
})

function flight() {
  const key = (type, key, t) => ({ type, key, t, visible: 'visible', trusted: true })
  return {
    config: options([]), ready: { visible: 'visible' }, errors: [],
    events: [key('keydown', 'Space', 5000), key('keydown', 'KeyD', 5040), key('keyup', 'KeyD', 5200), key('keyup', 'Space', 5300)],
    samples: [{ t: 5000, clock: '3', burn: '0' }, { t: 5040, attitude: 'before' },
      { t: 5300, clock: '3.25', burn: '1', attitude: 'after' }],
    frames: [5001, 5011, 5061, 5161, 5291],
    loafSupported: true, slow: [{ scripts: [{ duration: 21 }, { duration: 95 }] }, {}],
  }
}

test('wall duration, clock and callback cadence stay separate during stalls', () => {
  const data = flight()
  const run = report(data)
  assert.deepEqual(run.problems, [])
  assert.equal(run.elapsedMs, 300)
  assert.equal(run.clockSeconds, .25)
  assert.equal(run.clockRate, 250 / 300)
  assert.equal(run.rafCallbacks, 5)
  assert.deepEqual(run.turn, { heldMs: 160, callbacks: 2, attitudeChanged: true })
  assert.equal(run.waitForFirstMs, 1)
  assert.equal(run.waitAfterLastMs, 9)
  assert.deepEqual(run.gapsMs, { p50: 50, p95: 130, p99: 130, max: 130, over50: 2, over100: 1 })
  assert.equal(run.longAnimationFrames, 2)
  assert.equal(run.slowestScripts[0].duration, 95)
  assert.equal(report({ ...data, loafSupported: false, slow: [] }).longAnimationFrames, null)
})

test('recovery cannot hide an interrupted run, inactive pilot or missing input', () => {
  const data = flight()
  data.events.splice(1, 0,
    { type: 'visibilitychange', visible: 'hidden' },
    { type: 'webglcontextlost', visible: 'visible' },
    { type: 'webglcontextrestored', visible: 'visible' })
  data.events[0].trusted = false
  data.samples[2] = { t: 5300, clock: '3', burn: '0', status: 'Ended' }
  const run = report({ ...data, frames: [] })
  assert.equal(run.losses, 1)
  assert.equal(run.hidden, true)
  assert.equal(run.gapsMs.max, null)
  for (const pattern of [/keyboard/, /hidden/, /context lost/, /advancing clock/, /ended/, /callbacks/])
    assert.match(run.problems.join(' '), pattern)
  const straight = flight()
  straight.events.splice(1, 2)
  assert.match(report(straight).problems.join(' '), /keyboard/)
  straight.config = options(['--turn', 'none'])
  assert.deepEqual(report(straight).problems, [])
})

test('key events alone cannot pass for a visible change in attitude', () => {
  const data = flight()
  data.samples.at(-1).attitude = 'before'
  const run = report(data)
  assert.equal(run.turn.callbacks, 2)
  assert.equal(run.turn.attitudeChanged, false)
  assert.match(run.problems.join(' '), /observed turn/)
})
