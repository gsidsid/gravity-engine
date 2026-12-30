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

if (process.argv.includes('--gpu'))
  test('replay planet remains anchored to the viewing direction as the observer moves', async t => {
    const views = await withGPU(async () => (await import('/tests/gpu-fleet-browser.mjs')).sky(window.fixture))
    t.diagnostic(JSON.stringify(views))
    const { planet, shifted, space } = views
    assert.ok(planet.sum > space.sum*2 && planet.peak > .1 && space.peak > .01)
    assert.ok(Math.abs(planet.sum-shifted.sum) < planet.sum*.01)
  })
