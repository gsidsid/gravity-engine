import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import sharp from 'sharp'
import { compare, differences } from '../scripts/frame-compare.mjs'
import { measurement } from '../scripts/frame-suite.mjs'
import { zoomPlan } from '../scripts/renderer-webgpu.mjs'

test('a small local loss survives a favourable mean and an equally noisy control elsewhere', () => {
  const a = Buffer.alloc(128 * 128 * 3, 120), b = Buffer.from(a), repeat = Buffer.from(a)
  for (let y = 0; y < 16; y++) {
    b.fill(110, y * 384 + 48, y * 384 + 96)
    repeat.fill(130, y * 384, y * 384 + 48)
  }
  const { metrics, flags, diff } = differences([a, b, repeat], 128, 128)
  assert(metrics.candidate.meanAbsolute < .2)
  assert.equal(metrics.excess.worstTile.x, 16)
  assert.equal(metrics.excess.worstTile.meanAbsolute, 10)
  assert(flags.includes('excess.worstTile') && flags.includes('repeat.worstTile'))
  assert.equal(diff[48], 60)
  const covered = differences([a, repeat, repeat], 128, 128)
  assert.equal(covered.metrics.excess.peak, 0)
  assert(covered.flags.includes('candidate.worstTile'))
})

test('a reversing signed error is visible even when absolute error and mean are steady', () => {
  const a = Buffer.alloc(128 * 128 * 3, 120), b = Buffer.from(a), c = Buffer.from(a)
  b[0] = c[1] = 90
  b[1] = c[0] = 150
  const { metrics, flags } = differences([a, b], 128, 128, [a, c])
  assert.equal(metrics.step.peak, 60)
  assert.deepEqual(flags, ['step.peak'])
})

const width = 32, height = 18
const job = { id: 'test', kind: 'motion', mission: 'forest', site: 'forest', profile: 'contour',
  camera: 'chase', zoom: 'ship', width, height, steps: 2, speed: 160, rate: 30, margin: 45, seed: 1, args: ['--plates', '0,2'] }
const identity = Array.from({ length: 16 }, (_, i) => +(i % 5 === 0))

