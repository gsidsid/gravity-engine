import { test } from 'node:test'
import assert from 'node:assert/strict'
import { flightDetail, groupTier, trackFlight } from './motionDetail.ts'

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

test('neighbouring blocks release detail progressively, even at unequal draw intervals', () => {
  for (const fps of [8, 30, 144]) {
    const scene = {}
    const wards = Array.from({length: 400}, (_, i) => i)
    const read = (time, speed) => {
      const { handover } = trackFlight(scene, time, [speed,0,0])
      return wards.map(i => groupTier(handover, i))
    }
    let before = read(0, 535)
    assert.ok(before.every(tier => tier === 2))
    for (const [second, speed, target] of [[0,165,1],[1,50,0],[2,100,1],[3,260,2]]) {
      let exchanges = 0
      for (let n=1; n<=fps; n++) {
        const now = read(second+n/fps, speed)
        const changed = now.filter((v,i) => v !== before[i]).length
        assert.ok(changed < 150, 'no mass exchange')
        assert.ok(now.every((v,i) => v === before[i] || v === target))
        exchanges += changed
        before = now
      }
      assert.ok(before.every(v => v === target))
      assert.equal(exchanges, wards.length)
    }
  }
})

test('turning a camera or reversing a braking manoeuvre does not restart the ward handover', () => {
  const scene = {}
  trackFlight(scene, 0, [535,0,0])
  trackFlight(scene, .3, [169,0,0])
  const stage = flightDetail(scene).handover
  assert.ok(1 < stage && stage < 2)
  for (const fov of [.2,.95,.5]) {
    scene.fov = fov
    assert.equal(trackFlight(scene, .3, [169,0,0]).handover, stage)
  }
  const reversed = trackFlight(scene, .34, [225,0,0]).handover
  assert.ok(reversed > stage && reversed < 2)
  assert.equal(trackFlight(scene, .74, [212,0,0]).handover, 2)
  assert.equal(trackFlight(scene, .1, [35,0,0]).handover, 0)
})
