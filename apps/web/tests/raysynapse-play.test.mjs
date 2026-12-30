import test from 'node:test'
import assert from 'node:assert/strict'
import { launchParameters } from '../src/sandbox/simulation/launch.ts'
import { pairs, pageFor } from '../scripts/raysynapse-play-report.mjs'
import { cadence, options, routes, schedule } from '../scripts/raysynapse-play.mjs'

test('the production RaySynapse tour launches real flight destinations and weather', () => {
  for (const [name, query] of Object.entries(routes)) {
    const { setup, problem, band } = launchParameters(query)
    assert.equal(problem, undefined, name)
    const mission = { night: 'dustport', orbit: 'forest', ocean: 'meadow', cockpit: 'station' }[name] ?? name
    assert.equal(setup.mission, mission)
    if (name === 'cockpit') assert.equal(band, 'cockpit')
    if (name === 'snowport') assert.equal(setup.weather, 90)
    if (name === 'ocean') assert.equal(setup.weather, 100)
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
  const html = pageFor(data)
  assert.match(html, /Chrome &lt;stable&gt;/)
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
