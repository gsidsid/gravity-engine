import test from 'node:test'
import assert from 'node:assert/strict'
import { createHandover, needGround, revealWeight } from './handover.ts'
import { equipment } from '../avionics/vehicle.ts'

test('entry, reversal and zoom interpolate well before any draw is retired', () => {
  const max = 4 * equipment('kestrel').airControl.disengageAboveMps
  for (const hz of [10, 30, 60]) {
    const sample = createHandover()
    for (let i = 0; i < 4*hz; i++) sample({ height:0, range:68, standing:true, mapped:true, seconds:1/hz })
    const states = []
    for (let i = 0; i < 16000; i += max / hz) {
      const weight = 1-sample({height:i,range:68,standing:true,mapped:true,seconds:1/hz}).share
      assert.ok(weight >= 0 && weight <= 1)
      if (states.length) {
        assert.ok(weight <= states.at(-1))
        assert.ok(states.at(-1) - weight < 0.05)
      }
      states.push(weight)

    }
    assert.equal(states.at(-1), 0)
    assert.equal(states[0], 1)
    assert.ok(needGround(47000, -max))
    assert.ok(needGround(39000, -max))
    assert.ok(!needGround(39000, max))
    assert.ok(needGround(15000, 0))
  }
})

test('a missing upload and a stall cannot skip the reveal', () => {
  const show = revealWeight(0.6)
  assert.equal(show(10, false), 0)
  const first = show(10, true)
  assert.ok(first > 0 && first < .025)
  assert.equal(show(0, true), first)
  assert.equal(show(10, false), first)
  for(let i=0;i<38;i++) show(1/60, true)
  assert.equal(show(1/60, true), 1)
})

test('a late planet map cannot cut away visible terrain at the altitude limit', () => {
  const blend = createHandover()
  const take = (height, mapped, seconds = 1/30) => blend({ height, range: 61, standing: true, mapped, seconds })
  for (let i = 0; i < 100; i++) take(690, false)
  let last = take(11435, false)
  assert.equal(last.share, 0)
  for (let height = 11650; height < 21000; height += 225) {
    const picture = take(height, true, height === 16150 ? 0.9 : 1/30)
    assert.ok(picture.share >= last.share && picture.share - last.share < 0.046)
    assert.ok(picture.ground || picture.share === 1)
    last = picture
  }
  assert.equal(last.share, 1)
  assert.equal(last.ground, false)
  // A still colder map reaches the old hard cutoff while ground is visible.
  for (let i = 0; i < 100; i++) take(500, true)
  assert.equal(take(16450, false).share, 0)
  const late = take(16650, true)
  assert.ok(late.ground && late.share > 0 && late.share < .046)
})

test('a cold low flight starts on its own ground even after one hidden draw', () => {
  const step = createHandover()
  const take = (height,standing,mapped,preparing) => step({height,range:100,seconds:1/60,standing,mapped,preparing})
  assert.equal(take(650,false,false,true).share,1)
  assert.deepEqual(take(650,true,false,true), {ground:true,share:0})
  assert.equal(take(650,true,false,false).share,0)
  assert.equal(take(6900,true,false,false).share,0)
  const live = take(6900,true,true,false)
  assert.ok(live.share>0 && live.share<.01)
  assert.equal(take(35000,true,true,true).share,1)
})
