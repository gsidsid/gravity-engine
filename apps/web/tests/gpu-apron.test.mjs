import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from './gpu-fixture.mjs'

// Commission real sheets, paint and geometry while substituting the smaller
// surface library and camera prepared in gpu-apron-browser.
const plugin = {
  name: 'apron-fixture',
  enforce: 'pre',
  transform(source, id) {
    if (id.endsWith('/light/pipeline.ts'))
      return source.replace('=> pipelines.get(scene)', '=> scene.apronView ?? pipelines.get(scene)')
    if (id.endsWith('/light/substance.ts'))
      return source.replace(
        'return request(scene, 0)',
        'return scene.apronLibrary ?? request(scene, 0)',
      )
  },
}

if (process.argv.includes('--gpu'))
  test('runways, lanes and edge roads stay registered through zoom, relocation and light changes', async () => {
    const { stats, programs, shift, zoom, roads, size } = await withGPU(
      async () => {
        const { aprons } = await import('/tests/gpu-apron-browser.mjs')
        return aprons(window.fixture)
      },
      undefined,
      { plugins: [plugin] },
    )
    const n = size * size
    assert.equal(Object.keys(programs).length, 5)
    for (const [name, p] of Object.entries(programs)) {
      assert.equal(p.language, 1, name + ' WGSL')
      assert.equal(p.order, 1, name + ' cutout')
    }
    for (const site of ['range', 'ice', 'copper']) {
      for (const pose of ['Close', 'Approach', 'Lift', 'Zoom', 'Night', 'Rebased']) {
        const row = stats[site + pose]
        assert.ok(row.solid >= 0.94 * n, site + pose + ' incomplete surface')
        assert.ok(row.strokes > 35, site + pose + ' missing stencils')
        assert.ok(row.tones > 45, site + pose + ' flat paint')
      }
      assert.ok(stats[site + 'Far'].solid > 0.3 * n)
      assert.ok(stats[site + 'Skim'].solid > 0.7 * n)
      assert.ok(stats[site + 'Skim'].strokes > 25)
      assert.ok(stats[site + 'Night'].glow > stats[site + 'Close'].glow + 100)
      assert.ok(Math.abs(stats[site + 'Partial'].solid / n - 0.42) < 0.01, site + ' partial coverage')
      assert.equal(stats[site + 'Gone'].solid, 0, site + ' hidden')
    }
    for (const x of [...shift, ...zoom]) assert.ok(x < 1.5, 'drifting pigment ' + x)
    assert.ok(roads[0] > 2, 'missing surveyed road')
    assert.equal(roads[1], 0, 'retired road still visible')
    for (const key of ['Hot', 'Cold', 'HotAgain', 'Base']) {
      const row = stats['range' + key]
      assert.equal(row.solid, n)
      assert.equal(row.hot, key.startsWith('Hot') ? n : 0, key + ' floor class')
    }
  })
