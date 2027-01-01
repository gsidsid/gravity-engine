// node tests/gpu-tiles.test.mjs --gpu
import test from 'node:test'
import assert from 'node:assert/strict'
import { withGPU } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu'))
  test('indirect dispatch visits every active tile and phase once across growth, empty and reused views', async () => {
    const rows = await withGPU(async () => {
      const { exercise } = await import('/tests/gpu-tiles-browser.mjs')
      return exercise(window.fixture)
    })
    console.log(JSON.stringify(rows))
    const by = Object.fromEntries(rows.map(row => [row.label, row]))
    assert.equal(by.single.phases, 1 + 4 + 16 + 64)
    assert.deepEqual(by.odd.counts, by.repeat.counts)
    assert.deepEqual(by.wide.counts, [66049, 16641, 4225, 1089])
    assert(by.wide.padding > 0)
    assert.equal(by.empty.phases + by.end.phases, 0)
    assert.deepEqual(by.corners.counts, [4, 4, 4, 4])
    assert.deepEqual(by.row.counts, [13, 7, 4, 2])
    assert.deepEqual(by.column.counts, by.row.counts)
  })
