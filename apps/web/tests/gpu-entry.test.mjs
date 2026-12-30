import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu'))
  test('both entry shields respond to heat, preserve surface IDs and leave the pilot unobstructed', async () => {
    const { rows, radiance } = await withGPU(async () => (await import('/tests/gpu-entry-browser.mjs')).exercise(window.fixture))
    assert.equal(rows.length,12)
    for (const r of rows) {
      assert.deepEqual(r.tags,[r.reveal ? r.kind === 3 ? 10 : 9 : 0])
      assert.ok(Number.isFinite(r.peak))
      if (r.kind === 7) assert.equal(r.peak > .1, Boolean(r.heat && r.reveal))
    }
    assert.equal(radiance[0],0)
    assert.ok(radiance[1] > 1)
  })
