// node tests/gpu-survey.test.mjs --gpu
import assert from 'node:assert/strict'
import test from 'node:test'
import { Sweep } from '../src/gpu/work.ts'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { SurveyBudget } from '../src/sandbox/light/survey.ts'
import { SurveyMaps, sunSpread } from '../src/sandbox/light/sunmap.ts'
import { projectRange } from '../src/sandbox/light/silhouettes.ts'
import { withGPU } from './gpu-fixture.mjs'

test('a rejected encode consumes no rows, stale requests can be superseded', () => {
  const old = new Sweep(2048, 2048)
  assert.throws(() => old.advance(4096, () => { throw Error('cancelled') }), /cancelled/)
  assert.equal(old.pending, 2048 ** 2)
  const fresh = new Sweep(2048, 2048)
  old.advance(4096, () => {})
  assert.equal(fresh.advance(2047, () => assert.fail('incomplete row')), 0)
  fresh.advance(2048, (r, n) => assert.deepEqual([r, n], [0, 1]))
  assert.equal(fresh.pending - old.pending, 2048)
})

test('whole-frame survey grant bounds weighted work and per-dispatch sizes through live handoff', () => {
  const budget = new SurveyBudget()
  const jobs = [
    ['roof', 2048, 2048, 1],
    ['sun', 4096, 2048, 1],
    ['settle', 256, 256, 56],
  ].map(([kind, w, h, cost]) => ({ sweep: new Sweep(w, h), row: 0, kind, cost }))
  let turns = 0
  do {
    budget.begin(turns++ < 6)
    assert(turns < 100)
    let count = 0
    for (const job of jobs) {
      const { sweep, cost, kind } = job
      const complete = budget.advance(kind, sweep, cost, (r, rows) => {
        assert.equal(r, job.row)
        assert(rows > 0 && rows * sweep.width <= 256 * 1024)
        job.row += rows
        count += rows * sweep.width * cost
      })
      assert.equal(complete, job.row === sweep.height)
      assert.equal(budget.pending[kind], sweep.pending)
    }
    assert.equal(budget.used, count)
    assert.equal(budget.queued, jobs.filter(j => !j.sweep.complete).length)
    assert(count > 0 && count <= budget.limit)
  } while (budget.queued)
})

function mapsFixture() {
  const calls = [], releases = []
  const maps = new SurveyMaps({
    createRenderTargetTexture({ width, height }, { label }) {
      return { texture: { width, height }, dispose() { releases.push(label) } }
    },
  }, {
    write(source, dest, p, x, y, width, rows) {
      assert(y + rows <= dest.height && width === dest.width)
      calls.push({ y, rows, root: p.root, kind: p.kind })
    },
  })
  const web = { revision: 1, root: 10, texture: {} }
  const budget = new SurveyBudget()
  function step(angle = 0, launching = true) {
    const sun = new Vector3(Math.sin(angle), Math.cos(angle), 0)
    budget.begin(launching)
    maps.update(web, sun, [-1600, -1500, 3300, 3000], budget, budget.limit)
    assert(budget.used <= budget.limit)
    if (maps.sun) assert(Vector3.Dot(Vector3.FromArray(maps.sun.plane.toward), sun) >= Math.cos(sunSpread))
    return budget
  }
  return { maps, calls, releases, web, step }
}

test('only complete maps are published and a repack uses the newest root without losing rows', () => {
  const { maps, calls, releases, web, step } = mapsFixture()
  step()
  assert(!maps.roof && !maps.sun && maps.pending)
  web.root = 17
  web.texture = {}
  step()
  assert.equal(calls[4].y, 512)
  assert.equal(calls[4].root, 17)
  step()
  step()
  assert(maps.roof && !maps.sun)
  for (let i = 0; i < 7; i++) step()
  assert(!maps.sun && maps.pending)
  step()
  assert(maps.sun && maps.roof && !maps.pending)
  assert.equal(step().used, 0)
  web.revision++
  step()
  assert(!maps.sun && !maps.roof && maps.pending)
  assert.equal(calls.at(-4).y, 0)
  for (let i = 0; i < 3; i++) step(Math.PI)
  assert(maps.roof && !maps.sun && !maps.pending)
  assert.equal(step(Math.PI).used, 0)
  maps.clear()
  assert.deepEqual(releases, ['sun map', 'roofs'])
})

test('small angular movement keeps the published solar image until a replacement is complete', () => {
  const { maps, step, calls, releases } = mapsFixture()
  for (let i = 0; i < 12; i++) step()
  const first = maps.sun
  assert(first)
  const count = calls.length
  for (const a of [.0014, .0019, .0005, -.003]) assert.equal(step(a).used, 0)
  assert.equal(calls.length, count)
  for (let i = 0; i < 15; i++) {
    step(.0038, false)
    assert(maps.pending && maps.refreshing)
    assert.equal(maps.sun, first)
    assert.equal(releases.length, 0)
  }
  step(.0038, false)
  assert(!maps.pending && !maps.refreshing)
  assert.notEqual(maps.sun.image, first.image)
  assert(Math.abs(maps.sun.plane.toward[0] - Math.sin(.0038)) < 1e-8)
  assert.deepEqual(releases, ['sun map'])
})

