// node tests/gpu-trace.test.mjs --gpu [--require-reference]
import test from 'node:test'
import assert from 'node:assert/strict'
import { withLightControl } from './light-oracle.mjs'

if (process.argv.includes('--gpu'))
  test('the native light path preserves all three signals through a city handoff and history reuse', async t => {
    const rows = await withLightControl('trace', t)
    console.log(JSON.stringify(rows))
    assert.equal(rows.length, 5)
    for (const row of rows) assert(row.active > 80 && row.clear && row.ship && row.lit, JSON.stringify(row))
    assert(rows[0].far && !rows[0].hit)
    assert(rows[1].hit && rows[2].hit && rows[3].hit)
    assert(rows[4].rest > 20 && rows[4].rest < rows[4].active)
  })
