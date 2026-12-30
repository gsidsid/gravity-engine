import { test } from 'node:test'
import assert from 'node:assert/strict'
import { flightDetail, trackFlight } from './motionDetail.ts'

test('speed bands use ground velocity including vertical motion and never follow the lens', () => {
  const scene = {}, other = {}
  for (const [i, [speed, band]] of [
    [0,0], [89,0], [90,1], [88,1], [63,1], [62,0], [535,2], [213,2],
    [174,2], [170,1], [90,1], [71,1], [35,0], [0,0],
  ].entries()) {
    const now = trackFlight(scene, i, [0, -speed, 0])
    assert.equal(now.tier, band)
    for (const zoom of [0, 5, 3, 1]) {
      scene.zoom = zoom
      assert.equal(flightDetail(scene).tier, band)
    }
    assert.equal(flightDetail(other).tier, 0)
  }
})

test('braking prepares both handovers before display and coasts through a missed draw', () => {
  for (const rate of [8, 30, 120]) {
    const scene = {}
    const prepared = new Set(), bands = []
    for (let i = 0; i <= 10*rate; i++) {
      const time = i/rate, speed = Math.max(0, 320 - time*38)
      const state = trackFlight(scene, time, [speed, 0, 0])
      assert.ok(state.preparing <= state.tier)
      if (state.preparing < state.tier) prepared.add(state.preparing)
      if (state.tier !== bands.at(-1)) bands.push(state.tier)
      const held = {...state}
      assert.deepEqual(trackFlight(scene, time, [speed, 0, 0]), held)
    }
    assert.deepEqual(bands, [2,1,0])
    assert.deepEqual([...prepared], [1,0])
    trackFlight(scene, 20, [300,0,0])
    assert.equal(trackFlight(scene, 23, [201,0,0]).tier, 2)
    assert.equal(trackFlight(scene, 0, [201,0,0]).tier, 1)
    assert.equal(trackFlight(scene, 0, [0,0,0]).tier, 0)
    assert.equal(trackFlight(scene, 1, [NaN,0,0]).tier, 0)
  }
})
