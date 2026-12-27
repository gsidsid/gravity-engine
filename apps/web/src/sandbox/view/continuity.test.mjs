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
