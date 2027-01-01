import test from 'node:test'
import assert from 'node:assert/strict'
import { known, sub, weather } from '../src/sandbox/genesis/skin.ts'
import { rockBytes, rockPatterns } from '../src/sandbox/genesis/skin.wgsl.ts'

// Verify every 16-byte row of the same immutable table consumed in
// rock-pattern.test.mjs, including unused channels and the integer seed.
test('stone recipes retain the survey, climate, mineral boundaries and seed', t => {
  const air = { pressure_pa: 100840, oxygen: 1, liquid_m_y: .065, dust: .46,
    dust_tone: [.48, .28, .17], life: .225, bare_ky: 12, flakes: .3 }
  const rocks = Object.values(known).map(make => ({ make, air }))
  assert.ok(rocks.length >= 9)
  if (!globalThis.GPUBufferUsage) {
    globalThis.GPUBufferUsage = { UNIFORM: 64 }
    t.after(() => { delete globalThis.GPUBufferUsage })
  }
  let bytes
  const device = { limits: { minUniformBufferOffsetAlignment: 256 }, createBuffer({ size }) {
    bytes = new ArrayBuffer(size)
    return { getMappedRange: () => bytes, unmap() {} }
  } }
  const { stride } = rockPatterns(device, rocks, 2026)
  assert.equal(stride, 256)
  for (const [i, { make: m }] of rocks.entries()) {
    const w = weather(air, m)
    const expected = new Float32Array(rockBytes / 4)
    let p = 0
    for (const [j, a] of m.minerals.entries()) {
      p = Math.fround(p + Math.fround(a.share))
      expected.set([...a.tone, Math.min(1, p)], 4 * j)
      expected.set([a.iron, a.hard, a.shine], 16 + 4 * j)
    }
    expected.set([m.grain_m, m.flat, m.layer_m, m.layers, m.folded, m.gas, m.gas_m, m.veins, m.breaks], 32)
    expected.set([w.rind, w.worn, w.rust, w.coat, w.seep, w.lime, w.film, w.space], 41)
    expected.set([air.dust, air.life, air.flakes, ...w.coat_tone], 49)
    const raw = new Uint32Array(expected.buffer)
    raw[55] = sub(2026, i)
    expected.set(air.dust_tone, 56)
    assert.deepEqual(new Uint32Array(bytes, i * stride, raw.length), raw)
  }
})
