import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
import { roof, roofSize } from '../src/sandbox/genesis/forest.ts'

// The reference canopy evaluated the widest lobe's power at every covered
// texel, even where no neighbouring tree could be occluded.
test('the crown envelope keeps every original height, gradient and cover rank', () => {
  for (const [seed, hash] of [
    [2026, 'f1edcbebca9f35cc5d59301c4010cf03227702fad2b0753d35f6b81b4d111510'],
    [0, '8887dc162fed17a0de2dbd8a8b44e0740da6961c40b9842c03c245bb32f45fad'],
    [0xffffffff, '2630f9e74e602e4c0a7067be8f810125391cdc5990256d896b4706b8a10cdc3e'],
  ]) {
    const bytes = roof(seed)
    assert.equal(bytes.byteLength, 4 * roofSize * roofSize)
    assert.equal(createHash('sha256').update(bytes).digest('hex'), hash, `seed ${seed}`)
  }
})