async function fixture(t, edit = () => {}) {
  const root = mkdtempSync(join(tmpdir(), 'frame-compare-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const options = { out: join(root, 'out') }
  for (const [i, role] of ['baseline', 'candidate', 'repeat'].entries()) {
    const dir = join(root, role)
    mkdirSync(dir)
    const zoomStops = zoomPlan(job.zoom)
    const frames = [0, 1, 2].map(at => ({ frame: at, at, t: at / 30, sim: at / 30, alt: 45, ms: 100 + at * 20 + i,
      width, internalHeight: height, outputWidth: width, output: height, fov: .73, level: 2, zoomTarget: 2, zoomLeg: 0,
      distance: 50, sun: [1, 0, 0], eye: [at, 0, 0], view: [...identity], projection: [...identity], mean: 100, detail: 0, hard: 0 }))
    const plates = [0, 2].map(at => ({ at, frame: at, name: 'waypoint-' + at + '.png' }))
    const data = { site: 'forest', viewport: [width, height], host: { cores: 3, browser: '159' }, done: true,
      params: { ...job, zoomStops, cameraMode: 'chase', pixels: true, realtime: false, dpr: 1 },
      start: { mission: 'forest', backend: 'webgpu', world: 'alpine', seed: 123 }, origin: { place: [0, 0] },
      path: frames.map(f => ({ seconds: f.sim, east: f.sim * 160, south: 0, up: 0 })),
      device: { devices: [{ fallback: false }] }, frames, plates, faults: [], summary: { delivery: { problems: {} } } }
    const row = { ...measurement(job, data, true), artifact: 'frames.json' }
    const report = { visual: true, jobs: [job], results: { test: row }, builds: { motion: role === 'candidate' ? 'b' : 'a' } }
    edit({ role, report, data, row })
    for (const p of plates) await sharp({ create: { width, height, channels: 3, background: '#646464' } })
      .png().toFile(join(dir, p.name))
    writeFileSync(join(dir, 'frames.json'), JSON.stringify(data))
    writeFileSync(join(dir, 'report.json'), JSON.stringify(report))
    options[role] = role === 'baseline' ? join(dir, 'report.json') : dir
  }
  return options
}

test('keeps original PNG bytes and requires an independent repeated baseline for within-limits', async t => {
  const options = await fixture(t)
  const { rows: [row] } = await compare(options)
  assert.equal(row.status, 'within-limits')
  assert.equal(row.plates.length, 2)
  const output = readFileSync(join(options.out, row.plates[0].images.candidate))
  assert.deepEqual(output, readFileSync(join(options.candidate, 'waypoint-0.png')))
  assert.match(readFileSync(join(options.out, 'index.html'), 'utf8'), /original resolution/)
  const run = repeat => compare({ ...options, out: options.out + (repeat ? 'same' : 'single'), repeat })
  assert.equal((await run()).rows[0].status, 'no-repeat')
  assert.match((await run(options.baseline)).rows[0].notes[0], /Duplicate/)
})

test('a failed capture stays failed with diagnostic pictures and between-plate flash evidence', async t => {
  const options = await fixture(t, ({ role, data, row }) => {
    if (role !== 'candidate') return
    Object.assign(data.frames[1], { flash: true, mean: 130 })
    data.faults.push({ at: 2, reasons: ['one-frame flash'] })
    row.status = 'failed'
    row.errors.push('Recorder exited 1')
  })
  const { rows: [row] } = await compare(options)
  assert.equal(row.status, 'failed')
  assert.deepEqual(row.sources.candidate.flashes, [1])
  assert.equal(row.alerts[0].pattern, 'unverified alignment')
  assert.deepEqual(row.changes.map(c => c.at), [1, 2])
  assert.equal(row.plates.length, 2)
})

test('identical pixels at altered camera poses are excluded, including an unmatched intermediate frame', async t => {
  const options = await fixture(t, ({ role, data }) => {
    if (role === 'candidate') data.frames[2].projection[0] += 1e-6
    if (role === 'repeat') data.frames[1].eye[0] += 1e-6
  })
  const { rows: [row] } = await compare(options)
  assert.equal(row.status, 'incomparable')
  assert.deepEqual(row.excluded.map(e => e.error), ['different eye', 'different projection'])
  assert.deepEqual(row.plates.map(p => p.at), [0])
})

test('missing files, unmeasured jobs and live shots without poses do not silently pass', async t => {
  const options = await fixture(t, ({ report }) => {
    report.jobs.push({ id: 'interrupted' })
    report.results.live = { job: { id: 'live', kind: 'live' }, status: 'captured' }
  })
  rmSync(join(options.repeat, 'waypoint-0.png'))
  const { rows } = await compare(options)
  assert.deepEqual(rows.map(r => r.status), ['incomparable', 'incomparable', 'incomparable'])
  assert.equal(rows[0].excluded[0].at, 0)
  assert.match(rows[1].notes[0], /Missing/)
  assert.match(rows[2].notes[0], /pose/)
})

test('unchanged filenames cannot hide a substituted full-resolution image', async t => {
  const options = await fixture(t)
  await sharp({ create: { width, height, channels: 3, background: '#000' } }).png().toFile(join(options.candidate, 'waypoint-0.png'))
  const { rows: [row] } = await compare(options)
  assert.equal(row.status, 'incomparable')
  assert.match(row.excluded[0].error, /preview/)
})

test('aligned controls distinguish recurring alerts from newly flagged ones without clearing either', async t => {
  const options = await fixture(t, ({ role, data, row }) => {
    for (const f of data.frames) f.jitter = [.125, -.25]
    data.frames[1].flash = true
    if (role === 'candidate') data.frames[2].blacks = 2
    row.status = 'failed'
  })
  const { rows: [row] } = await compare(options)
  assert.equal(row.status, 'failed')
  assert.deepEqual(row.alerts.map(a => a.pattern), ['all runs', 'candidate only'])
})
