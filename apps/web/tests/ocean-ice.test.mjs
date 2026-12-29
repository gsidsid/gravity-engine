// node tests/ocean-ice.test.mjs --gpu
import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu')) test('opaque ice skips water shading without losing material channels', async t => {
  const rows = await withGPU(async () => {
    const { compare } = await import('/tests/ocean-ice-browser.mjs')
    return compare(window.fixture)
  })
  t.diagnostic(JSON.stringify(rows))
  assert(rows.some(row => row.tags[1] > 0 && row.tags[5] > 0))
  assert(rows.some(row => row.metres < .2 && row.shadow > 100))
  assert(rows.some(row => row.tags[6] > 0))
  for (const row of rows) {
    assert.equal(row.tags[0], undefined)
    assert.deepEqual(row.exact, [0, 0, 0, 0])
  }
})
