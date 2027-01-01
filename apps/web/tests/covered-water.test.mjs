// node tests/covered-water.test.mjs --gpu
import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu')) test('only dry ground behind opaque air loses soil detail, even beside open water', async () => {
  const rows = await withGPU(async () => {
    const { exercise } = await import('/tests/gpu-terrain-browser.mjs')
    return exercise(window.fixture, true)
  })
  const tile = id => rows['tile.' + id]
  const kind = id => Math.round(255 * tile(id).meta[3])
  for (const id of Object.keys(rows)) {
    assert.ok(rows[id].base.some(x => x > 0),id)
    const wet = /\.(bank|bankClear|lake|lakeClear|deepForest|ice|frozen)$/.test(id)
    assert.deepEqual(rows[id].light,[0,0,0,wet ? 0 : .125],id)
  }
  assert.notDeepEqual(tile('dry').base,tile('sand').base)
  assert.notDeepEqual(tile('dry').base,tile('hidden').base)
  assert.deepEqual(tile('hidden'),tile('buried'))
  for (const grid of ['tile','contact']) {
    const at = key => rows[grid + '.' + key]
    assert.deepEqual(at('hot'),at('dry'),grid + ' hid an active burn')
    assert.deepEqual(at('cool'),at('hidden'),grid + ' kept a cold burn')
    assert.deepEqual(at('other'),at('hidden'),grid + ' used unrelated survey channels')
  }
  assert.equal(kind('hidden'),1)
  for (const [a,b] of [['bank','bankClear'],['lake','lakeClear'],['lake','deepForest'],
    ['ice','frozen'],['fires','clearFires'],['snowLine','dry'],['spray','dry']])
    assert.deepEqual(tile(a),tile(b),a)
  assert.equal(kind('lake'),5)
  assert.equal(kind('ice'),1)
  assert.notDeepEqual(tile('bank').base,tile('lake').base)
})
