import assert from 'node:assert/strict'
import test from 'node:test'
import { refine } from '../src/sandbox/land/detail.ts'
import { grid, triangle } from '../src/sandbox/land/field.ts'
import { soilBytes } from '../src/sandbox/simulation/survey.ts'

const data = {
  theme: 'meadow', seed: 2026, axis: Float64Array.of(-256, 256),
  vertices: new Float32Array(4 * 4).fill(.5),
  biomes: new Float32Array(8 * 4).fill(.25),
}
const base = grid(data)

test('all 65,536 soil byte pairs retain their exact Float32 layers on upload and reuse', () => {
  const n = 257, size = n * n * soilBytes
  const axis = Float64Array.from({ length: n }, (_, i) => i - 128)
  const detail = {
    east: axis, south: axis, vertices: new Float32Array(4 * n * n),
    biomes: new Float32Array(8 * n * n),
  }
  let prior
  for (const offset of [0, 1, 2]) {
    const soils = new Uint8Array(new ArrayBuffer(offset + size), offset)
    let word = 0
    // Leave the feathered rim alone. These code words all reach the
    // unblended path, including a zero in the high half of a pair.
    for (let j = 24; j <= 232; j++) for (let i = 24; i <= 232; i++) {
      const at = (j * n + i) * soilBytes
      for (let c = 0; c < soilBytes; c += 4) {
        const code = word + 131 * c + 17 * offset
        soils[at + c] = code
        soils[at + c + 1] = code >>> 8
        soils[at + c + 2] = code + 1
        soils[at + c + 3] = (code + 1) >>> 8
      }
      word += 2
    }
    assert.ok(word >= 65536)
    const high = refine(data, base, { ...detail, soils }, undefined, prior)
    for (const [layer, channel] of [[0, 'earth'], [4, 'state'], [8, 'burnt']]) {
      if (prior) assert.equal(high[channel], prior[channel])
      for (let j = 24; j <= 232; j++) for (let i = 24; i <= 232; i++) {
        const k = j * n + i
        for (let c = 0; c < 4; c++)
          assert.equal(high[channel][4 * k + c], Math.fround(soils[soilBytes * k + layer + c] / 255))
      }
    }
    prior = high
  }
})

test('minute biome weights retain cancellation, negative zero and nonfinite handling in every channel', () => {
  const axis = Float64Array.of(-16, 0, 16)
  const detail = {
    east: axis, south: axis, vertices: new Float32Array(36),
    biomes: new Float32Array(72).fill(.875), soils: new Uint8Array(soilBytes * 9),
  }
  const center = 4
  for (let c = 0; c < 8; c++) {
    const k = 8 * center + c
    const field = c < 4 ? 'grass' : 'mineral'
    const low = triangle(base[field], 2, 0, .5, .5, c % 4)
    for (const value of [-0, 2 ** -149, 2 ** -55, 1e-7, 1e-5, 1]) {
      detail.biomes[k] = value
      const high = refine(data, base, detail)
      const expected = Math.fround(low + (detail.biomes[k] - low))
      assert.equal(high[field][4 * center + c % 4], expected)
    }
    detail.biomes[k] = c % 2 ? NaN : Infinity
    assert.throws(() => refine(data, base, detail), /coverage/)
    detail.biomes[k] = .875
  }
})
