import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import sharp from 'sharp'
import { cameraPlan, cameraProof } from '../scripts/flight-camera.mjs'
import { compare } from '../scripts/frame-compare.mjs'
import { measurement, runSuite } from '../scripts/frame-suite.mjs'
import { navigation } from '../src/sandbox/view/navigation.ts'

const job = { id: 'live-dustport', cameras: true, kind: 'live', site: 'dustport&stand=C4',
  width: 32, height: 18, ms: 5000, mission: 'dustport' }
const matrix = Array.from({ length: 16 }, (_, i) => Number(i % 5 === 0))

// Drive the game's navigation integrator. A plan that reaches the map too
// late to drag or finishes returning before reversal must fail this test.
function movie(width = job.width, height = job.height) {
  const lens = navigation(), frames = [], plates = []
  let yaw = 0
  for (const [zoomLeg, action] of cameraPlan.legs.entries()) {
    if (action.key) lens.go(action.target)
    if (action.move) yaw += action.move[0]
    for (let step = 1; step <= action.frames; step++) {
      const at = frames.length, pose = lens.step(1 / cameraPlan.rate)
      const controller = pose.band === 'cockpit' ? 'pilot' : zoomLeg >= 4 ? 'chase' : 'track'
      frames.push({ ...pose, zoomTarget: pose.destination, zoomLeg, controller, frame: at, at, film: at + 65,
        t: 0, sim: at / cameraPlan.rate, eye: [0, 0, 0], sun: [1, 0, 0], alt: 12, view: matrix.with(12, yaw),
        projection: matrix, jitter: [0, .05], width, outputWidth: width, output: height, internalHeight: height,
        fov: .73, distance: 50, hard: 0, mean: 100, detail: 0 })
      if (action.plates.includes(step)) plates.push({ at, frame: at, name: 'waypoint-' + at + '.png' })
    }
  }
  return { frames, plates, faults: [], directory: 'live-camera', params: cameraPlan, done: true,
    start: { t: 0, mission: 'dustport', backend: 'webgpu' } }
}

function sample(width = job.width, height = job.height) {
  return { duration: job.ms, host: { cores: 5, browser: '159' }, results: [{
    flight: job.site, key: 'live', pictures: { settled: {} }, camera: movie(width, height),
    gpu: { devices: [{ fallback: false }] }, loading: { times: { ready: 3000 } },
    start: { output: [width, height], mission: job.mission, graphics: 'webgpu', stand: 'C4', seed: 10 },
  }] }
}

function directory(t) {
  const dir = mkdtempSync(join(tmpdir(), 'flight-camera-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

test('a camera run must actually move, switch views, and submit every film frame', () => {
  const m = movie()
  assert.equal(cameraProof(job, m).length, 23)
  assert(m.frames.at(-1).level > m.frames.at(-8).level)
  const stuck = movie()
  stuck.frames[4].view = stuck.frames[0].view
  assert.throws(() => cameraProof(job, stuck), /movement/)
  m.frames[24].film--
  assert.throws(() => cameraProof(job, m), /Missed frame/)
  const data = sample()
  data.results[0].camera.frames[20].zoomTarget = 2
  assert.equal(measurement(job, data, true).status, 'unqualified')
})

test('camera jobs use the fixture only in separate visual mode and keep device and image warnings', async t => {
  const root = directory(t), fixture = join(root, 'fixture')
  mkdirSync(fixture)
  writeFileSync(join(fixture, 'sandbox.html'), '')
  const options = { out: join(root, 'pass'), fixture, only: job.id, cameras: true }
  await assert.rejects(runSuite(options), /visual/)
  const { results } = await runSuite({ ...options, visual: true }, async (args, dir) => {
    assert.equal(args[4], fixture)
    assert(args.includes('--cameras') && !args.includes('--inspect'))
    const data = sample(1280, 720)
    data.results[0].camera.faults.push({ at: 8, reasons: ['one-frame flash'] })
    writeFileSync(join(dir, 'measurements.json'), JSON.stringify(data))
  })
  const row = results[job.id]
  assert.deepEqual(row.warnings, ['one-frame flash'])
  assert.equal(row.status, 'degraded')
  assert.equal(row.cadence, undefined)
  assert.equal(row.host.cores, 5)
  const data = sample()
  data.results[0].gpu.losses = [{ reason: 'reset' }]
  assert.equal(measurement(job, data, true).status, 'unqualified')
})

test('compare accepts verified live poses and excludes a different mid-switch projection', async t => {
  const root = directory(t), options = { out: join(root, 'review') }
  const png = await sharp({ create: { width: job.width, height: job.height, channels: 3, background: '#646464' } }).png().toBuffer()
  for (const role of ['baseline', 'candidate']) {
    const data = sample(), film = data.results[0].camera
    const dir = options[role] = join(root, role)
    if (role === 'candidate') film.frames[11].projection = matrix.with(0, 1.01)
    mkdirSync(join(dir, film.directory), { recursive: true })
    for (const p of film.plates) writeFileSync(join(dir, film.directory, p.name), png)
    const row = { ...measurement(job, data, true), artifact: 'measurements.json' }
    writeFileSync(join(dir, row.artifact), JSON.stringify(data))
    writeFileSync(join(dir, 'report.json'), JSON.stringify({ visual: true, jobs: [job],
      results: { [job.id]: row }, builds: { live: role } }))
  }
  const { rows: [row] } = await compare(options)
  assert.equal(row.status, 'incomparable')
  assert.deepEqual(row.excluded, [{ at: 11, error: 'different projection' }])
  assert.equal(row.plates.length, 22)
  assert(row.plates.some(p => p.action === 'orbit drag'))
})
