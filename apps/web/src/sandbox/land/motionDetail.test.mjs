import assert from 'node:assert/strict'
import test from 'node:test'
import { passingGround } from './motionDetail.ts'

// Square camera looking along +Z. Its lowest ray descends 3/4 m per metre.
const forward = Float64Array.of(.8, 0, .6, -.8, 0, .6, 0, .8, .6, 0, -.8, .6)
const level = () => ({ seat: { step: 8, heights: new Float32Array(65 * 65) } })
const run = (data = level(), z = 535, y = 0) => {
  const gate = passingGround(data, .48 * 128)
  gate.course({ x: 0, y, z })
  gate.move(0, 76, -18, forward)
  return gate
}

test('only omit a high, passing field when its last visible texel misses the lens', () => {
  const fast = run()
  assert.equal(fast.outside(), false)
  const needs = fast.move(0, 76, 0, forward)
  assert.ok(needs)
  assert.ok(fast.outside())
  assert.ok(needs(0, 0, 230, 16))
  assert.equal(needs(0, 0, -240, 12), false)
  assert.ok(needs(0, 0, -5, 24), 'a tall, close crown retains its turn reserve')
  assert.equal(fast.move(0, 76, 0, forward), undefined)
  assert.ok(needs(0, 0, -240, 12), 'a paused camera cannot inherit the cap')
  assert.equal(fast.outside(), false)
  for (const [speed, up, y] of [[0, 0, 76], [80, 0, 76], [535, -200, 76], [535, 0, 64]]) {
    const slow = run(level(), speed, up)
    slow.move(0, y, 0, forward)
    assert.equal(slow.outside(), false)
  }
})

test('contact work follows the actual nursery sphere independently of close tree height', () => {
  const out = (height, offset = 0, rise = 0, reach = 54.5) => {
    const data = level()
    data.seat.heights[32 * 65 + 32 + offset] = rise
    const gate = passingGround(data, .48 * 128)
    gate.course({ x: 0, y: 0, z: 535 })
    gate.move(0, height, -34, forward)
    gate.move(0, height, 0, forward)
    return gate.outside(reach)
  }
  assert.equal(out(56), true)
  assert.equal(out(56, 0, 0, 57), false)
  assert.equal(out(56, 0, 2), false)
  assert.equal(out(56, 6, 4), true, 'a high root too far to enter the sphere')
  assert.equal(out(56, 6, 10), false, 'a ridge can put the shadow receiver in view')
  assert.equal(out(54.5), false)
})

test('a hillside, missing survey, turn, braking, cut or zoom keeps ordinary detail', () => {
  for (const h of [22, NaN]) {
    const ground = level()
    ground.seat.heights[32 * 65 + 34] = h
    const gate = run(ground)
    gate.move(0, 76, 0, forward)
    assert.equal(gate.outside(), false)
  }
  const missing = run({})
  missing.move(0, 76, 0, forward)
  assert.equal(missing.outside(), false)
  const reverse = run()
  reverse.course({ x: 0, y: 0, z: -535 })
  assert.equal(reverse.move(0, 76, 0, forward), undefined)
  const stop = run()
  stop.move(0, 76, 0, forward)
  stop.course()
  assert.equal(stop.move(0, 76, 12, forward), undefined)
  for (const [z, edges] of [[512, forward], [0, undefined], [0, forward.map(x => -x)],
    [0, Float64Array.of(.6, 0, .8, -.6, 0, .8, 0, .6, .8, 0, -.6, .8)]]) {
    const gate = run()
    assert.equal(gate.move(0, 76, z, edges), undefined)
    assert.equal(gate.outside(), false)
  }
})

test('a fast crossing retains every point along the forecast, including a sideways look', () => {
  const left = Float64Array.of(.6, 0, .8, .6, 0, -.8, .6, .8, 0, .6, -.8, 0)
  for (const speed of [135, 535, 1605, 2140]) for (const hz of [15, 25, 30, 60]) {
    const gate = passingGround(level(), .48 * 128)
    gate.course({ x: 0, y: -20, z: speed })
    gate.move(0, 76 + 20 / hz, -speed / hz, left)
    const needed = gate.move(0, 76, 0, left)
    assert.ok(needed)
    const span = Math.max(.3, 136 / speed, 8 / hz)
    for (let i = 0; i <= 40; i++) {
      const t = span * i / 40
      for (const x of [30, 190, 815]) for (const sign of [-1, 1]) {
        const z = speed * t + sign * .75 * x
        assert.ok(needed(x, 76 - 20 * t - 8, z, 16))
      }
    }
  }
})

test('verify the complete contact ring against a moving, pitched lens', () => {
  for (let i = 0; i < 90; i++) {
    const edge = forward.slice(), tilt = i * Math.PI / 180
    edge[7] = Math.cos(tilt)
    edge[8] = Math.sin(tilt)
    const gate = passingGround(level(), .48 * 128)
    gate.course({ x: 0, y: 0, z: 535 })
    for (let k = 0; k < 11; k++) {
      const z = 17.83 * k - 90, y = 70 - 8 * Math.sin(k)
      gate.move(0, y, z, edge)
      if (!gate.outside()) continue
      for (let n = 0; n < 128; n++) {
        const v = Math.round(z / 8) * 8 + .48 * 128 * Math.sin(n * Math.PI / 64)
        assert.ok((v - z) * edge[8] - y * edge[7] < 0)
      }
    }
  }
})
