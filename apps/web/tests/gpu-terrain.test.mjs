// node tests/gpu-terrain.test.mjs --gpu
import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu')) test('both terrain grids shade local climate and keep open water clear of distant crowns', async () => {
  const rows = await withGPU(async () => {
    const { exercise } = await import('/tests/gpu-terrain-browser.mjs')
    return exercise(window.fixture)
  })
  const rgb = row => row.base.slice(0,3)
  const distance = (a,b) => Math.hypot(...a.map((value,i) => value - b[i]))
  for (const [id,row] of Object.entries(rows)) {
    assert.ok(rgb(row).some(c => c > 0), id + ' has no albedo')
    assert.ok(row.meta[1] > 0 && row.meta[2] > 0, id + ' has no light')
    const water = /pond|flooded/.test(id)
    const damp = id.endsWith('.damp')
    const soil = /\.(soil|globe|older|grass|sideGrass|dimGrass|valley|sand|covered|wash|frozen)$/.test(id)
    const distantLand = id.endsWith('.forest') || id.endsWith('.farCliff')
    if (id.endsWith('.probe')) assert.equal(row.light[3], 1, id)
    else assert.deepEqual(row.light, [0, 0, 0, soil ? .25 : distantLand ? .125 : 0], id)
    assert.equal(Math.round(255 * row.meta[3]),water ? 5 : damp ? 3 : 1,id + ' lost material kind')
    if (!water) assert.equal(Math.round(255 * row.meta[0]),damp ? 191 : 0,id + ' incorrect receiver')
    if (id.startsWith('tile.') && !water) {
      const contact = rows[id.replace('tile.', 'contact.')]
      assert.ok(distance(row.base,contact.base) < .01, id + ' changes across the contact boundary')
      assert.deepEqual(row.slope,contact.slope,id + ' normal changes across the contact boundary')
    }
  }
  const dry = rows['tile.soil']
  for (const stage of ['tile','contact']) {
    const soil = rows[stage + '.soil'], damp = rows[stage + '.damp']
    // The constant fixture crag isolates the turn of its slope. Use just
    // the high bytes of the octahedral normal for the spatial comparison.
    const next = rows[stage + '.nextCliff'].slope
    assert.ok(distance(next.slice(0,2),rows[stage + '.cliff'].slope.slice(0,2)) > .012,stage + ' repeats a cliff tile')
    assert.deepEqual(next,rows[stage + '.zoomCliff'].slope,stage + ' moved the rock with the lens')
    assert.deepEqual(next,rows[stage + '.farCliff'].slope,stage + ' moved the rock with the observer')
    const grass = rows[stage + '.grass']
    // One climate correction in both native terrain paths. A second
    // application would dim the same grass twice on crossing the seam.
    const shade = rows[stage + '.dimGrass'].meta[1]
    const expected = grass.meta[1] * (1 - .55 * .8 ** 2)
    assert.ok(grass.meta[1] > .1 && Math.abs(shade - expected) <= 2 / 255,
      stage + ' direct sunlight ' + shade + ' expected ' + expected)
    assert.notDeepEqual(rows[stage + '.sideGrass'].slope,grass.slope,stage + ' flattened turf')
    assert.deepEqual(rows[stage + '.valley'],soil,stage + ' moved snow below the snow line')
    assert.ok(rows[stage + '.dusting'].base[0] > soil.base[0],stage + ' lost the seasonal pack')
    assert.deepEqual(rows[stage + '.covered'],soil)
    assert.deepEqual(rows[stage + '.wash'],soil)
    assert.ok(damp.base.every((v,i) => v < soil.base[i]),stage + ' lost wet darkening or gloss')
  }
  for (const key of ['grass','sand','ash','ice','snow','forest','shore']) {
    const d = distance(rgb(rows['tile.' + key]),rgb(dry))
    assert.ok(d > .025, key + ' looks like soil (' + d + ')')
  }
  assert.ok(distance(rows['tile.cliff'].slope,dry.slope) > .05)
  assert.deepEqual(rows['tile.pond'], rows['tile.flooded'])
  assert.ok(rows['tile.pond'].base[3] < dry.base[3] * .5)
  assert.ok(rows['tile.probe'].light[0] > 0)
})
