import test from 'node:test'
import assert from 'node:assert/strict'
import { launchParameters } from '../src/sandbox/simulation/launch.ts'
import { flightSummary, pairs, pageFor } from '../scripts/raysynapse-play-report.mjs'
import { cadence, compareAssets, launchSettled, options, routes, schedule, workerEntry } from '../scripts/raysynapse-play.mjs'
import { pixelChanges } from '../scripts/raysynapse-stability.mjs'

test('a device interruption keeps the runner waiting until controls recover or a real error appears', () => {
  let role, ready = false, interactive = false
  const root = { querySelector(selector) {
    switch (selector) {
      case '.fault': return role && { getAttribute: name => name === 'role' ? role : null }
      case '#space[data-state=ready]': return ready
      case 'main.sandbox .hud:not([inert])': return interactive
      default: throw Error(selector)
    }
  } }
  assert.equal(launchSettled(root), false)
  role = 'status'
  assert.equal(launchSettled(root), false)
  ready = interactive = true
  assert.equal(launchSettled(root), false)
  role = undefined
  interactive = false
  assert.equal(launchSettled(root), false)
  interactive = true
  assert.equal(launchSettled(root), true)
  ready = interactive = false
  role = 'alert'
  assert.equal(launchSettled(root), true)
})

test('temporal measurement separates isolated bright and dark spikes from gradual exposure changes', () => {
  const monitor = pixelChanges()
  const take = (a,b,c) => {
    const data = new Uint8Array(256).fill(255)
    for (const [i, n] of [a,b,c].entries()) data.fill(n, 4*i, 4*i + 3)
    monitor.sample(data, 3, 1, 256, true)
  }
  take(20, 30, 1)
  take(40, 12, 32)
  assert.throws(() => monitor.report())
  take(28, 28, 64)
  take(27, 49, 85)
  const { delta, reversal, brightest } = monitor.report()
  assert.equal(brightest, 85)
  assert.equal(delta.p99, 32)
  assert.equal(reversal.mean, (12 + 16) / 6)
  assert.equal(reversal.n, 6)
  assert.equal(reversal.over12, 2 / 6)
  assert.equal(reversal.p999, 16)
  assert.throws(() => monitor.sample(new Uint8Array(256), 2, 1, 256, true))
  assert.equal(options(['--stability']).run.stability, true)
})

test('frame rate preference is opt-in and specific to timed candidate flights', () => {
  assert.equal(options([]).run.preferRate, false)
  const paired = options(['--dist','dist','--baseline','dist','--prefer-frame-rate'])
  assert.equal(paired.run.preferRate, true)
  assert.equal(paired.dist, paired.baseline)
  assert.throws(() => options(['--checks-only','--prefer-frame-rate']))
})

test('a worker comparison retains import names, bindings, simulation code and the original asset references', () => {
  const source = 'import{l as sa}from"./far-DV2qO0ws.js";import{x}from"./field-CLZxY-bt.js";sa(x,1)'
  const a = workerEntry(source)
  const b = workerEntry(source.replace('DV2qO0ws', 'hGu2WBtB'))
  assert.equal(a.code, b.code)
  assert.deepEqual(a.imports, ['./far-DV2qO0ws.js', './field-CLZxY-bt.js'])
  assert.notDeepEqual(a.imports, b.imports)
  assert.equal(workerEntry('import(`./field-CLZxY-bt.js`)').code, workerEntry('import(`./field-BDl-CZCq.js`)').code)
  assert.notEqual(workerEntry('fetch(`./field-CLZxY-bt.js`)').code, workerEntry('fetch(`./field-BDl-CZCq.js`)').code)
  for (const change of [source.replace('far', 'other'), source.replace('l as', 'k as'), source.replace('x,1', 'x,2')])
    assert.notEqual(a.code, workerEntry(change).code)
})

