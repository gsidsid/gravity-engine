import assert from 'node:assert/strict'
import test from 'node:test'
import { climateDefines, launchClimate, permits } from './climate.ts'
import { coarsened, corners, quads } from './tile.ts'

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
  ['ALPINE_TILE', [
    ['burnt', 0, 5], ['state', 0, 5], ['arid', 1, 20], ['farArid', 1, 20],
    ['state', 3, 144], ['state', 1, 76], ['farState', 1, 76],
    ['arid', 2, 1], ['farArid', 2, 1],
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

test('an alpine tile retains its real yearly mean above the frost limit, including on the rim', () => {
  const f = fixture(corners, true)
  for (let k = 0; k < f.state.length; k += 4) {
    f.state[k+3] = 145 // 272.5 K, still cold enough for mounds
    f.farState[k+3] = 1 // a grid level, never a yearly mean
    f.shape[k+3] = f.climate[k+3] = f.farPasture[k] = 255 // ponds and forest are unrestricted
  }
  assert(permits('ALPINE_TILE', f, f))
  assert(!permits('WARM_TILE', f, f))
  assert(!permits('ALPINE_TILE', f, undefined))
  assert(!permits('ALPINE_TILE', f, { ...f, farArid: undefined }))
  assert(!permits('ALPINE_TILE', { ...f, state: Float32Array.from(f.state) }, f))
  f.farArid[f.farArid.length-2] = 1
  assert(!permits('ALPINE_TILE', f, f))
  assert(permits('NO_DESERT_TILE', f, f))
})

test('a newly available parent can disqualify a forest through the shared morph edge alone', () => {
  const cover = () => ({...fixture(corners, true), normal: new Int8Array(4*corners)})
  const own = cover(), parent = cover()
  const far = () => coarsened({level:-2, x:0, z:0}, own, parent)
  const middle = 4 * (quads / 2) * (quads + 2)
  for (let i=3; i<own.state.length; i+=4) own.state[i] = 145
  parent.state[middle+3] = 0
  assert(permits('ALPINE_TILE', own, far()), 'parent kelvin is never interpolated')
  parent.state[middle+1] = 76
  assert(!permits('ALPINE_TILE', own, far()), 'parent ice')
  parent.state[middle+1] = 75
  parent.arid[middle+2] = 1
  assert(!permits('ALPINE_TILE', own, far()), 'parent snow')
  parent.arid[middle+2] = 0
  assert(permits('ALPINE_TILE', own, far()))
})

test('only a broadly eligible wild alpine survey replaces the no-desert alternate', () => {
  const n = 33, survey = {}
  for (const field of ['state', 'mineral', 'burnt', 'climate']) survey[field] = new Float32Array(4*n*n)
  const wild = { theme: 'alpine' }
  const center = 4 * Math.floor(n*n/2)
  survey.state[center+3] = 150/255
  assert.equal(launchClimate(survey, wild), 'NO_DESERT_TILE')
  for (let k = 3; k < survey.state.length; k += 4) survey.state[k] = 150/255
  assert.equal(launchClimate(survey, wild), 'ALPINE_TILE')
  for (const site of [undefined, {theme:'ice'}, {...wild,port:true}, {...wild,town:{}}])
    assert.equal(launchClimate(survey, site), 'NO_DESERT_TILE')
  survey.mineral[center+8+2] = 1/255
  assert.equal(launchClimate(survey, wild), 'NO_DESERT_TILE')
  survey.state[center+3] = 160/255
  assert.equal(launchClimate(survey, wild), 'WARM_NO_LAVA_OR_CLAY')
  survey.burnt[0] = 5/255
  assert.equal(launchClimate(survey, wild), 'WARM_TILE')
  survey.burnt[0] = 0
  survey.state[center+2] = 1
  assert.equal(launchClimate(survey, wild), 'DUNE_TILE')
  assert.deepEqual(climateDefines('ALPINE_TILE'), ['#define NO_DESERT_TILE', '#define ALPINE_TILE'])
  assert.deepEqual(climateDefines('DUNE_TILE'), ['#define WARM_TILE', '#define DUNE_TILE'])
  assert.deepEqual(climateDefines('NO_DESERT_TILE'), ['#define NO_DESERT_TILE'])
  assert.deepEqual(climateDefines(), [])
})
