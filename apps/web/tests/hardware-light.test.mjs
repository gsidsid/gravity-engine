// node tests/hardware-light.test.mjs --gpu
import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu')) test('hull and station surfaces stay stable through probe changes', async t => {
  const rows = await withGPU(async () => {
    const { compare } = await import('/tests/hardware-light-browser.mjs')
    return compare(window.fixture)
  })
  for (const row of rows) {
    t.diagnostic(JSON.stringify(row))
    assert.equal(row.probeStable, true)
    assert.equal(row.finite, true)
    assert(row.lit > 0)
    if (!row.station) assert(row.decals > 0 && row.decals < row.pixels)
    assert.deepEqual(row.tags, row.station ? [1, 2] : [9, 10])
    assert.deepEqual(row.changed, [0, 0, 0, 0])
    assert.deepEqual(row.textures, row.station ? ['inkFar', 'inkMap', 'land', 'marks', 'weather'] : ['inkFar', 'inkMap'])
    assert.deepEqual(row.attributes, ['position', 'normal', 'uv', 'uv2', 'color', ...(row.station ? [] : ['plate'])])
  }
  assert.equal(rows.length, 2)
})
