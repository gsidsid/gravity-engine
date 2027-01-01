// node tests/gpu-gather.test.mjs --gpu [--require-reference]
import test from 'node:test'
import assert from 'node:assert/strict'
import { withLightControl } from './light-oracle.mjs'

if (process.argv.includes('--gpu'))
  test('native path gathering preserves history and resting samples across odd tile edges', async t => {
    const rows = await withLightControl('gather', t)
    console.log(JSON.stringify(rows))
    assert.equal(rows.length, 9)
    const by = Object.fromEntries(rows.map(r => [r.mode, r]))
    for (const row of rows) assert(row.clear > 0, row.mode)
    assert(by.reproject.mixed && by.still.capped && by.moving.capped)
    assert(by.rest.rest && by.rest.mixed && by.borrow.rest && by.poison.rest)
    for (const mode of ['reset', 'borrow', 'poison', 'outside', 'edge'])
      assert.equal(by[mode].mixed, 0, mode)
  })
