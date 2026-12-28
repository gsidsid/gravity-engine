import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
import { crag } from '../src/sandbox/land/outcrop.ts'

// Digests of both layers from the original, per-pixel nine-wedge search.
// Include empty columns, centres on joints, wrapped edges and production size.
test('crag scanlines preserve the original facets, grooves, slopes and beds', () => {
  for (const [size, seed, hash] of [
    [1, 2026, 'a00c021d623eb439157d6a62f8042568cbf6ae2d418f772633335062058f8b90'],
    [7, 2026, '1c9bd5eaf47e1a372b7281c51f7c073d7359d74a0c2b07602b46e80ba10bd4a9'],
    [64, 2026, '32b1b6edecc5e878eb3706654decf73f6f6f35554c06dc86136ab944060b6c1f'],
    [173, 2026, '8649ce5587ebc0133b7bbf051faabdcf603095cf36bd2934c8781e95396cb781'],
    [512, 2026, '6c4228a864f724bd7b572ec924d436f17292744d32f2c971c48bec69bed943ca'],
    [512, 0xffffffff, 'd73c26c68136f7fa7b8621d134308d9677c9a6bbbd78e71f31b3744a217e874d'],
  ]) {
    const bytes = crag(seed, size)
    assert.equal(bytes.byteLength, 8 * size * size)
    assert.equal(createHash('sha256').update(bytes).digest('hex'), hash, `size ${size}, seed ${seed}`)
  }
})
