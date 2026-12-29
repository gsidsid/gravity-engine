// node tests/gpu-tile-profile.test.mjs --gpu
import test from 'node:test'
import assert from 'node:assert/strict'
import { gpuSummary, installGpuProfile } from '../scripts/flight-gpu-profile.mjs'
import { withGPU } from './gpu-fixture.mjs'

test('tile summaries count repeated dispatches and expose missing indirect work', () => {
  const measured = {
    kind: 'compute', label: 'paths', dispatchWorkgroups: 1, dispatchWorkgroupsIndirect: 2,
    workgroups: 24, directWorkgroups: 12, indirectWorkgroups: 12,
    tiles: { grid: [4, 3], readbackBytes: 80, levels: [
      { calls: 2, active: 5, possible: 12, groups: 12, useful: 10, padding: 2, dense: 24 },
    ] },
  }
  const unknown = { kind: 'compute', label: 'paths', dispatchWorkgroupsIndirect: 3 }
  const webgpu = { encoded: 2, passes: [measured, unknown], submits: 1, buffers: 1, otherBuffers: 0 }
  const { counts, byPass: [pass] } = gpuSummary([{ at: -1, webgpu }, { at: 0, webgpu }])
  assert.equal(counts.workgroups, 24)
  assert.equal(counts.directWorkgroups, 12)
  assert.equal(counts.indirectWorkgroups, 12)
  assert.equal(counts.unmeasuredIndirect, 3)
  assert.equal(pass.unmeasuredIndirect, 3)
  assert.equal(pass.tiles.passes, 1)
  assert.equal(pass.tiles.readbackBytes, 80)
  assert.equal(pass.tiles.classification, 12)
  assert.equal(pass.tiles.useful + pass.tiles.padding, 12)
  assert.equal(pass.tiles.dense, 24)
})

if (process.argv.includes('--gpu')) for (const flight of [false, true])
  test('tile snapshots capture all indirect levels before camera reuse, flight=' + flight, async () => {
    const { row, trace, views } = await withGPU(async source => {
      const { exercise } = await import('/tests/gpu-tiles-browser.mjs')
      const { engine } = window.fixture
      const create = Function('return (' + source + ')(false, true)')()
      const trace = {}, row = { at: 0 }
      const timer = create(engine, trace)
      engine.flushFramebuffer() // pick up the newly instrumented encoders
      engine.beginFrame()
      timer.begin()
      const views = await exercise(window.fixture)
      timer.end(row)
      const drained = timer.close()
      engine.endFrame()
      await drained
      return { row, trace, views }
    }, installGpuProfile.toString(), { flight })
    assert.equal(trace.tileCounts, true)
    if (!flight) assert.equal(trace.timestampQuery, false)
    assert.equal(row.webgpu.tilesUnavailable, undefined)
    const summary = gpuSummary([row])
    assert.equal(summary.incompleteFrames, 0)
    assert.equal(summary.counts.unmeasuredIndirect, 0)
    const recorded = row.webgpu.passes.filter(p => p.tiles)
    assert.equal(recorded.length, views.length)
    let physical = 0
    for (const [i, { counts, label, phases, padding }] of views.entries()) {
      const pass = recorded[i]
      assert.equal(pass.label, label)
      assert.deepEqual(pass.tiles.levels.map(l => l.active), counts)
      const report = summary.byPass.find(p => p.name === 'compute / ' + label)
      assert.equal(report.tiles.useful, phases)
      assert.equal(report.tiles.padding, padding)
      assert.equal(pass.indirectWorkgroups, phases + padding)
      assert.equal(pass.workgroups, report.tiles.classification + phases + padding)
      assert(report.tiles.dense >= phases)
      physical += phases + padding
    }
    assert.equal(summary.counts.indirectWorkgroups, physical)
    assert.equal(summary.counts.workgroups, summary.counts.directWorkgroups + physical)
    console.log(JSON.stringify({ trace, counts: summary.counts, wide: recorded[3].tiles }))
  })
