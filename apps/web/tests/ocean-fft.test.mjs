import assert from 'node:assert/strict'
import test from 'node:test'
import { createCascade, patches } from '../src/sandbox/ocean/cascades.ts'
import { seas } from '../src/sandbox/ocean/liquids.ts'

test('each visible sea map matches signed per-byte blending at all 257 weights, including after a swap', () => {
  for (let index = 0; index < patches.length; index++) {
    const layer = createCascade(seas.ocean, index)
    const shown = Buffer.from(layer.pixels.buffer)
    const expected = Buffer.alloc(shown.length)
    for (const tick of [176, 177]) {
      const at = f => (tick + f / 256 - index / 3) / 16
      const wind = tick === 176 ? [-11.0285, -3.8855] : [1.53, 9.89]
      if (tick === 177) layer.step(at(0), ...wind, false)
      layer.step(at(0), ...wind)
      const now = layer.pixels.slice()
      // Just before the next tick, the mix rounds up to 256.
      layer.step(at(255.75), ...wind)
      const next = layer.pixels.slice()
      assert.ok(now.some((v, i) => v < next[i]) && now.some((v, i) => v > next[i]))
      for (let f = 0; f < 256; f++) {
        layer.step(at(f), ...wind)
        for (let i = 0; i < now.length; i++) expected[i] = now[i] + (((next[i] - now[i]) * f) >> 8)
        if (!expected.equals(shown)) {
          const byte = expected.findIndex((v, i) => v !== shown[i])
          assert.fail(`cascade ${index} tick ${tick} weight ${f}, byte ${byte}: ${shown[byte]} != ${expected[byte]}`)
        }
      }
    }
  }
})
