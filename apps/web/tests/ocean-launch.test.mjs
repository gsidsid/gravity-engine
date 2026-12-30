// node tests/ocean-launch.test.mjs --gpu
import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu')) for (const dry of [true, false]) {
  test((dry ? 'inland' : 'coastal') + ' departure prepares the first real ocean view', async () => {
    const result = await withGPU(async dry => {
      const { exercise } = await import('/tests/ocean-launch-browser.mjs')
      return exercise(window.fixture, dry)
    }, dry, { width: 64, height: 64 })
    const { first, blocked, linked, ready, coast, requests, layouts, changes, late, sea } = result
    const diagnostic = JSON.stringify(result)
    assert.equal(requests, 4, diagnostic)
    assert.deepEqual(layouts.sort(), [
      [0, 15, 15, 15, 15], [0, 15, 15, 15, 15], [8, 0, 0, 0, 0], [8, 0, 0, 0, 0],
    ], diagnostic)
    assert.notEqual(changes[0].id, changes[1].id, diagnostic)
    for (const [i, selected] of changes.entries()) {
      assert.equal(selected.open, i % 2 === 0, diagnostic)
      assert.deepEqual(selected, changes[i % 2], diagnostic)
      assert.deepEqual(selected.samplers, changes[0].samplers, diagnostic)
    }
    assert.deepEqual(late, [], diagnostic)
    for (const frame of [first, blocked]) {
      assert.equal(frame.prepared || frame.drawn, false, diagnostic)
      assert.equal(frame.film, 0, diagnostic)
    }
    assert.equal(linked.drawn, false, diagnostic)
    assert.equal(ready.prepared, true, diagnostic)
    assert.equal(ready.drawn, !dry, diagnostic)
    if (dry) assert.equal(ready.visits, 0, diagnostic)
    else assert.equal(linked.film, 0, diagnostic)
    assert.equal(coast.drawn, true, diagnostic)
    assert(sea > 0, diagnostic)
    assert(result.firstIce > 0, diagnostic)
  })
}
