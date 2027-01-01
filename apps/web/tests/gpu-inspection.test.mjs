import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu'))
  test('one-colour port inspections retain rooms, task lights, relief, terrain and live probe isolation', async () => {
    const { size, stats, turn, spill, capture, reflection, programs, wgsl } = await withGPU(
      async () => {
        const { inspect } = await import('/tests/gpu-inspection-browser.mjs')
        return { ...(await inspect(window.fixture)), wgsl: window.fixture.ShaderLanguage.WGSL }
      },
    )
    for (const [name, s] of Object.entries(stats)) {
      assert.equal(programs[name][0], wgsl, name)
      assert.ok(s.count > 0.82 * size * size, name + ' incomplete surface')
      assert.ok(s.tones > 18, name + ' constant shading')
    }
    assert.ok(stats.sign.max - stats.sign.min > 140, 'unreadable signs')
    assert.ok(
      stats.launch.tones > 50 && stats.soil.r > stats.soil.b,
      'Caldera lost its landing chart or oxide',
    )
    assert.ok(stats.steel.tones > 80)
    assert.notEqual(stats.steel.b, stats.deposit.b)
    assert.ok(turn > 1 && reflection > 2 && capture < 0.002, 'parallax or probe feedback')
    assert.ok(stats.night.r < stats.offices.r * 0.85 && stats.night.max > 120, 'unlit office interiors')
    assert.ok(
      spill > 5 && stats.lamp.r > 2 * stats.closed.r && stats.lamp.r > stats.lamp.b,
      'missing amber work lights',
    )
  })
