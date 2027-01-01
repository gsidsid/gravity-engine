// node tests/gpu-industrial.test.mjs --gpu
import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu'))
  test('industrial WebGPU surfaces retain their rooms, survey, signal lights and handovers', async (t) => {
    const results = await withGPU(async () => {
      const { facades } = await import('/tests/gpu-industrial-browser.mjs')
      const district = await facades(window.fixture)
      const outpost = await facades(window.fixture, { streets: false })
      return { district, outpost, wgsl: window.fixture.ShaderLanguage.WGSL }
    })
    for (const name of ['district', 'outpost']) {
      const { engineState, stats, shift, turn, overlaps, gaps, misclassified } = results[name]
      t.diagnostic(JSON.stringify({ name, shift, turn, stats }))
      assert.equal(engineState.language, results.wgsl)
      assert.equal(engineState.cube, false)
      assert.ok(stats.near.glass > 8000)
      assert.equal(stats.near.toward, stats.near.glass)
      assert.ok(stats.near.levels > 20, 'the glass transmits room detail')
      assert.ok(turn > 0.01 && shift < 0.0005, 'parallax follows the observer across a chart rebase')
      assert.equal(stats.near.glass, stats.rebased.glass)
      for (const view of ['close', 'middle', 'approach']) {
        assert.ok(stats[view].glass > 1500 && stats[view].solid > 1500)
        assert.ok(stats[view].paints > 30, 'window and frame variation')
      }
      assert.ok(Math.abs(stats.tele.glass - stats.middle.glass) < 20, '4x lens at 4x the distance')
      assert.ok(stats.night.glow > 100 && stats.middle.glow > stats.night.glow)
      assert.ok(stats.night.levels > 25, 'individually lit rooms')
      for (const view of ['night', 'ice', 'rust']) {
        assert.equal(stats[view].glass, stats.middle.glass)
        assert.equal(stats[view].solid, stats.middle.solid)
      }
      assert.notEqual(stats.ice.colour, stats.middle.colour)
      assert.notEqual(stats.rust.colour, stats.middle.colour)
      assert.equal(stats.gone.glass + stats.gone.solid, 0)
      assert.ok(Math.abs(stats.partial.glass / stats.middle.glass - 0.5) < 0.04)
      assert.deepEqual([overlaps, gaps, misclassified], [0, 0, 0])
      assert.equal(stats.panels.glass, 0)
      assert.ok(stats.panels.paints > 20)
      assert.ok(
        stats.sign.levels > 20 && stats.sign.glow > 100,
        'the enamel mask prints a luminous entrance sign',
      )
      assert.ok(
        stats.pad.solid > 6000 && stats.pad.solid < 8000 && stats.pad.glow > 1,
        'clipped, lit octagon',
      )
      assert.ok(stats.beacon.glow > 9000)
    }
    const a = results.district.stats.near,
      b = results.outpost.stats.near
    assert.ok(a.sun < 0.12 * b.sun && a.sky < 0.72 * b.sky, 'packed survey occludes nearby hardware')
    assert.equal(a.glass, b.glass)
  })