test('a held shadow never outlives a change of site, a sun jump, sunset or disposal', () => {
  for (const cut of ['site', 'turn', 'night', 'dispose']) {
    const { maps, step, releases, web } = mapsFixture()
    for (let i = 0; i < 12; i++) step()
    step(.004)
    assert(maps.refreshing)
    if (cut === 'site') web.revision++
    if (cut === 'dispose') maps.clear()
    else step(cut === 'turn' ? .012 : cut === 'night' ? Math.PI : .004)
    assert(!maps.sun && !maps.refreshing)
    maps.clear()
    assert.equal(releases.filter(label => label === 'sun map').length, 2)
  }
})

test('the moving sun finishes in bounded turns without publishing an obsolete plane', () => {
  const { maps, step } = mapsFixture()
  // More than twice the allowed direction change during one map.
  for (let k = 0; k < 24; k++) step(k * .00025, false)
  assert(maps.sun && !maps.pending)
  step(.52, false)
  assert(maps.roof && !maps.sun)
  for (let k = 0; k < 15; k++) step(.52, false)
  assert(maps.sun && !maps.pending)
})

test('bounded height projection visits the exact indexed triangles at every split and instance boundary', () => {
  const batch = { first: 5, last: 40, triangles: 7, vertex: 13, index: 15, pose: 4 }
  for (let grant = 1; grant < 50; grant++) {
    const seen = []
    const pass = { drawIndexed(n, count, start, base, pose) {
      assert(n && n % 3 === 0 && start + n <= 36 && start >= 15 && base === 13)
      for (let i = 0; i < count; i++) for (let k = 0; k < n; k += 3)
        seen.push((pose + i - 4) * 7 + (start + k - 15) / 3)
    } }
    for (let first = 0; first < 50; first += grant) projectRange(pass, batch, first, first + grant)
    assert.deepEqual(seen, Array.from({ length: 35 }, (_, i) => i))
  }
})

test('snow replaces a projection without dropping complete images or extending a partially drawn chart', () => {
  for (const finish of [false, true]) {
    const { calls, maps, step, web } = mapsFixture()
    let ready = false, disposed = false
    const projected = [], half = 512 * 1024
    maps.projection = {
      triangles: 3 * half, ready: () => ready,
      draw: (_, p, a, n) => projected.push([p.kind, a, n]),
      upload() {}, dispose() { disposed = true },
    }
    web.drawings = []
    const compiling = step()
    assert.equal(compiling.used, 0)
    assert.equal(compiling.queued, 2)
    ready = true
    assert.equal(step().projected, 2 * half)
    assert(!maps.roof && !maps.sun && maps.pending)
    assert.equal(step().projected, 2 * half)
    assert.deepEqual(projected, [['roof', 0, 2 * half], ['roof', 2 * half, half], ['sun', 0, half]])
    const roof = maps.roof
    assert(roof && !maps.sun && maps.pending)
    if (finish) step()
    assert.equal(!!maps.sun, finish)
    delete web.drawings
    const first = step()
    assert(disposed && maps.roof === roof)
    assert.equal(first.used, finish ? 0 : 2 * half)
    if (!finish) {
      assert.equal(calls[0].kind, 'sun')
      assert.equal(calls[0].y, 0)
      for (let i = 0; i < 7; i++) step()
    }
    assert(maps.sun && !maps.pending)
  }
})

if (process.argv.includes('--gpu'))
  test('striped native surveys match independent triangle intersections for all projections and both formats', async () => {
    const { results: reports, settlement, projected } = await withGPU(async () => {
      const { exercise } = await import('/tests/gpu-survey-browser.mjs')
      return exercise(window.fixture)
    })
    console.log(JSON.stringify({ reports, settlement, projected }))
    assert.deepEqual(projected.map(p => p.kind), ['roof', 'sun', 'skyline'])
    for (const p of projected) {
      assert.equal(p.invalid, 0, JSON.stringify(p))
      assert.equal(p.interior, 0, JSON.stringify(p))
      assert(p.missed + p.extra <= 8, JSON.stringify(p))
    }
    assert(settlement.untouched && settlement.changed > 100 && !settlement.outside, JSON.stringify(settlement))
    assert(settlement.error <= .0005, JSON.stringify(settlement))
    assert.equal(reports.length, 4)
    for (const r of reports) {
      assert(r.hits > 100 && r.hits < 32000, JSON.stringify(r))
      assert.equal(r.mismatch, 0, r.kind)
      assert(Number.isFinite(r.error) && r.error <= .004, JSON.stringify(r))
    }
  })
