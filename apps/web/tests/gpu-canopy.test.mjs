import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu')) test('the native canopy picker follows turns, zoom and return in one submission', async () => {
  const { counts, pixel, sparse } = await withGPU(async () => (await import('/tests/gpu-canopy-browser.mjs')).exercise(window.fixture))
  assert.deepEqual(sparse,[1,0,1,0,1,1,1,1,1,1].map(n => [6,n,0,0,0]))
  assert.ok(counts[0] > counts[1] && counts[1] > 0 && counts[2] > counts[0])
  assert.equal(counts[3],0)
  assert.equal(counts[4],counts[2])
  assert.ok(counts[6] > counts[5])
  assert.deepEqual(counts.slice(5), [counts[0], counts[6], counts[0], counts[6], counts[0]])
  assert.deepEqual(pixel,[255,128,64,255])
})

if (process.argv.includes('--gpu')) test('tree and understory draws use disjoint stable IDs through snow, zoom and empty views', async()=>{
  const { counts, pixel } = await withGPU(async () => (await import('/tests/gpu-canopy-browser.mjs')).exercise(window.fixture,true))
  assert.equal(counts[3],0)
  assert.ok(counts[2]>counts[0]&&counts[0]>counts[1]&&counts[1]>0)
  assert.deepEqual(pixel,[255,128,64,255])
})
