import assert from 'node:assert/strict'
import test from 'node:test'
import { climateDefines, launchClimate, permits } from '../src/sandbox/land/climate.ts'
import { coarsened, corners, quads } from '../src/sandbox/land/tile.ts'

const sand = 'WARM_NO_LAVA_OR_CLAY', clay = 'WARM_NO_LAVA'

test('one launch alternative keeps volcanic ground and clay anywhere in the survey', () => {
  const state = new Float32Array(36), mineral = new Float32Array(36), burnt = new Float32Array(36)
  const survey = { state, mineral, burnt }
  const pick = () => climateDefines(launchClimate(survey))
  const warm = '#define WARM_TILE', lavaFree = '#define NO_LAVA', clayFree = '#define NO_CLAY'
  const middle = 16
  state[middle + 3] = 180 / 255
  mineral[middle + 1] = 1 // dune sand
  state[0] = burnt[32] = 4 / 255
  assert.deepEqual(pick(), [warm, lavaFree, clayFree])
  state[0] = 5 / 255
  assert.deepEqual(pick(), [warm, lavaFree])
  burnt[32] = 5 / 255
  assert.deepEqual(pick(), [warm])
  mineral[middle + 2] = 1 / 255
  assert.deepEqual(pick(), ['#define NO_DESERT_TILE'])
  assert.deepEqual(climateDefines(), [])
})

function fields() {
  const state = new Uint8Array(4 * corners), arid = state.slice(), burnt = state.slice()
  const normal = new Int8Array(state.length), pasture = state.slice(), climate = state.slice()
  for (let i = 0; i < state.length; i += 4) {
    state.set([4, 75, 255, 155], i)
    arid.set([255, 255, 0, 255], i)
    burnt.set([4, 255, 255, 255], i)
    climate.set([255, 255, 255, 255], i)
  }
  return { state, arid, burnt, normal, pasture, climate }
}

test('a single new ash bed or clay pan vetoes the launch choice, including on the skirt', () => {
  const tile = fields(), parent = fields()
  const far = coarsened({ level: 0, x: -1, z: 0 }, tile, parent)
  // The parent's first state byte is humidity here. It cannot supply
  // the clay pan, and the last state byte no longer carries temperature.
  assert.equal(far.farState[0], 255)
  assert.equal(far.farState[3], 0)
  const allowed = () => [sand, clay, 'WARM_TILE'].map(name => permits(name, tile, far))
  for (const i of [0, quads, corners >> 1, corners - 1]) {
    assert.deepEqual(allowed(), [true, true, true])
    tile.state[4 * i] = 5
    assert.deepEqual(allowed(), [false, true, true])
    tile.burnt[4 * i] = 5
    assert.deepEqual(allowed(), [false, false, true])
    tile.state[4 * i] = tile.burnt[4 * i] = 4
  }
})

test('both warm alternatives retain snow, ice, temperature and missing-field guards', () => {
  const tile = fields(), parent = fields(), key = { level: -2, x: 0, z: 0 }
  for (const mode of [sand, clay]) {
    const accepts = () => permits(mode, tile, coarsened(key, tile, parent))
    for (const [bytes, i, value] of [
      [tile.state, 3, 154], [tile.state, 1, 76], [parent.state, 1, 76],
      [tile.arid, 2, 1], [parent.arid, 2, 1],
    ]) {
      assert.ok(accepts())
      const before = bytes[i]
      bytes[i] = value
      assert.equal(accepts(), false)
      bytes[i] = before
    }
    const far = coarsened(key, tile, parent)
    for (const name of ['state', 'arid', 'burnt'])
      assert.equal(permits(mode, { ...tile, [name]: tile[name].subarray(4) }, far), false)
    for (const name of ['farArid', 'farState'])
      assert.equal(permits(mode, tile, { ...far, [name]: far[name].subarray(4) }), false)
  }
})
