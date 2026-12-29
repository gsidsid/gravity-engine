import assert from 'node:assert/strict'
import test from 'node:test'
import { quads, tileIndices, tileLattice } from '../src/sandbox/land/tile.ts'
import { compact, deepSections, sectionBits } from '../src/sandbox/visibility/shallows.ts'

function shelf() {
  const heights = new Float32Array((quads + 1) ** 2).fill(-20)
  const coast = {
    x: 512, z: -256, surface: -5188, near: .12, ceiling: 2, surveyed: 20548,
    band: { from: 128, trough: 8, peak: 2, ceiling: 2 },
  }
  const eye = { x: 45, y: 16, z: 17 }
  function measure(offshore = () => true) {
    return deepSections(heights, 12288, 3072, 4096, eye, coast, offshore)
  }
  return { heights, coast, measure, eye }
}

test('one moving shoal protects every adjoining section, including all four shared corners', () => {
  const { heights, measure, coast } = shelf()
  assert.equal(measure(), 0xffff)
  for (const [i, j, keep] of [
    [0, 0, 1], [64, 64, 0x8000], [31, 33, 0x200],
    [32, 32, 0x0660], [16, 4, 3], [64, 48, 0x8800],
  ]) {
    const k = i + j * (quads + 1)
    for (const level of [coast.ceiling, 410, NaN]) {
      heights[k] = level
      assert.equal(measure(), 0xffff ^ keep)
    }
    heights[k] = -20
    assert.equal(measure(), 0xffff)
  }
})

test('every candidate needs its own off-tile crossing, full precision and a valid current grid', () => {
  const { heights, measure, eye, coast } = shelf()
  assert.equal(measure(() => false), 0)
  let count = 0
  const hidden = measure((x, z, right, far, limit, survey, pass) => {
    assert(x < right && z < far)
    assert.equal(limit, 2)
    assert.equal(survey, 20548)
    assert.equal(pass, coast.band)
    assert.equal(pass.peak, -20)
    count++
    return right < 15000
  })
  assert.equal(count, 16)
  assert.equal(hidden, 0x3333)
  assert.equal(deepSections(heights.subarray(1), 12288, 3072, 4096, eye, coast, assert.fail), 0)
  coast.near = .01
  assert.equal(measure(assert.fail), 0)
  coast.band = undefined
  assert.equal(measure(assert.fail), 0)
})

test('coast cuts preserve the order of diagonal and row draws including each skirt quad', () => {
  const row = tileIndices(), lattice = tileLattice()
  const cells = []
  for (let i = 0; i < row.length; i += 6) {
    const indices = row.slice(i, i + 6)
    const at = Array.from(indices, k => [lattice[3*k], lattice[3*k+2]])
    // A skirt lies on a physical edge. Its adjoining cell is on the inside.
    const [x,z] = [0,1].map(d => Math.min(63, Math.min(...at.map(p => p[d]))))
    cells.push({ x, z, indices })
  }
  for (const d of [0, 1, -1]) {
    if (d) cells.sort((a, b) => a.x - b.x + d * (a.z - b.z))
    const src = Uint16Array.from(cells.flatMap(t => [...t.indices]))
    const bits = sectionBits(src)
    const out = new Uint16Array(row.length + 12)
    for (const mask of [0, 0x80, 0x00ff, 0x359a, 0xffff]) {
      const first = d === -1 ? 11 : 0, end = cells.length - (d === 1 ? 212 : 0)
      const keep = cells.slice(first, end).filter(({ x, z }) =>
        !(mask & (1 << ((x >> 4) + ((z >> 4) << 2)))))
      out.fill(65535)
      const count = compact(out, 12, src, bits, 6 * first, 6 * (end - first), mask)
      assert.equal(count, keep.length * 6)
      assert.equal(out[11], 65535)
      assert.deepEqual(out.subarray(12, 12 + count), Uint16Array.from(keep.flatMap(t => [...t.indices])))
      if (count < src.length) assert.equal(out[count + 12], 65535)
    }
  }
})