test('only a labelled whole release run may change the flight calculation', () => {
  const pair = { baseline: { gravity_bg: '1', entry: { code: 'a' } }, candidate: { gravity_bg: '2', entry: { code: 'b' } } }
  const same = options(['--baseline', 'old'])
  const release = options(['--previous-release', 'old'])
  assert.equal(release.baseline, same.baseline)
  assert.match(compareAssets(pair, release.run), /Whole release.*simulation Wasm and flight worker code/)
  assert.throws(() => compareAssets(pair, same.run), /simulation Wasm/)
  pair.baseline.gravity_bg = '2'
  assert.throws(() => compareAssets(pair, same.run), /worker entry/)
  assert.throws(() => options(['--baseline', 'a', '--previous-release', 'b']))
  assert.throws(() => options(['--previous-release', 'old', '--checks-only']))
})

test('the production RaySynapse tour launches real flight destinations and weather', () => {
  for (const [name, query] of Object.entries(routes)) {
    const { setup, problem, band } = launchParameters(query)
    assert.equal(problem, undefined, name)
    const mission = { night: 'dustport', orbit: 'forest', ocean: 'meadow', cockpit: 'station', tanker: 'spaceport' }[name] ?? name
    assert.equal(setup.mission, mission)
    if (name === 'cockpit') assert.equal(band, 'cockpit')
    if (name === 'snowport') assert.equal(setup.weather, 90)
    if (name === 'ocean') assert.equal(setup.weather, 100)
    if (name === 'tanker') assert.equal(new URLSearchParams(query).get('follow'), 'tanker')
    if (name === 'night') assert.equal(setup.stand, 'C4')
    if (name === 'orbit') assert.equal(setup.start, 'orbit')
  }
})

test('a controlled pair alternates ordering between both scenes and rounds', () => {
  const { run } = options(['--scenes', 'station,forest', '--repeat', '2'])
  assert.deepEqual(schedule(run, true).map(r => r.build[0] + r.scene + r.round),
    ['bstation1', 'cstation1', 'cforest1', 'bforest1', 'cstation2', 'bstation2', 'bforest2', 'cforest2'])
  assert.equal(schedule(run, false).length, 4)
  assert.equal(options(['--smoke']).run.checks, true)
  assert.ok(options(['--smoke']).run.scenes.includes('ocean'))
  assert.deepEqual(options(['--checks-only']).run.scenes, [])
  for (const args of [['--checks-only', '--scenes', 'station'], ['--seconds', '0'], ['--repeat', 'NaN'],
    ['--width', '0'], ['--scenes', 'station,station'], ['--scenes', '../station'], ['--dpr', '5']])
    assert.throws(() => options(args))
})

test('submission cadence records the two input boundaries and changing render sizes', () => {
  const frames = [0, 1, 81, 91, 101, 151, 800].map((t, i) => ({ t, size: i < 4 ? '1280x720' : '960x540' }))
  const metrics = cadence(frames, 5, 108)
  assert.deepEqual(metrics.intervalsMs, [80, 10, 10, 50])
  assert.equal(metrics.elapsedMs, 150)
  assert.equal(metrics.submissions, 4)
  assert.equal(metrics.fps, 4000 / 150)
  assert.equal(metrics.p50Ms, 10)
  assert.equal(metrics.p95Ms, 80)
  assert.equal(metrics.p99Ms, 80)
  assert.equal(metrics.low1Fps, 12.5)
  assert.equal(metrics.over25Ms, 2)
  assert.equal(metrics.over50Ms, 1)
  assert.deepEqual(metrics.sizes, { '1280x720': 2, '960x540': 2 })
  for (const [start, end] of [[-1, 90], [60, 32], [15, 19], [5, 900]])
    assert.throws(() => cadence(frames, start, end))
  assert.throws(() => cadence([{ t: 0 }, { t: 10 }, { t: 8 }, { t: 12 }], 1, 11))
})

