import assert from 'node:assert/strict'
import test from 'node:test'
import { probeCadence } from '../src/sandbox/renderer/probeCadence.ts'
import { probeTravel } from '../src/sandbox/renderer/probeTravel.ts'

// Follow the live observer, including reuse of the chart eye and the interval
// from the request. Signal actual publication separately from requesting it.
function observer(paceHover = false) {
  const travel = probeTravel(), cadence = probeCadence(paceHover)
  const eye = { x: 0, y: 0, z: 0 }
  let last = -Infinity
  function step(time, x, { y = 0, z = 0, clearance = 150, safe = true,
    moved = false, pending = false, reset = last === -Infinity } = {}) {
    Object.assign(eye, { x, y, z })
    const { jump, period } = travel(time, eye, clearance, reset)
    const due = Math.abs(time - last) > period
    const action = cadence.step({ time, eye, clearance, safe, reset, jump, moved, pending, due })
    if (action !== 'wait') last = time
    return action
  }
  return { step, complete: cadence.complete }
}

const stride = 535 / 8

function depart(distance = stride, clearance = 150) {
  const o = observer()
  assert.equal(o.step(0, 0, { clearance }), 'full')
  o.complete()
  assert.equal(o.step(.125, distance, { clearance }), 'full')
  o.complete()
  return o
}

test('a predictable low flight can hold only the immediately preceding complete cube for one draw', () => {
  const o = depart()
  for (let i = 2; i <= 24; i++) {
    assert.equal(o.step(i / 8, i * stride), i % 2 ? 'full' : 'wait')
    o.complete()
    o.complete()
  }
  // Catch up even when the pilot stops or travels less than 64 m.
  assert.equal(o.step(3, 24 * stride), 'full')
  for (const options of [{}, { safe: false }, { clearance: NaN }, { clearance: 10 }]) {
    const moving = depart()
    assert.equal(moving.step(.25, 2 * stride), 'wait')
    assert.equal(moving.step(.375, 2 * stride + 63, options), 'full')
  }
})

test('late or missing publication cannot turn an old observation into a fresh one', () => {
  for (const late of [false, true]) {
    const o = observer()
    o.step(0, 0)
    o.step(.125, stride)
    assert.equal(o.step(.25, stride + 63), 'wait')
    if (late) o.complete()
    assert.equal(o.step(.375, 2 * stride + 63), 'full')
  }
})

test('fast flight tolerates clock rounding but not a delayed pilot update', () => {
  for (const [extra, action] of [[.0000005, 'wait'], [.000002, 'full'], [.075, 'full']]) {
    const o = observer(), epoch = 25564.625
    assert.equal(o.step(epoch, 0), 'full')
    o.complete()
    assert.equal(o.step(epoch + .125, stride), 'full')
    o.complete()
    assert.equal(o.step(epoch + .25 + extra, 2 * stride), action)
  }
})

test('only sustained long steps shed captures at Kestrel speed', () => {
  function route(intervals, paced) {
    const o = observer(), travel = probeTravel()
    let last = -Infinity, time = 0, x = 0, pending = 0, faces = 0
    for (let i = 0; i <= 120; i++) {
      const eye = { x, y: 0, z: 0 }
      const { jump, period } = travel(time, eye, 150, !i)
      const decision = paced ? o.step(time, x, { pending: pending > 0 })
        : jump ? 'full' : pending || time - last <= period ? 'wait' : 'cycle'
      if (decision !== 'wait') last = time
      if (decision === 'full') {
        pending = 0
        if (i) faces += 6
      } else {
        if (decision === 'cycle') pending = 3
        if (pending) {
          pending--
          faces += 2
        }
      }
      if (!pending) o.complete()
      const dt = intervals[i % intervals.length]
      x += 535 * dt
      time += dt
    }
    return faces
  }
  assert.equal(route([.125], false), 720)
  assert.equal(route([.125], true), 360)
  for (const pattern of [[1 / 60], [1 / 30], [.1], [.125, .1]])
    assert.equal(route(pattern, true), route(pattern, false))
})

test('a seek, sharp turn, unsafe approach or pending cycle overrides the hold', () => {
  for (const [name, time, x, options] of [
    ['teleport', .25, 800],
    ['turn', .25, stride, { z: stride }],
    ['reverse', .25, 0],
    ['dive', .25, stride, { y: -stride }],
    ['paused', .125, 2 * stride],
    ['rewind', .1, 2 * stride],
    ['late', .251, 2 * stride],
    ['view change', .25, 2 * stride, { reset: true }],
    ['moving focus', .25, 2 * stride, { moved: true }],
    ['back cube busy', .25, 2 * stride, { pending: true }],
    ['obstruction', .25, 2 * stride, { safe: false }],
    ['rising ground', .25, 2 * stride, { clearance: 141 }],
    ['missing ground', .25, 2 * stride, { clearance: NaN }],
    ['invalid height', .25, 2 * stride, { clearance: Infinity }],
  ]) assert.equal(depart().step(time, x, options), 'full', name)
  for (const [distance, clearance, action] of [
    [75, 150, 'wait'], [75.01, 150, 'full'], [75, 149.99, 'full'], [stride, 100, 'full'],
  ]) assert.equal(depart(distance, clearance).step(.25, 2 * distance, { clearance }), action)
})

test('predictable high flight keeps the existing capture interval and pending pairs', () => {
  const o = depart(stride, 300)
  for (const [i, action] of [[2, 'wait'], [3, 'wait'], [4, 'cycle'], [5, 'wait'], [6, 'wait']])
    assert.equal(o.step(i / 8, i * stride, { clearance: 300, pending: i > 4 }), action)
})

test('only a hover measures from the last pair, even with duplicate completion notifications', () => {
  function pairs(speed, safe, paceHover = true) {
    const o = observer(paceHover), draws = []
    let left = 0
    for (let i = 0; i <= 24; i++) {
      const action = o.step(i / 8, speed * i / 8, { clearance: 19, safe, pending: left > 0 })
      if (!i) assert.equal(action, 'full')
      else if (action === 'cycle') left = 3
      else assert.equal(action, 'wait')
      if (left) {
        draws.push(i)
        left--
      }
      if (!left) {
        o.complete()
        o.complete()
      }
    }
    return draws
  }
  const hover = [3, 4, 5, 8, 9, 10, 13, 14, 15, 18, 19, 20, 23, 24]
  assert.deepEqual(pairs(0, true), hover)
  assert.equal(pairs(0, true, false).length, 22)
  assert.deepEqual(pairs(3, true), hover)
  assert.equal(pairs(6, true).length, 22)
  assert.equal(pairs(0, false).length, 22)
})

test('a delayed hover refreshes immediately on loss of safety, focus or altitude', () => {
  for (const options of [{ safe: false }, { clearance: 0 }, { clearance: NaN }, { moved: true }, { reset: true }]) {
    const o = observer(true)
    o.step(0, 0)
    o.complete()
    assert.equal(o.step(.375, 0), 'cycle')
    assert.equal(o.step(.5, 0, { pending: true }), 'wait')
    assert.equal(o.step(.625, 0, { pending: true }), 'wait')
    o.complete()
    assert.equal(o.step(.75, 0), 'wait')
    assert.equal(o.step(.875, 0, options), 'full')
  }
})
