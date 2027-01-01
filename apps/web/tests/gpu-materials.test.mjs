import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu')) {
  const flight = [0, 255, 0], presentation = [255, 0, 255]
  for (const first of ['flight', 'presentation']) {
    test('WGSL flight plugins and presentation materials coexist when ' + first + ' starts first', async () => {
      const pixels = await withGPU(async flightFirst => {
        const { compare } = await import('/tests/gpu-materials-browser.mjs')
        return compare(flightFirst)
      }, first === 'flight', { autoOpen: false })
      const [a, b] = first === 'flight' ? [flight, presentation] : [presentation, flight]
      assert.deepEqual(pixels, [a, b, a, a])
    })
  }
}
