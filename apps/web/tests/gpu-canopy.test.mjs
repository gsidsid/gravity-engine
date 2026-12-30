import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu')) test('the native canopy picker follows turns, zoom and return in one submission', async () => {
  const { counts, pixel } = await withGPU(async () => (await import('/tests/gpu-canopy-browser.mjs')).exercise(window.fixture))
  assert.ok(counts[0] > counts[1] && counts[1] > 0 && counts[2] > counts[0])
  assert.equal(counts[3],0)
  assert.equal(counts[4],counts[2])
  assert.deepEqual(pixel,[255,128,64,255])
})
