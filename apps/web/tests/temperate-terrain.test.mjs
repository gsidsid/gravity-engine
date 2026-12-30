import assert from 'node:assert/strict'
import test from 'node:test'
import { climateDefines, launchClimate, permits } from '../src/sandbox/land/climate.ts'
import { coarsened, corners, quads } from '../src/sandbox/land/tile.ts'

const mode = 'TEMPERATE_TILE'

test('only cool, snow-free survey centres suggest the temperate program', () => {
  const state = new Float32Array(36), mineral = state.slice(), burnt = state.slice()
  const k = 16, choose = () => launchClimate({ state, mineral, burnt })
  state[k + 3] = 145 / 255
  assert.equal(choose(), mode)
  assert.deepEqual(climateDefines(mode), ['#define NO_DESERT_TILE', '#define NO_GROUND_SNOW', '#define TEMPERATE_TILE'])
  for (const [array, component, value] of [
    [state, 3, 144], [state, 1, 76], [state, 0, 5], [burnt, 0, 5],
    [mineral, 1, 20], [mineral, 2, 1],
  ]) {
    const before = array[k + component]
    array[k + component] = value / 255
    assert.equal(choose(), 'NO_DESERT_TILE')
    array[k + component] = before
  }
  state[k + 3] = 154 / 255
  assert.equal(choose(), mode)
  state[k + 3] = 155 / 255
  assert.equal(choose(), 'WARM_NO_LAVA_OR_CLAY')
})

function fields() {
  const state = new Uint8Array(4 * corners), arid = state.slice(), burnt = state.slice()
  for (let i = 0; i < state.length; i += 4) {
    state.set([4, 75, 255, 145], i)
    arid[i + 1] = 19
    burnt[i] = 4
  }
  return { state, arid, burnt, climate: state.slice(), pasture: state.slice(), normal: new Int8Array(state.length) }
}

test('one mixed vertex restores snow, ice, clay, sand, lava or frozen soil across the tile', () => {
  const own = fields(), parent = fields()
  const far = coarsened({ level: -2, x: 0, z: 0 }, own, parent)
  const allowed = () => permits(mode, own, far)
  assert.ok(allowed())
  // farState.w stores grid level, farState.x stores humidity.
  far.farState[3] = 0
  far.farState[0] = 255
  for (const [field, component, value] of [
    [own.state, 3, 144], [own.state, 1, 76], [own.state, 0, 5], [own.burnt, 0, 5],
    [own.arid, 1, 20], [own.arid, 2, 1], [far.farState, 1, 76],
    [far.farArid, 1, 20], [far.farArid, 2, 1],
  ]) {
    for (const vertex of [0, quads, corners >> 1, corners - 1]) {
      assert.ok(allowed())
      const k = 4 * vertex + component, before = field[k]
      field[k] = value
      assert.equal(allowed(), false)
      field[k] = before
    }
  }
  for (const key of ['state', 'arid', 'burnt'])
    assert.equal(permits(mode, { ...own, [key]: own[key].subarray(4) }, far), false)
  for (const key of ['farArid', 'farState'])
    assert.equal(permits(mode, own, { ...far, [key]: far[key].subarray(4) }), false)
})
