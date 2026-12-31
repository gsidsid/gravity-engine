import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPUPage } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu'))
  test('shared high-DPI device survives remount and aborted preparation before replacement', async t => {
    const result = await withGPUPage(async page => {
      const client = await page.context().newCDPSession(page)
      await client.send('Emulation.setDeviceMetricsOverride', {
        width: 960, height: 540, deviceScaleFactor: 2, mobile: false,
      })
      return page.evaluate(async () => {
        const { lifecycle } = await import('/tests/raysynapse-device-browser.mjs')
        return lifecycle()
      })
    }, { autoOpen: false, timeout: 75000 })
    t.diagnostic(JSON.stringify(result))
    assert.deepEqual(result.frames, Array(5).fill([1921, 1081, 1, 2]))
    assert.deepEqual(result.counts, [0, 0, 0, 0, 0, 0])
    assert.deepEqual(result.errors, ['device-lost'])
    assert.ok(result.aborted && result.separate)
  })
