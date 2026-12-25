// Recheck a recorded matrix against the actual source, per-edit answers,
// raw timing samples, reconstructed order and coverage totals. No browser.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { budgets, fixed, hash, kinds, ordered, sources, summary } from './fixture.mjs'

const dir = process.argv[2]
if (!dir || process.argv.length !== 3) throw Error('Expected a browser matrix result directory')
const report = JSON.parse(readFileSync(join(dir, 'summary.json')))
assert.equal(sources(), report.source_revision, 'Input revision has changed')
assert.equal(report.passed, true)
assert.equal(report.format, 1)
assert.equal(report.settings.count_per_path_per_worker, 50)
assert.equal(report.restart.exact_comparisons, 16)
assert.deepEqual(report.cells.map((c) => c.code).sort(), [
  '1w-0x',
  '1w-10x',
  '1w-1x',
  '3w-0x',
  '3w-10x',
  '3w-1x',
])
function decoded(info, file) {
  assert.equal(info.name, file)
  const raw = readFileSync(join(dir, file))
  assert.equal(raw.byteLength, info.bytes)
  assert.equal(hash(raw), info.sha256)
  const rows = gunzipSync(raw)
    .toString()
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line))
  assert.equal(rows.length, info.rows)
  return rows
}
const rows = decoded(report.trials, 'trials.ndjson.gz')
const events = decoded(report.events, 'events.ndjson.gz')
assert.equal(rows.length, 1216)
const images = new Map(),
  workers = new Set()
for (const cell of [...report.cells, report.restart]) {
  const restart = cell.code === 'restart'
  const n = restart ? 8 : 50
  const measured = rows.filter((row) => row.cell === cell.code)
  assert.equal(measured.length, 2 * n * cell.width)
  assert.equal(cell.lanes.length, cell.width)
  for (const lane of cell.lanes) {
    const generation = lane.setup.hello.generation
    assert(!workers.has(generation))
    workers.add(generation)
    const volume = lane.volume
    assert.equal(volume.definitions, cell.factor * 10000)
    assert.equal(volume.asset_references, cell.factor * 1000)
    assert.equal(volume.test_groups, cell.factor * 100)
    assert.equal(volume.dormant_objects, cell.factor * 5000)
    assert.deepEqual(lane.counts, { asset_requests: 0, transforms: 2 * n, requests: 2 * n })
    assert.deepEqual(lane.files, ['camera.ts', 'projection.ts'])
    const f = lane.excluded_fault_checks
    assert.equal(f.obsolete.length, 1)
    assert.equal(f.obsolete[0].revision, f.cancelled)
    assert.notEqual(f.cancelled, f.accepted)
    const [a, b] = f.changes
    assert.equal(a.revision, b.revision)
    assert.notEqual(a.dependency, b.dependency)
    assert.notEqual(a.reading, b.reading)
    const plan = ordered(n, lane.lane, lane.reverse)
    const trials = measured.filter((row) => row.lane === lane.lane)
    assert.equal(trials.length, plan.length)
    for (const [i, e] of plan.entries()) {
      const r = trials[i]
      for (const key of ['revision', 'kind', 'index', 'expected', 'role']) assert.equal(r[key], e[key])
      assert.equal(r.valid, e.role !== 'failure')
      assert(r.correct && r.first_ms <= r.total_ms && r.reply_ms <= r.first_ms)
      assert.equal(r.files, 1)
      assert.equal(r.transforms, 1)
      assert.equal(r.http_requests, 1)
      assert.equal(r.write_bytes, Buffer.byteLength(e.source))
      assert(r.read_bytes >= r.write_bytes && r.http_bytes > 0)
      if (r.kind === 'projection') {
        assert.equal(r.observed, fixed(e.actual))
        assert.equal(r.readback_bytes, 0)
      } else {
        assert.equal(r.observed, e.actual)
        assert.equal(r.readback_bytes, lane.setup.hello.width * lane.setup.hello.height * 4)
        assert.match(r.pixels, /^[a-f0-9]{64}$/)
        if (images.has(e.actual)) assert.equal(r.pixels, images.get(e.actual))
        images.set(e.actual, r.pixels)
      }
    }
  }
  for (const kind of kinds) {
    const path = summary(
      measured.filter((row) => row.kind === kind),
      budgets[kind],
    )
    assert.deepEqual(path, cell.paths[kind])
    assert.equal(path.wrong_answers, 0)
    if (!restart) {
      const base = report.cells.find((c) => !c.factor && c.width === cell.width)
      assert(path.total_ms.p95 <= budgets[kind])
      assert(path.total_ms.p95 <= base.paths[kind].total_ms.p95 * 1.25 + 50)
    }
  }
}
assert.equal(workers.size, 13)
assert.equal(new Set(images.values()).size, 50)
assert.equal(events.filter((e) => e.type === 'progress' && e.role === 'failure').length, 122)
console.log(
  JSON.stringify({
    checked: 1200,
    restart_comparisons: 16,
    worktrees: 12,
    expected_failures: 120,
    repairs: 120,
    distinct_images: images.size,
    source_revision: report.source_revision,
  }),
)
