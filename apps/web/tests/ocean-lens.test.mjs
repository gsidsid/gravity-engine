// Run explicitly with node tests/ocean-lens.test.mjs --gpu
import assert from 'node:assert/strict'
import test from 'node:test'

if (process.argv.includes('--gpu')) {
  test('the same patches of water retain their foam and colour through the lens cutoffs', async () => {
    const { probeOcean } = await import('../scripts/ocean-lens.mjs')
    const [storm, calm] = await probeOcean()
    // The per-pixel footprint moves by 0.2% across each handoff. Losing
    // the middle band used to shift linear luminance by .030 in a gale.
    for (const { wind, joins, zoom } of [storm, calm]) {
      assert.deepEqual(joins.map(j => j.pixel), [.4, .7, .9, 6, 40])
      for (const { pixel, change, degrees } of joins) {
        assert.ok(change < .001, JSON.stringify({ wind, pixel, change }))
        // At .4 the foam used to lose its relief in one step. On a
        // stormy sea the mean change in direction was .069 degrees.
        assert.ok(degrees < .02, JSON.stringify({ wind, pixel, degrees }))
      }
      for (const view of zoom) {
        assert.ok(view.tone > .025 && view.tone < .23, JSON.stringify(view))
        if (view.pixel >= 4) assert.ok(view.bright < 100, JSON.stringify(view))
      }
    }
    // An empty or blurred output could also pass the continuity check.
    // Keep resolved bubbles, the wind contrast, and calm-water structure.
    const [close, , medium, distant] = storm.zoom
    assert.ok(close.bright > 100 && close.detail > .005)
    assert.ok(calm.zoom[0].detail > .0005)
    assert.ok(distant.tone > 1.3 * calm.zoom[3].tone)
    assert.ok(Math.abs(distant.tone - medium.tone) < .02)
    assert.ok(calm.zoom[3].detail < .0045)
  })
}
