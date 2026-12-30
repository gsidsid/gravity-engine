// GRAVITY_BROWSER=chromium node tests/grove-storage.test.mjs --gpu
import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu'))
  test('branch slots draw like full uploads on initial growth, reordering and replacement', async () => {
    const proof = await withGPU(async () => {
      const { compareGrove } = await import('/tests/grove-storage-browser.mjs')
      return compareGrove()
    })
    assert.equal(proof.initial, 0, 'vacant slots need no zero-filled upload')
    assert.equal(proof.expected.length, 3)
    assert.deepEqual(proof.writes.filter(w => !w.index).map(({ offset, size }) => ({ offset, size })), proof.expected)
    assert.ok(proof.expected.some(w => w.size < proof.capacity), 'unused slot suffix was exercised')
    assert.deepEqual(proof.writes.filter(w => w.index).map(w => w.size), proof.checks.map(c => c.expected * 4))
    for (const check of proof.checks) {
      assert.ok(check.ink > 30, 'empty forest picture')
      assert.equal(check.changed, 0, 'every output byte must match')
      assert.equal(check.bound, check.expected)
    }
  })
