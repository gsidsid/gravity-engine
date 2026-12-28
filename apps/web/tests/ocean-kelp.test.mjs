// Run explicitly with node tests/ocean-kelp.test.mjs --gpu
import assert from 'node:assert/strict'
import test from 'node:test'

if (process.argv.includes('--gpu')) {
  test('the shallow shelf keeps its tone and variation without rows of dark spots or parallel streaks', async () => {
    const { probeOcean } = await import('../scripts/ocean-lens.mjs')
    const [gale, calm] = await probeOcean({ kelp: true })
    assert.deepEqual(calm.beds.map(view => view.pixel), [1, 2, 3, 4, 6, 8.5, 12, 16, 23])
    for (const m of calm.beds) {
      // Measure the material before lighting. Painting out dark beds or
      // blurring the whole view could remove the grid just as effectively.
      assert.ok(m.mean > .053 && m.mean < .072, JSON.stringify(m))
      assert.ok(m.spread > (m.pixel <= 3 ? .005 : .0025), JSON.stringify(m))
      // Turning a regular grid into tilted tramlines is also conspicuous.
      assert.ok(m.axis < .22, JSON.stringify(m))
    }
    // Measure only footprints over which this last octave dominated.
    // On the previous bed the mean across both axes was .079.
    const distant = calm.beds.filter(view => view.pixel >= 12)
    const locked = distant.reduce((sum, view) => sum + view.rows + view.columns, 0) / (2 * distant.length)
    assert.ok(locked < .04, String(locked))
    for (const m of gale.beds) {
      assert.ok(m.mean > .09 && m.mean < .18, JSON.stringify(m))
      assert.ok(m.spread > .009, JSON.stringify(m))
    }
  })
}
