import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu'))
  test('both lighting paths retain material codes, local heat, weather and illumination on odd grids', async (t) => {
    const shots = await withGPU(async () => {
      const { exercise } = await import('/tests/gpu-shade-browser.mjs')
      return exercise(window.fixture)
    })
    for (const row of shots) {
      t.diagnostic(JSON.stringify(row))
      assert.ok(row.material.every((v, i) => Math.abs(v - [165, 30, 191, 255][i] / 255) < 0.001))
      assert.ok(Math.abs(row.glazing - 19 / 255) < 0.001)
      assert.ok(row.ship > 0.01 && row.land === 0)
      assert.ok(row.drift < 0.95 && row.dust > 0.001 && row.storm > 0.01)
      assert.ok(row.low > row.mid && row.mid > 0 && row.high === 0)
      assert.ok(row.night > 0.01 && row.orbit > 0.005 && row.probe > 0.001)
      assert.equal(row.stable, 0)
    }
  })
