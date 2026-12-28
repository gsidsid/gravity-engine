import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createDeparture } from '../src/sandbox/berths/departure.ts'
import { access, apronDatum, dockTime, receiving, selectedStand } from '../src/sandbox/berths/operations.ts'
import { spin } from '../src/sandbox/simulation/frames.ts'
import { worldFor } from '../src/sandbox/simulation/worlds.ts'

function parked(stand) {
  const setup = { mission: stand.startsWith('F') ? 'snowport' : 'dustport', stand }
  const bay = selectedStand(setup)
  const altitude_m = apronDatum + bay.deck + 4.1
  const r = 6371000 + altitude_m
  return {
    setup, pose: { attitude_xyzw: [0, 0, 0, 1] },
    air: { landed: true, environment: { offset_m: [bay.x, bay.z] } },
    craft: { altitude_m, state: { position_m: [r, 0, 0], velocity_m_s: [0, spin * r, 0], time_s: 47, fuel_kg: 1400 } },
  }
}
const reading = t => access(t, dockTime(t))

for (const [stand, travel, duration] of [['C4', 128, 28.6], ['F4', 152, 28.6], ['F1', 34, 11.6]]) {
  test(stand + ' returns to the physical deck before the worker receives one liftoff request', () => {
    let t = parked(stand)
    const before = structuredClone(t)
    const drive = createDeparture(), lifts = receiving(worldFor(t.setup).theme)
    const observe = () => {
      const lane = reading(t)
      const [x, z] = t.air.environment.offset_m
      const raised = lifts.update(x, z, t.craft.altitude_m - apronDatum, lane.handling)
      assert.equal(lifts.at(lane.bay.ordinal - 1).open, lane.open)
      return { ...lane, raised }
    }
    for (let i = 0; i < 260; i++) assert.equal(drive.frame(t, .125, true), false)
    const secured = observe()
    assert.equal(secured.phase, 'Secured')
    assert.equal(secured.raised, travel)
    assert.equal(secured.open, 0)
    assert.ok(drive.begin(t) && drive.active)
    assert.equal(observe().raised, travel)
    assert.equal(observe().handling, duration)
    let prior = observe(), warning = false, released = false
    for (let i = 0; i < 600; i++) {
      if (i === 32) {
        // Instrument refresh, repeated click, world panel and hidden tab.
        t = structuredClone(t)
        assert.equal(drive.frame(t, 60, false), false)
        assert.ok(drive.begin(t))
        assert.deepEqual(observe(), prior)
      }
      const dt = [.125, .027, 2.8, .086][i % 4]
      released = drive.frame(t, dt, true)
      const next = observe()
      assert.ok(next.seconds >= prior.seconds && next.seconds - prior.seconds <= .1250001)
      assert.ok(next.raised <= prior.raised && prior.raised - next.raised < 1.15)
      assert.ok(next.open >= prior.open && next.open - prior.open < .025)
      if (next.openRate > 0 && next.warning > 0) warning = true
      if (released) {
        assert.equal(prior.open, 1)
        assert.equal(prior.raised, 0)
        break
      }
      prior = next
    }
    assert.ok(warning && released && !drive.active)
    // Simulate a busy worker. The lift must not begin another service.
    for (let i = 0; i < 256; i++) assert.equal(drive.frame(t, .125, true), false)
    assert.equal(observe().open, 1)
    assert.equal(observe().raised, 0)
    assert.deepEqual(t, before)
    assert.equal(dockTime(structuredClone(t)), 0)
  })
}

test('a cancelled departure resumes service in place and never carries through a restore', () => {
  const drive = createDeparture(), t = parked('C4')
  for (let i = 0; i < 92; i++) drive.frame(t, .125, true)
  assert.ok(drive.begin(t))
  for (let i = 0; i < 22; i++) assert.equal(drive.frame(t, .125, true), false)
  const at = reading(t)
  assert.ok(at.openRate > 0 && at.lift > 0)
  drive.cancel()
  assert.equal(reading(t).lift, at.lift)
  assert.equal(reading(t).open, at.open)
  drive.frame(t, .1, true)
  assert.ok(reading(t).lift > at.lift && reading(t).openRate < 0)
  assert.ok(drive.begin(t))
  drive.cancel()
  const restored = structuredClone(t)
  drive.frame(restored, .1, false)
  assert.equal(dockTime(restored), 0)
  assert.equal(reading(restored).lift, 0)
  assert.equal(drive.active, false)
})

test('open bays, outside pads and wilderness release immediately, never inheriting another lift', () => {
  const drive = createDeparture(), t = parked('F1')
  assert.equal(drive.begin(t), false)
  for (let i = 0; i < 200; i++) assert.equal(drive.frame(t, .1, true), false)
  assert.equal(reading(t).lift, 0)
  drive.cancel()
  for (let i = 0; i < 90; i++) drive.frame(t, .1, true)
  assert.ok(drive.begin(t))
  const pad = parked('P1')
  assert.equal(drive.frame(pad, .1, true), false)
  assert.equal(drive.begin(pad), false)
  assert.equal(drive.active, false)
  assert.equal(drive.begin({ ...pad, setup: { mission: 'marsh' } }), false)
})
