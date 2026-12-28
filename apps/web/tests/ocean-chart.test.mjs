// Run explicitly with node tests/ocean-chart.test.mjs --gpu
import assert from 'node:assert/strict'
import test from 'node:test'

if (process.argv.includes('--gpu')) {
  test('moving the shelf edge across an unchanged seabed preserves the water material', async () => {
    const { probeOcean } = await import('../scripts/ocean-lens.mjs')
    const samples = await probeOcean({ chart: true })
    assert.equal(samples.length, 2)
    for (const { wind, crossings } of samples) {
      assert.equal(crossings.length, 6)
      for (const { metres, bed, change, mean } of crossings) {
        assert(change < .001, JSON.stringify({ wind, metres, bed, change }))
        assert(mean > .01 && mean < .55, JSON.stringify({ wind, metres, bed, mean }))
      }
      // The water must still show the difference between the original
      // bed and a shallower bar, even outside the wind survey.
      const at = bed => crossings.find(q => q.metres === 20 && q.bed === bed).mean
      assert(at(6) > at(0) + .005)
    }
  })
}
