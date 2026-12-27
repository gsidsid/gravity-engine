import assert from 'node:assert/strict'
import test from 'node:test'
import sky from '../../../worlds/sky.json' with { type: 'json' }
import { wanderersAt } from '../src/sandbox/aloft/wanderers.ts'

const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0)
const sun = [0.6, 0, 0.8]
const north = [0, 1, 0]

test('the inner planets stay near the sun and the outer ones reach the other side', () => {
  const least = {}
  const { period_s } = sky.home.orbit
  for (let k = 0; k < 4000; k++)
    for (const p of wanderersAt((k / 200) * period_s, sun, north)) {
      assert.ok(Math.abs(Math.hypot(...p.way) - 1) < 1e-9)
      assert.ok(p.light.every((v) => v >= 0 && v <= 2.2))
      // All lie in the plane of the orbits.
      assert.ok(Math.abs(dot(p.way, north)) < 1e-9)
      least[p.name] = Math.min(least[p.name] ?? 1, dot(p.way, sun))
    }
  const angle = (name) => (Math.acos(least[name]) * 180) / Math.PI
  assert.ok(angle('Mercury') > 21 && angle('Mercury') < 24)
  assert.ok(angle('Venus') > 44 && angle('Venus') < 48)
  for (const name of ['Mars', 'Jupiter', 'Saturn']) assert.ok(angle(name) > 170, name)
})

test('Venus and Jupiter outshine the rest, and no direction of the sun breaks it', () => {
  const bright = Object.fromEntries(sky.planets.map((p) => [p.name, 0]))
  for (let k = 0; k < 500; k++)
    for (const p of wanderersAt((k / 50) * sky.home.orbit.period_s, sun, north))
      bright[p.name] = Math.max(bright[p.name], ...p.light)
  assert.ok(bright.Venus > bright.Jupiter && bright.Jupiter > bright.Saturn)
  assert.ok(bright.Saturn > bright.Uranus && bright.Pluto < 0.05)
  for (const p of wanderersAt(5, north, north)) assert.ok(p.way.every(Number.isFinite))
})
