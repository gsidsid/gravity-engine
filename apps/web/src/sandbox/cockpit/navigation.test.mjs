import assert from 'node:assert/strict'
import { test } from 'node:test'
import { RADIUS } from '../simulation/schema.ts'
import { initialPose, spin } from '../simulation/frames.ts'
import { navigation, deckReference } from './navigation.ts'

function aircraft(h, v) {
  const state = { position_m: [RADIUS + h, 0, 0], velocity_m_s: v, time_s: 0, fuel_kg: 21 }
  return { craft: { state, altitude_m: h, speed_m_s: Math.hypot(...v) }, pose: initialPose(state) }
}

test('true heading follows the body, including zero-crossing and vertical suppression', () => {
  for (const [a, label] of [
    [0, '000°'],
    [90, '090°'],
    [180, '180°'],
    [270, '270°'],
    [359.8, '000°'],
    [359.2, '359°'],
  ]) {
    const t = aircraft(500, [0, 7100, 0])
    // Rotate +X into the equatorial tangent, then turn around the local up.
    const q = ((90 - a) * Math.PI) / 360,
      u = Math.SQRT1_2
    t.pose.attitude_xyzw = [u * Math.sin(q), -u * Math.sin(q), u * Math.cos(q), u * Math.cos(q)]
    assert.equal(navigation(t).heading, label)
  }
  const t = aircraft(500, [0, 550, 0])
  for (const q of [
    [0, 0, 0, 1],
    [0, 1, 0, 0],
    [0, 0, 0.001, Math.sqrt(1 - 1e-6)],
  ]) {
    t.pose.attitude_xyzw = q
    assert.equal(navigation(t).heading, '—')
  }
})

test('deck speed and globe agree when a skip carries a thermal reserve through vacuum', () => {
  const t = aircraft(119950, [1000, 7600, 0])
  t.air = { thermal: { coating_kg: 27.5 }, vertical_m_s: 999 }
  assert.equal(deckReference(t), 'surface')
  assert.ok(Math.abs(navigation(t).speed - Math.hypot(1000, 7600 - spin * (RADIUS + 119950))) < 1e-9)
  assert.equal(navigation(t).vertical, 999)
  const vacuum = aircraft(131931.5936011942, [1000, 7600, 0])
  vacuum.air = t.air
  for (const frame of [vacuum, structuredClone(vacuum)]) {
    assert.equal(deckReference(frame), 'orbit')
    assert.equal(navigation(frame).speed, frame.craft.speed_m_s)
    assert.equal(navigation(frame).vertical, 1000)
  }
})
