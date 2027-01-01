import assert from 'node:assert/strict'
import test from 'node:test'
import { observeCommands, options, report } from '../scripts/flight-controls.mjs'

const coast = '?start=air&at=-0.8,1.88,48&heading=278&weather=82&time=12:45'

test('the manual control run uses a single real air launch', () => {
  const defaults = options([])
  assert.equal(defaults.expect.at, '49076400,-13617900')
  assert.equal(defaults.expect.seed, '2026')
  assert.equal(defaults.profile, false)
  assert.equal(defaults.response, false)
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
    { type: 'webgpudevicelost', visible: 'visible' },
    { type: 'webgpudevicecreated', visible: 'visible' })
  data.events[0].trusted = false
  data.samples[2] = { t: 5300, clock: '3', burn: '0', status: 'Ended' }
  const run = report({ ...data, frames: [] })
  assert.equal(run.losses, 1)
  assert.equal(run.hidden, true)
  assert.equal(run.gapsMs.max, null)
  for (const pattern of [/keyboard/, /hidden/, /device lost/, /advancing clock/, /ended/, /callbacks/])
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

function responsive() {
  const data = flight()
  data.config = options(['--response'])
  const pilot = (at, reply, next, turn = 0, throttle = .8) => ({ at, reply, next, turn, throttle, kind: 'tick' })
  data.commands = [
    pilot(5000, 5003, 0), // Posted before Space within the same clock quantum.
    pilot(5004, 5010, 1),
    pilot(5041, 5045, 2, 1), // Opposite turn cannot stand in for KeyD.
    pilot(5050, 5059, 3, -1),
    pilot(5210, 5220, 4),
    pilot(5310, 5320, 5, 0, 0),
  ]
  data.events.forEach((event, i) => {
    event.command = [1, 2, 4, 5][i]
    event.timeStamp = event.t - 3
  })
  data.canvas = [5007, 5030, 5049, 5099, 5235, 5380].map(t => ({ t }))
  return data
}

test('trusted control timing follows the command, its actual reply, then the first eligible canvas', () => {
  const result = report(responsive())
  assert.deepEqual(result.problems, [])
  assert.deepEqual(result.response.map(r => r.handlerToSubmitMs), [30, 59, 35, 80])
  assert.deepEqual(result.response[1], { key: 'KeyD', type: 'keydown', dispatchMs: 3,
    requestMs: 10, workerMs: 9, renderMs: 40, handlerToSubmitMs: 59, eventToSubmitMs: 62 })
  assert.equal(result.elapsedMs, 300)
  assert.equal(result.rafCallbacks, 5)
  assert.deepEqual(result.pilot,{ count:4, firstMs:6, p95Ms:10, worstMs:10, worstAtMs:210, over50Ms:0 })
})

test('pilot timing catches a long reply between key events and a late reply after keyup', () => {
  const data = responsive()
  data.commands.splice(4,0,{ at:5100, reply:5200, kind:'tick', turn:-1, throttle:.8 })
  data.events[2].command++
  data.events[3].command++
  data.commands[5].reply = 5305
  data.canvas[4].t = 5308
  const result = report(data)
  assert.deepEqual(result.problems,[])
  assert.deepEqual(result.pilot,{ count:5, firstMs:6, p95Ms:100, worstMs:100, worstAtMs:100, over50Ms:2 })
  data.commands[4].kind = 'error'
  assert.match(report(data).problems.join(' '), /Incomplete pilot reply/)
  assert.equal(report(data).pilot,undefined)
})

test('missing, superseded or stale control timings cannot pass as zero latency', () => {
  for (const corrupt of [
    data => { data.events[1].trusted = false },
    data => { data.events[2].command = 2 },
    data => { data.commands[3].kind = 'error' },
    data => { data.commands[3].reply = 5100 },
    data => { data.commands[3].turn = 0 },
    data => { data.canvas.pop() },
  ]) {
    const data = responsive()
    corrupt(data)
    const result = report(data)
    assert.match(result.problems.join(' '), /Missing pilot/)
    assert.ok(result.response.some(row => row.missing))
  }
})

test('the pilot observer forwards messages and ignores landing notifications and other workers', t => {
  const sent = []
  class Worker extends EventTarget {
    postMessage(...args) { sent.push(args) }
    reply(kind) { this.dispatchEvent(new MessageEvent('message', { data: { kind } })) }
  }
  const page = { __canvasFrames: [] }
  for (const [key, value] of Object.entries({ Worker, window: page })) {
    const before = Object.getOwnPropertyDescriptor(globalThis, key)
    Object.defineProperty(globalThis, key, { value, configurable: true })
    t.after(() => {
      if (before) Object.defineProperty(globalThis, key, before)
      else delete globalThis[key]
    })
  }
  observeCommands()
  const worker = new Worker(), other = new Worker()
  const pilot = { kind: 'pilot', axes: [0, -1, 0], dt: .02, throttle: .4 }
  const transfer = []
  other.postMessage({ kind: 'plan' })
  worker.postMessage(pilot, transfer)
  worker.reply('landing')
  other.reply('tick')
  const [row] = page.__flightCommands
  assert.equal(row.reply, undefined)
  page.__canvasFrames.push({})
  worker.reply('tick')
  page.__canvasFrames.push({})
  worker.reply('error')
  assert.equal(row.kind, 'tick')
  assert.equal(row.turn, -1)
  assert.equal(row.next, 1)
  assert.equal(row.throttle, .4)
  assert.ok(row.reply >= row.at)
  assert.equal(page.__flightCommands.length, 1)
  assert.equal(sent.length, 2)
  assert.equal(sent[1][0], pilot)
  assert.equal(sent[1][1], transfer)
})
