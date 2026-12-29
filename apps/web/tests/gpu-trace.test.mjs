// node tests/gpu-trace.test.mjs --gpu
import test from 'node:test'
import assert from 'node:assert/strict'
import { withGPU } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu'))
  test('the native light path preserves all three signals through a city handoff and history reuse', async () => {
    const rows = await withGPU(async () => {
      const { exercise } = await import('/tests/gpu-trace-browser.mjs')
      return exercise(window.fixture)
    })
    console.log(JSON.stringify(rows))
    assert.equal(rows.length, 5)
    for (const row of rows) {
      assert(row.active > 80 && row.clear && row.ship && row.lit, JSON.stringify(row))
      assert.equal(row.classification, 0, row.mode)
      for (let i = 0; i < 3; i++)
        assert(row.peak[i] <= .003 && row.mean[i] < .00015, JSON.stringify(row))
    }
    assert(rows[0].far && !rows[0].hit)
    assert(rows[1].hit && rows[2].hit && rows[3].hit)
    assert(rows[4].rest > 20 && rows[4].rest < rows[4].active)
  })
