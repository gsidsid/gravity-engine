import assert from 'node:assert/strict'
import test from 'node:test'
import { permits } from './climate.ts'

function fixture(count = 9, dune = false) {
  const fields = {}
  for (const name of ['arid', 'burnt', 'state', 'farState', 'farArid'])
    fields[name] = new Uint8Array(4 * count)
  if (dune) {
    for (const name of ['climate', 'shape', 'pasture', 'farPasture'])
      fields[name] = new Uint8Array(4 * count)
  }
  for (let i = 0; i < fields.state.length; i += 4) {
    fields.state.set([4, 75, 255, 155], i)
    fields.farState.set([255, 75, 255, 1], i) // humidity and grid level
    fields.arid[i + 1] = fields.farArid[i + 1] = 19
    fields.burnt[i] = 4
    if (dune) {
      fields.state[i + 2] = fields.farState[i + 2] = 116
      fields.climate[i + 3] = 3
      fields.shape[i + 3] = 5
    }
  }
  return fields
}

const cold = [
  ['state', 3, 154], ['state', 1, 76], ['farState', 1, 76],
  ['arid', 2, 1], ['farArid', 2, 1],
]
for (const [climate, cases] of [
  ['WARM_TILE', cold],
  ['DUNE_TILE', [
    ...cold, ['state', 2, 115], ['farState', 2, 115],
    ['burnt', 0, 5], ['state', 0, 5], ['climate', 3, 4], ['shape', 3, 6],
    ['arid', 0, 1], ['farArid', 0, 1],
    ...['pasture', 'farPasture'].flatMap(name => [0, 1, 2, 3].map(i => [name, i, 1])),
  ]],
  ['NO_DESERT_TILE', [
    ['burnt', 0, 5], ['state', 0, 5], ['arid', 1, 20], ['farArid', 1, 20],
  ]],
]) {
  test(climate + ' checks corners, interiors and parent covers before skipping any shading', () => {
    const f = fixture(9, climate === 'DUNE_TILE')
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
    const f = fixture(9, climate === 'DUNE_TILE')
    for (const field of Object.keys(f)) {
      const short = { ...f, [field]: f[field].subarray(4) }
      assert.equal(permits(climate, short, short), false)
    }
    const empty = fixture(0, climate === 'DUNE_TILE')
    assert.equal(permits(climate, empty, empty), false)
  })
}

test('a mixed warm tile can use the original warm shader but never the dune shader', () => {
  const f = fixture(9, true)
  for (const field of ['climate', 'shape', 'pasture', 'farPasture']) {
    const missing = { ...f, [field]: undefined }
    assert.equal(permits('DUNE_TILE', missing, missing), false)
  }
  f.farPasture[35] = 1
  assert.equal(permits('WARM_TILE', f, f), true)
  assert.equal(permits('DUNE_TILE', f, f), false)
})
