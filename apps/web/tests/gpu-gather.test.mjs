// node tests/gpu-gather.test.mjs --gpu
import test from 'node:test'
import assert from 'node:assert/strict'
import { withGPU } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu'))
  test('native path gathering preserves raster history and resting samples across odd tile edges', async () => {
    const rows = await withGPU(async () => {
      const { exercise } = await import('/tests/gpu-gather-browser.mjs')
      return exercise(window.fixture)
    })
    console.log(JSON.stringify(rows))
    assert.equal(rows.length, 9)
    const by = Object.fromEntries(rows.map(r => [r.mode, r]))
    for (const row of rows) {
      assert(row.clear > 0, row.mode)
      assert.equal(row.classification, 0, row.mode)
      for (let i = 0; i < 3; i++)
        assert(row.peak[i] <= .003 && row.mean[i] < .00015, JSON.stringify(row))
    }
    assert(by.reproject.mixed && by.still.capped && by.moving.capped)
    assert(by.rest.rest && by.rest.mixed && by.borrow.rest && by.poison.rest)
    for (const mode of ['reset', 'borrow', 'poison', 'outside', 'edge'])
      assert.equal(by[mode].mixed, 0, mode)
  })
