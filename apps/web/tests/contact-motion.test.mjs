import assert from 'node:assert/strict'
import test from 'node:test'
import { contactReach, contactTarget, nextContact, usefulContact } from '../src/sandbox/land/route.ts'

const dt = 1 / 30
const limit = 20419
const cruise = [535, 0, 0]
const rush = [1070, 0, 2140 * Math.sqrt(3) / 2]
const snap = value => Math.round(value / 4) * 4
const packet = ([x, z]) => ({ east: [x - 128, x, x + 128], south: [z - 128, z, z + 128] })

test('a contact lead needs a steady heading and two recent deliveries', () => {
  const target = (threshold, time, prior, step = dt, before = rush) =>
    nextContact(0, 0, rush, threshold, time, limit, undefined, step, before, prior)
  const old = time => contactTarget(0, 0, rush, 21, time, limit)
  assert.deepEqual(target(6, 2 * dt, 2 * dt), [0, 0])
  assert.deepEqual(target(21, 0, dt), [0, 0])
  assert.deepEqual(target(21, 2 * dt, 0), old(2 * dt))
  assert.deepEqual(target(21, 2 * dt, 2 * dt, 0), old(2 * dt))
  assert.deepEqual(target(21, 2 * dt, 2 * dt, dt, cruise), old(2 * dt))
  assert.deepEqual(target(21, 3 * dt, 3 * dt), old(3 * dt))
  assert.deepEqual(target(21, 2 * dt, 3 * dt), old(2 * dt))
  const at = target(21, 2 * dt, 2 * dt)
  assert.ok(at[1] > 18 && at[1] <= 102)
  assert.ok(usefulContact(packet(at.map(snap)), 3 * dt * rush[0], 3 * dt * rush[2]))
  assert.deepEqual(nextContact(20400, 20400, rush, 21, 2 * dt, limit, undefined, dt, rush, 2 * dt),
    [20416, 20416])
  assert.equal(nextContact(0, 0, cruise, 21, dt, limit, [0, 0], dt, cruise, dt), undefined)
  assert.ok(nextContact(0, 0, rush, 21, 2 * dt, limit, [0, 0], dt, rush, 2 * dt))
})

test('a late arrival during braking does not replace better contact under the ship', () => {
  assert.equal(usefulContact(packet([74, 0]), 0, 0, [15, 0], 21), undefined)
  assert.deepEqual(usefulContact(packet([74, 0]), 0, 0, [-96, 0], 21), [74, 0])
  assert.deepEqual(usefulContact(packet([-3, 0]), 0, 0, [20, 0], 21), [-3, 0])
  assert.equal(usefulContact(packet([120, 0]), 0, 0, [-140, 0], 21), undefined)
})

function simulate(speed, ticks, turn, trial, threshold = 21) {
  let x = 0, z = 0, last, flight
  let focus = [0, 0], delay = 0, prior = 0
  let covered = 0, centered = 0, uploads = 0, pulses = 0, run = 0, sent = 0
  for (let i = 0; i < 300; i++) {
    const phase = i % 60
    const rate = turn === 'brake' ? speed * Math.max(0, Math.min(1, (30 - phase) / 10))
      : turn === 'stop' && phase >= 30 ? 0 : speed
    const a = typeof turn === 'number' ? turn * Math.floor(i / 30) : Math.PI / 3
    const v = [rate * Math.cos(a), 0, rate * Math.sin(a)]
    if (i) { x += v[0] * dt; z += v[2] * dt }
    if (flight && flight.due === i) {
      prior = delay
      delay = flight.duration * dt
      const accepted = usefulContact(flight.patch, x, z, trial ? focus : undefined, threshold)
      if (accepted) { focus = accepted; uploads++ }
      flight = undefined
    }
    const distance = focus ? Math.max(Math.abs(focus[0] - x), Math.abs(focus[1] - z)) : Infinity
    if (!flight) {
      const at = trial ? nextContact(x, z, v, threshold, delay, 100000, focus, dt, last, prior)
        : distance > threshold ? contactTarget(x, z, v, threshold, delay, 100000) : undefined
      if (at) {
        const duration = Array.isArray(ticks) ? ticks[sent++ % ticks.length] : ticks
        flight = { patch: packet(at.map(snap)), due: i + duration, duration }
      }
    }
    if (distance >= contactReach) focus = undefined
    if (focus) {
      covered++
      if (distance <= threshold) centered++
      run++
    } else {
      if (run === 1) pulses++
      run = 0
    }
    last = v
  }
  return { covered, centered, uploads, pulses }
}

test('ordinary cruise keeps a patch through an eight-tick stall after two three-tick replies', () => {
  // Observed forest flight. Repeat the actual worker cadence on a straight
  // leg with a fixed height so no chart transition can hide a coverage gap.
  const service = [
    3,2,2,2,2,2,3,3,3,3,3,3,2,3,2,2,2,2,3,3,3,3,5,2,3,3,3,4,2,3,
    3,2,5,2,3,4,2,4,3,2,2,4,2,3,3,8,4,4,3,3,3,2,2,2,2,2,3,2,2,2,
    3,2,2,2,3,2,2,3,3,3,3,3,1,2,3,3,3,3,3,3,3,2,1,2,2,2,2,3,3,3,3,
  ]
  const before = simulate(535, service, 'straight', false)
  const after = simulate(535, service, 'straight', true)
  assert.equal(after.covered, 300)
  assert.equal(after.pulses, 0)
  assert.ok(after.centered > before.centered)
  assert.ok(after.uploads <= before.uploads)
})

test('delayed turns, opposite banks and stops do not trade coverage for isolated frames', () => {
  for (const speed of [135, 535, 1070, 1605, 2140])
    for (const ticks of [1, 2, 3, 4, 6])
      for (const turn of ['straight', 'stop', 'brake', Math.PI / 2, -Math.PI / 2, Math.PI])
        for (const threshold of [6, 21, 43]) {
          const before = simulate(speed, ticks, turn, false, threshold)
          const after = simulate(speed, ticks, turn, true, threshold)
          const label = JSON.stringify({ speed, ticks, turn, threshold, before, after })
          assert.ok(after.covered >= before.covered, label)
          assert.ok(after.pulses <= before.pulses, label)
          if (threshold === 6) assert.deepEqual(after, before)
        }
  const cruise = simulate(535, 2, 'straight', true)
  const old = simulate(535, 2, 'straight', false)
  assert.ok(cruise.centered > old.centered && cruise.uploads < old.uploads)
  const high = simulate(2140, 2, 'straight', true)
  assert.ok(high.covered >= 295 && high.pulses < 3)
})
