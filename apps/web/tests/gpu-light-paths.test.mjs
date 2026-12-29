// node tests/gpu-light-paths.test.mjs --gpu
import test from 'node:test'
import assert from 'node:assert/strict'
import { withGPU } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu'))
  test('tiled lighting matches dense paths, history and wavelets through visibility and camera changes', async () => {
    const rows = await withGPU(async () => {
      const { exercise } = await import('/tests/gpu-light-paths-browser.mjs')
      return exercise(window.fixture)
    })
    console.log(JSON.stringify(rows))
    assert.equal(rows.length, 14)
    for (const row of rows) {
      assert.equal(row.changes, 0, JSON.stringify(row))
      if (row.mode === 'empty') assert.equal(row.active, 0)
      else assert(row.lit > 0, JSON.stringify(row))
      if (row.mode === 'full' || row.mode === 'covered') assert.equal(row.active, row.w * row.h)
      if (row.mode === 'islands' || row.mode === 'shift') assert(row.active < row.w * row.h / 2)
      if (row.mode === 'turn' || row.mode === 'covered') assert.equal(row.history, 0)
    }
    assert(rows.some(row => row.history > 0))
  })
