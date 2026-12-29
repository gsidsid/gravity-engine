import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu')) {
  test('WebGPU releases late devices after a startup timeout or an unmount during restoration', async () => {
    const result = await withGPU(async () => {
      const { testStart } = await import('/tests/gpu-startup-browser.mjs')
      return testStart()
    }, undefined, { autoOpen: false, timeout: 30000 })
    assert.deepEqual(result, {
      presentationLimits: [],
      never: { engines: 0, active: false },
      delayed: { engines: 0, active: false },
      late: 'destroyed',
      after: { engines: 1, active: 'webgpu', current: true },
      retired: { reason: 'destroyed', engines: 0 },
    })
  })
}
