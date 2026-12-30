import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu'))
  test('fleet instance rows control intact, hot and missing hulls on the native PBR path', async t => {
    const result = await withGPU(async () => (await import('/tests/gpu-fleet-browser.mjs')).hull(window.fixture))
    t.diagnostic(JSON.stringify(result))
    assert.ok(result.intact.pixels > 1000)
    assert.ok(result.hot.power > result.intact.power)
    assert.equal(result.missing.pixels, 0)
  })
