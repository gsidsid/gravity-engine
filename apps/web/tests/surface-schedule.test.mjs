// node tests/surface-schedule.test.mjs --gpu
import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu')) {
  test('material strips share a frame budget and publish only after all levels are submitted', async t => {
    const result = await withGPU(async () => {
      const { canvas, engine, scene, device, read } = window.fixture
      const { substances, groundSubstances, substancesReady, substanceProgress, advanceSubstances } =
        await import('/src/sandbox/light/substance.ts')
      if (!substancesReady(scene)) throw Error('Unavailable before any request')
      canvas.dataset.launch = 'preparing'
      const port = substances(scene), soil = groundSubstances(scene, -1)
      if (port !== substances(scene) || soil !== groundSubstances(scene, -1) || soil === port)
        throw Error('Requests for the same library should share a bake')
      const requests = new Map([[0, port], [-1, soil]])
      const trace = [], passes = new WeakSet()
      const begin = GPUCommandEncoder.prototype.beginComputePass
      const dispatch = GPUComputePassEncoder.prototype.dispatchWorkgroups
      let count = 0, groups = 0, batches = 0
      GPUCommandEncoder.prototype.beginComputePass = function (descriptor) {
        const pass = begin.call(this, descriptor)
        if (descriptor?.label === 'Surfaces • generator') {
          passes.add(pass)
          batches++
        }
        return pass
      }
      GPUComputePassEncoder.prototype.dispatchWorkgroups = function (x, y = 1, z = 1) {
        if (passes.has(this)) {
          count++
          groups += x * y * z
        }
        return dispatch.call(this, x, y, z)
      }
      try {
        while (!substancesReady(scene)) {
          engine.beginFrame()
          const i = trace.length
          const launch = i < 16
          if (!launch) delete canvas.dataset.launch
          count = groups = batches = 0
          scene.onBeforeRenderObservable.notifyObservers(scene)
          if (launch) {
            if (batches) throw Error('Cold scene acquired the launch budget')
            // Supply controlled samples to both sides of the hysteresis.
            const painted = advanceSubstances(scene, [undefined, 5, 120, 120, 30][i] ?? (i ? 5 : undefined))
            if (painted !== !!batches) throw Error('Incorrect admission result')
          }
          scene.onBeforeRenderObservable.notifyObservers(scene)
          if (advanceSubstances(scene)) throw Error('Second admission in one frame')
          if (!batches) {
            engine.endFrame()
            await new Promise(done => setTimeout(done, 10))
            continue
          }
          const { last } = substanceProgress(scene)
          if (batches !== 1 || !count || last.dispatches !== count || last.workgroups !== groups)
            throw Error('Recorded work differs from dispatched work')
          const maps = requests.get(last.ground)
          if (maps.ready || substancesReady(scene)) throw Error('Published before submit')
          trace.push({ ...last, launch })
          engine.endFrame()
          await device.queue.onSubmittedWorkDone()
          if (!i) for (const map of [maps.grain, maps.finish]) {
            const quarter = await read(map, { level: 8 })
            if (!quarter.slice(0, 16).some(Boolean) || quarter.slice(16).some(Boolean) ||
                (await read(map, { level: 9 })).some(Boolean) || (await read(map, { level: 8, z: 1 })).some(Boolean))
              throw Error('First strip must reduce exactly one of four mip rows on layer zero')
          }
        }
      } finally {
        GPUCommandEncoder.prototype.beginComputePass = begin
        GPUComputePassEncoder.prototype.dispatchWorkgroups = dispatch
      }
      if (!port.ready || !soil.ready || substances(scene) !== port || groundSubstances(scene, -1) !== soil ||
          advanceSubstances(scene)) throw Error('Repeated request after completion')
      for (const { grain, finish } of requests.values()) for (const map of [grain, finish]) {
        for (let z = 0; z < 7; z++) {
          if (!(await read(map, { z, level: 10 })).some(Boolean)) throw Error('Missing final mip')
        }
      }
      return { trace, ...substanceProgress(scene) }
    })
    const { trace, ready, pending, completedRows, totalRows, dispatches, workgroups } = result
    t.diagnostic(JSON.stringify({ strips: trace.length, dispatches, workgroups,
      peak: Math.max(...trace.map(s => s.workgroups)), last: result.last }))
    assert.ok(ready)
    assert.equal(pending, 0)
    assert.equal(totalRows, 2 * 7 * 1024)
    assert.equal(completedRows, totalRows)
    assert.deepEqual(trace.slice(0, 5).map(s => s.rows), [256, 512, 256, 128, 128])
    assert.equal(dispatches, trace.reduce((sum, s) => sum + s.dispatches, 0))
    assert.equal(workgroups, trace.reduce((sum, s) => sum + s.workgroups, 0))
    assert.ok(trace.some(s => !s.launch))
    assert.equal(new Set(trace.map(s => s.frame)).size, trace.length)
    for (const ground of [0, -1]) {
      let row = 0
      for (const s of trace.filter(s => s.ground === ground)) {
        assert.equal(s.layer * 1024 + s.from, row)
        assert.ok(s.from + s.rows <= 1024)
        assert.ok(s.workgroups <= (s.launch ? 4782 : 1202))
        row += s.rows
      }
      assert.equal(row, 7 * 1024)
    }
  })
}
