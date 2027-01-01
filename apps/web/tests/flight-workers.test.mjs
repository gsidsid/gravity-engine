import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { workerSummary } from '../scripts/flight-workers.mjs'
import { markLandscape, workerJobs } from '../scripts/worker-jobs.mjs'

const event = (tid, name, data) => ({ name, pid: 12, tid, args: { data } })
const header = [
  { ...event(10, 'flight-worker-origin'), ts: 1_002_000 },
  event(8, 'TracingSessionIdForWorker', { workerThreadId: 11, url: 'https://test/grove.worker-A.js' }),
  event(12, 'EvaluateScript', { url: 'https://test/grove.worker-A.js' }),
  { name: 'process_name', pid: 13, tid: 0, args: { name: 'GPU Process' } },
]
const task = (tid, start, ms, cpu, pid = 12) => ({
  name: 'RunTask', ph: 'X', pid, tid, ts: 1_000_000 + start * 1000, dur: ms * 1000,
  ...(cpu === undefined ? {} : { tdur: cpu * 1000 }),
})
const frames = [
  { at: -1, frameBeganMs: 0, ms: 8 },
  { at: 0, frameBeganMs: 10, ms: 18, zoomLeg: 0 },
  { at: 1, frameBeganMs: 20, ms: 30, zoomLeg: 1 },
]

test('worker trace separates occupancy, concurrent lanes and thread time across launch and camera legs', () => {
  const tasks = [
    task(10, 1, 15, 12), task(11, 5, 20, 10), task(11, 8, 4, 4),
    task(12, 12, 6, 5), task(12, 23, 4, 3), task(10, 18, 3, 3),
    task(10, 23, 30, 21, 13),
  ]
  const { launch, flight, zoom } = workerSummary([...tasks.reverse(), ...header], 2, frames)
  assert.deepEqual(launch.msByWorkerCount, [5, 5])
  assert.equal(launch.rows['all workers'].cpu, 2.5)
  assert.equal(flight.elapsed, 20)
  assert.deepEqual(flight.msByWorkerCount, [3, 9, 8])
  assert.deepEqual(flight.rows['all workers'], { threads: 2, tasks: 3, occupied: 25, longest: 15, cpu: 15.5, cores: .775 })
  assert.deepEqual(flight.rows['grove.worker-A.js'], flight.rows['all workers'])
  assert.equal(flight.rows.main.cpu, 7.8)
  assert.equal(flight.rows['GPU Process'].cpu, 4.9)
  assert.deepEqual(zoom.map(z => z.msByWorkerCount), [[0, 4, 6], [3, 5, 2]])
})

test('a trace without thread ticks makes no CPU claims, missing tasks fail explicitly', () => {
  const tasks = [task(10, 0, 25, 17), task(11, 15, 10)]
  const { flight } = workerSummary([...header, ...tasks], 2, frames)
  assert.equal(flight.rows['all workers'].cpu, null)
  assert.equal(flight.rows['all workers'].cores, null)
  assert.deepEqual(flight.msByWorkerCount, [10, 10])
  assert.throws(() => workerSummary(tasks, 2, frames), /clock/)
  assert.throws(() => workerSummary(header, 2, frames), /tasks/)
})

test('synchronous job spans belong to individual workers without charging them twice', () => {
  const source = readFileSync(new URL('../src/sandbox/view/landscape.worker.ts', import.meta.url), 'utf8')
  const marked = markLandscape(source)
  for (const name of ['wasm.planted_tile', 'decode.splitPlanting', 'generate.gridTile'])
    assert(marked.includes('measured("' + name + '"'))
  assert.throws(() => markLandscape(source.replace('unpackRubble', 'old')), /Missing worker operation unpackRubble/)
  const call = (tid, name, ms, tts) => ({ ...event(tid, 'flight-job:' + name), ts: 1000000 + 1000 * ms, tts })
  const marks = [call(11, 'wasm.ground_tile.1', 8, 100), call(12, 'decode.unseat', 12),
    call(11, 'end', 16, 4100), call(12, 'end', 18)]
  const tasks = [...header, task(10, 0, 30, 22), task(11, 5, 18, 12), task(12, 10, 9, 6)]
  const { flight } = workerSummary([...tasks, ...marks], 2, frames)
  assert.equal(flight.jobs['wasm.ground_tile.1'].cpu, 3)
  assert.equal(flight.jobs['decode.unseat'].cpu, null)
  assert.equal(flight.jobs['decode.unseat'].occupied, 6)
  assert.equal(flight.rows['all workers'].tasks, 2)
  assert.throws(() => workerSummary([...tasks, marks[2]], 2, frames), /Unpaired/)
})

test('landscape instrumentation follows workers emitted in the shared application graph', () => {
  const plugin = workerJobs()
  const files = []
  assert.equal(plugin.transform('unchanged','/view/shelf.worker.ts'),undefined)
  assert.throws(() => plugin.generateBundle({}, { a:{ code:'terrain' } }), /Missing instrumented/)
  plugin.generateBundle.call({emitFile:file=>files.push(file)}, {}, { a:{ code:'flight-job:end' } })
  assert.equal(files[0].fileName,'worker-jobs.json')
})
