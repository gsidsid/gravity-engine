import assert from 'node:assert/strict'
import test from 'node:test'
import { gravelBed } from '../src/sandbox/land/gravel.ts'
import { withGPU } from './gpu-fixture.mjs'

test('each gravel map retains slopes, fine grains and open ground across seeds', () => {
  for (const seed of [0, 77, 1234, 4_000_000_000]) {
    const pixels = gravelBed(seed, 128)
    let clear = 0, grains = 0, shapes = 0
    for (let i = 0; i < pixels.length; i += 4) {
      const rank = pixels[i+2]
      if (rank === 0) clear++
      if (rank >= 225) grains++
      if (rank > 0 && (pixels[i] !== 128 || pixels[i+1] !== 128)) shapes++
    }
    assert.ok(clear && grains && shapes > 500, JSON.stringify({ seed, clear, grains, shapes }))
  }
})

// node tests/desert-floor.test.mjs --gpu
// Pair each draw with exactly the same lens, bed, light, coordinates and
// geometry. Disable the gravel texel or the bed to isolate each contribution.
if (process.argv.includes('--gpu')) test('fine gravel passes to pigment, then unmarked sand on both terrain grids', async () => {
  const pixels = [.004,.022,.052,.08,.11,.3,.54,.98,1.4]
  const rows = await withGPU(async pixels => {
    const { exercise } = await import('/tests/gpu-terrain-browser.mjs')
    const profiles = {}
    for (const pixel of pixels) for (const mode of ['fine','bed','sand']) {
      profiles[mode + pixel] = {
        pixel, arid:[0,1,0,0], range:100, gravel:mode === 'fine', cover:mode !== 'sand',
      }
    }
    return exercise(window.fixture, false, profiles)
  }, pixels)
  for (const grid of ['tile.', 'contact.']) for (const p of pixels) {
    const fine = rows[grid+'fine'+p], bed = rows[grid+'bed'+p], sand = rows[grid+'sand'+p]
    assert.equal(Math.round(255*fine.meta[3]),1)
    if (p < .108) assert.notDeepEqual(fine.slope,bed.slope,grid+p)
    else assert.deepEqual(fine,bed,grid+p)
    if (p < .96) assert.notDeepEqual(bed.base,sand.base,grid+p)
    else assert.deepEqual(bed,sand,grid+p)
  }
})