test('one percent low uses the entire slowest tail, separately from p99', () => {
  const frames = Array.from({ length: 201 }, (_, i) => ({ t: 10 * i + (i >= 199 ? 30 : 0) + (i === 200 ? 50 : 0), size: 'a' }))
  const metrics = cadence(frames, .1, 2030)
  assert.equal(metrics.p99Ms, 10)
  assert.equal(metrics.worstMs, 60)
  assert.equal(metrics.low1Fps, 20)
})

test('paired evidence keeps scenes and rounds separate and flags missing runs', () => {
  const { run } = options(['--scenes', 'station,forest', '--repeat', '2'])
  const results = schedule(run, true).slice(0, 7).map(row => {
    const fps = row.build === 'baseline' ? 33 : 60
    return { ...row, errors: [], input: { clockRate: 1 }, timing: {
      fps, low1Fps: fps - 10, p95Ms: 1000 / fps, sizes: { '1280x720': 10 }, over25Ms: 0,
    }, image: row.build + '.jpg', end: { clock: '1.25' } }
  })
  const groups = pairs(results)
  assert.equal(groups.length, 4)
  assert.equal(groups[0].delta.fps, 27)
  assert.equal(groups[1].delta.low1Fps, 27)
  assert(groups[1].delta.p95Ms < 0)
  assert.equal(groups[2].round, 2)
  assert.equal(groups[3].delta, undefined)
  assert.throws(() => pairs([...results, results[0]]))
  const data = { run, results, browser: 'Chrome <stable>', metrics: 'anonymous' }
  results[0].input.pilot = { p95Ms:9, worstMs:235, worstAtMs:6700, over50Ms:2 }
  const html = pageFor(data)
  assert.match(html, /Chrome &lt;stable&gt;/)
  assert.match(html, /Pilot round trips.*peak 235\.0 ms at 6\.7 s, 2 over 50 ms/)
  assert.equal(html.match(/type="range"/g).length, 3)
  assert.doesNotMatch(html, /https?:\/\/|\/Users\/|file:\/\//)
  results[0].image = '../legend.jpg'
  assert.throws(() => pageFor(data))
})

test('a failed launch still produces a review page without copying raw errors or paths', () => {
  const { run } = options(['--smoke'])
  const html = pageFor({ run, results: [
    { scene: 'station', round: 1, build: 'candidate', errors: ['<intro> /local/private/<html>'] },
    { check: 'exercise', errors: ['<intro> /local/private/another'] },
  ] })
  assert.match(html, /2 checks failed/)
  assert.doesNotMatch(html, /<intro>|private|cockpit.jpg/)
})

test('the scene overview pools real intervals and compares only matching rounds', () => {
  const { run } = options(['--scenes', 'forest', '--repeat', '3'])
  const sample = (build, round, ms) => ({ build, round, scene: 'forest', errors: [], timing: {
    elapsedMs: ms.reduce((a, b) => a + b), intervalsMs: ms, sizes: {}, over25Ms: ms.filter(t => t > 25).length,
  } })
  const regular = Array(98).fill(10)
  const results = [
    sample('candidate', 1, regular), sample('baseline', 1, [20, 20]),
    sample('baseline', 2, [20, 20]), sample('candidate', 2, [40, 80]),
    sample('candidate', 3, [120, 120]),
  ]
  const trials = pairs(results)
  const [stats] = flightSummary(trials, true)
  assert.equal(stats.rounds, 2)
  assert.equal(stats.baseline.fps, 50)
  assert.deepEqual(stats.candidate, { fps: 100000 / 1100, low: 12.5, p95: 10, over25: 2 })
  assert.equal(flightSummary(trials, false)[0].rounds, 3)
  const html = pageFor({ run, results })
  assert.match(html, /href="#flight-forest-1"/)
  assert.match(html, /id="flight-forest-1"/)
  assert.match(html, /\+40\.9/)
  assert.equal(html.match(/<polyline /g).length, 5)
  assert.doesNotMatch(html, /NaN|Infinity/)
})
