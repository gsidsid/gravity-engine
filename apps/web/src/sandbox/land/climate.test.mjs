import assert from 'node:assert/strict'
import test from 'node:test'
import { permits } from './climate.ts'

function fixture(count = 9) {
  const fields = {}
  for (const name of ['arid', 'burnt', 'state', 'farState', 'farArid'])
    fields[name] = new Uint8Array(4 * count)
  for (let i = 0; i < fields.state.length; i += 4) {
    fields.state.set([4, 75, 255, 155], i)
    fields.farState.set([255, 75, 255, 1], i) // humidity and grid level
    fields.arid[i + 1] = fields.farArid[i + 1] = 19
    fields.burnt[i] = 4
  }
  return fields
}

for (const [climate, cases] of [
  ['WARM_TILE', [
    ['state', 3, 154], ['state', 1, 76], ['farState', 1, 76],
    ['arid', 2, 1], ['farArid', 2, 1],
  ]],
  ['NO_DESERT_TILE', [
    ['burnt', 0, 5], ['state', 0, 5], ['arid', 1, 20], ['farArid', 1, 20],
  ]],
]) {
  test(climate + ' checks corners, interiors and parent covers before skipping any shading', () => {
    const f = fixture()
    assert.equal(permits(climate, f, f), true)
    for (const [field, component, value] of cases) {
      for (const vertex of [0, 4, 8]) {
        const k = 4 * vertex + component
        const was = f[field][k]
        f[field][k] = value
        assert.equal(permits(climate, f, f), false, field + ' at vertex ' + vertex)
        f[field][k] = was
      }
    }
  })

  test(climate + ' retains the general shader for missing or malformed data', () => {
    const f = fixture()
    for (const field of Object.keys(f)) {
      const short = { ...f, [field]: f[field].subarray(4) }
      assert.equal(permits(climate, short, short), false)
    }
    const empty = fixture(0)
    assert.equal(permits(climate, empty, empty), false)
  })
}
