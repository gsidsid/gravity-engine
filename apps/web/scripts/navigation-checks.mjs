// Exercise the headless pilot + prediction pipeline over the deployed WASM ABI.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { initSync } from '../src/pkg/gravity.js'
import { mag, sub, zero, local, dot } from '../src/sandbox/simulation/frames.ts'
import { MISSIONS, saveFrame, preset, setupOf, validSave } from '../src/sandbox/simulation/schema.ts'
import { bodyOf } from '../src/sandbox/simulation/body.ts'
import { relativeFrame } from '../src/sandbox/simulation/neighborhood.ts'

initSync({ module: readFileSync(new URL('../src/pkg/gravity_bg.wasm', import.meta.url)) })
const old = globalThis.self
const replies = []
const port = (globalThis.self = { postMessage: (reply) => replies.push(structuredClone(reply)) })
after(() => {
  if (old === undefined) delete globalThis.self
  else globalThis.self = old
})
await import('../src/sandbox/simulation/flight.worker.ts')
async function send(data) {
  await port.onmessage({ data: structuredClone(data) })
  assert.equal(replies.length, 1)
  const reply = replies.pop()
  assert.equal(reply.kind, data.kind === 'plan' ? 'forecast' : 'tick', reply.message)
  return reply.tick ?? reply
}
const reset = (mission) => send({ kind: 'reset', setup: preset(mission) })
const restore = (save) => send({ kind: 'restore', save })
const fly = (dt, throttle = 0, axes = zero) =>
  send({ kind: 'pilot', dt, axes, assist: true, throttle, samples: false })
const forecast = (snapshot, at, dv, throttle = 1, scope = 'local') =>
  send({ kind: 'plan', snapshot, spec: { dv, at, delay: 0, scope, throttle }, revision: 5 })
const near = (value, target, tolerance = 1e-8) =>
  assert.ok(Math.abs(value - target) < tolerance, JSON.stringify({ value, target, tolerance }))

test('the station is in orbit around the planet of the flight', async () => {
  for (const mission of ['station', 'dune']) {
    const t = await reset(mission)
    const { radius_m, mu } = bodyOf(t.setup)
    const { position_m, velocity_m_s } = t.station.state
    near(mag(position_m) - radius_m, MISSIONS.station.alt, 1000)
    near(mag(velocity_m_s), Math.sqrt(mu / mag(position_m)), 3)
  }
})

test('a moving station trajectory uses the station frame and leaves both live bodies untouched', async () => {
  const t = await reset('station')
  const result = await forecast(t, 17, [0.7, 0.53, -0.41], 0.17)
  const { track, maneuver } = result
  assert.equal(track.kind, 'station')
  assert.ok(maneuver.enough)
  assert.equal(maneuver.at, 17)
  assert.equal(result.revision, 5)
  near(mag(track.coast[0].p), t.range)
  near(track.coast.at(-1).time, 1200)
  assert.ok(track.closest && mag(track.closest.p) <= mag(track.planned.at(-1).p))
  assert.ok(mag(sub(track.planned.at(-1).p, track.coast.at(-1).p)) > 100)
  assert.deepEqual(saveFrame(await fly(0)), saveFrame(t))
  const actual = await fly(17)
  near(mag(sub(relativeFrame(t).position(actual), track.node)), 0, 1e-6)
  const { east, up, north } = local(actual.station.state.position_m)
  for (const [i, axis] of [east, up, north].entries())
    near(dot(maneuver.direction, axis) * mag(maneuver.dv), maneuver.dv[i])
})

test('both maps keep a fixed ignition epoch as live time advances', async () => {
  for (const scope of ['orbit', 'local']) {
    const start = await reset('station'),
      at = 30.3
    const first = await forecast(start, at, [0, 2, 0], 1, scope)
    const middle = await forecast(await fly(4.125), at, [0, 2, 0], 1, scope)
    near(mag(sub(first.maneuver.point.position_m, middle.maneuver.point.position_m)), 0, 1e-5)
    const missed = await forecast(await fly(45), at, [0, 2, 0], 1, scope)
    assert.equal(missed.maneuver.reason, 'late')
    assert.equal(missed.maneuver.enough, false)
    assert.equal(missed.maneuver.at, at)
    const different = await reset('entry')
    const earlier = await forecast(start, at, [0, 2, 0], 1, scope)
    assert.deepEqual(earlier, first)
    assert.deepEqual(saveFrame(await fly(0)), saveFrame(different))
  }
})

test('surface trials finish at real contact and use vertical vehicle thrust including propellant', async () => {
  const t = await reset('landing')
  const late = await forecast(t, 10, [0, 5, 0])
  assert.equal(late.maneuver.reason, 'impact')
  const f = await forecast(t, 0, [0, 4, 0])
  assert.equal(f.track.kind, 'surface')
  assert.deepEqual(f.track.target, zero)
  assert.equal(f.maneuver.enough, true)
  assert.ok(f.track.coast.at(-1).time < 5 && f.track.coast.at(-1).p[1] < 0.001)
  const next = await fly(f.maneuver.duration, 1)
  // The forecast keeps the control surfaces at rest. The assist moves them a
  // little, which is the whole difference of 0.02 mm.
  near(mag(sub(f.craft.state.position_m, next.craft.state.position_m)), 0, 0.00005)
  near(next.craft.state.fuel_kg, f.craft.state.fuel_kg, 0.000001)
  const hit = await fly(8)
  assert.ok(hit.air.crashed && hit.hardware.drive.integrity < 1)
  assert.equal(hit.hardware.thrust_fraction, 0)
  assert.deepEqual(saveFrame(await restore(saveFrame(hit))), saveFrame(hit))
})

test('free flight displays real gravitational departure from the moving tangent', async () => {
  const t = await reset('raise')
  const f = await forecast(t, 5, [0.01, 0, 0.09], 0.1)
  assert.equal(f.track.kind, 'inertial')
  near(mag(f.track.coast[0].p), 0)
  assert.ok(f.track.node[1] < -100)
  assert.ok(f.track.planned.at(-1).p[2] < -8)
  assert.ok(f.maneuver.enough)
  const invalid = await forecast(t, 200, [0.01, 0, 0])
  assert.equal(invalid.maneuver.reason, 'duration')
})

test('ambient damage persists across resume and reduces both predicted and delivered power', async () => {
  const base = await reset('station'),
    saved = saveFrame(base)
  saved.hardware.drive.integrity = 0.6
  saved.hardware.cabin.integrity = 0.4
  const damaged = await restore(saved)
  const normal = await forecast(base, 0, [1.8, 0, 0])
  const reduced = await forecast(damaged, 0, [1.8, 0, 0])
  near(normal.maneuver.duration / reduced.maneuver.duration, 0.6)
  const t = await fly(0.1, 1, [0, 0, 1])
  near(t.craft.thrust_n, 120000)
  near(t.pose.jets[2], 0.4)
  const snap = saveFrame(t)
  const coast = await fly(20)
  await restore(snap)
  assert.deepEqual(await fly(20), coast)
  for (const corrupt of [0 / 0, -0.1, 1.0001]) {
    const s = structuredClone(snap)
    s.hardware.drive.integrity = corrupt
    assert.equal(validSave(s), false)
  }
})

import { navigation, stops, wheelPixels } from '../src/sandbox/view/navigation.ts'
import { resolveHull } from '../src/sandbox/vessel/shape.ts'

test('the continuous dolly crosses the cockpit in both directions, and keeps the exterior adjustable', () => {
  const rig = navigation()
  const settle = () => {
    for (let i = 0; i < 180; i++) rig.step(1 / 60)
  }
  // One tick used to cross the cabin unasked. Even a single large page
  // event now changes only optical range. A new gesture starts unarmed.
  rig.scroll(-100)
  settle()
  assert.equal(rig.band,'ship')
  assert.ok(rig.level>1.8&&rig.level<2)
  rig.scroll(wheelPixels(-4, 2, 900))
  settle()
  assert.equal(rig.band,'ship')
  for(const [direction,stop] of [[-1,'cockpit'],[-1,'maneuver'],[1,'cockpit'],[1,'ship']]){
    for(let i=0;i<24;i++)rig.scroll(direction*120)
    settle()
    assert.equal(rig.band,stop)
    assert.equal(rig.level,stops[stop])
  }
  rig.scroll(wheelPixels(10, 1, 900))
  settle()
  assert.ok(rig.level>2&&rig.level<2.1)
  for(let i=0;i<21;i++)rig.scroll(120)
  settle()
  assert.equal(rig.band,'ship')
  near(rig.level,3)
  for(let i=0;i<6;i++)rig.scroll(120)
  settle()
  assert.equal(rig.band,'orbit')
  for(let i=0;i<10;i++)rig.scroll(-110)
  settle()
  assert.equal(rig.band,'orbit')
  near(rig.level,3.74)
  rig.scroll(34)
  settle()
  assert.ok(rig.level>3.74)
  // Direct activation still crosses every optical frame continuously.
  rig.go(stops.maneuver)
  const seen = new Set()
  for (let i = 0; i < 240; i++) {
    const last = rig.level
    const { level, band } = rig.step(1 / 60)
    assert.ok(last >= level && last - level <= 3.45 / 60 + 1e-8)
    if (band === 'maneuver') assert.ok(level < 0.105)
    seen.add(band)
  }
  assert.deepEqual([...seen], ['orbit', 'ship', 'cockpit', 'maneuver'])
  assert.equal(rig.level, 0)
})

test('a physical survey flight with a custom airframe and a zero seed can be resumed exactly', async () => {
  const setup = { ...preset('marsh'), seed: 0, hull: resolveHull({ span: 1.12 }) }
  const first = await send({ kind: 'reset', setup })
  const { air } = first
  assert.ok(air.environment.visibility_m > 0)
  assert.ok(air.environment.relative_air_m_s.every(Number.isFinite))
  near(first.craft.altitude_m - air.ground_m, 89.5, 1e-5)
  const saved = saveFrame(await fly(0.2, 0.1, [0.2, 0.1, 0.3]))
  assert.ok(validSave(saved))
  assert.equal(saved.seed, 0)
  assert.deepEqual(saved.hull, setup.hull)
  assert.equal(validSave({ ...saved, seed: 2 ** 32 }), false)
  const resume = await fly(0.12, 0.2)
  const copy = await restore(JSON.parse(JSON.stringify(saved)))
  assert.deepEqual(copy.setup, setup)
  const replay = await fly(0.12, 0.2)
  assert.deepEqual(replay.air.environment, resume.air.environment)
  assert.deepEqual(saveFrame(replay), saveFrame(resume))
})

import {
  launchParameters,
  nextSetup,
  flightAddress,
  onApproach,
} from '../src/sandbox/simulation/launch.ts'

test('flight links roundtrip seeds and isolate camera settings from a subsequent launch', () => {
  const { setup, band } = launchParameters('?flight=spaceport&seed=0&camera=cockpit')
  assert.equal(band, 'cockpit')
  assert.equal(setup.seed, 0)
  assert.ok(onApproach(setup))
  const hull = resolveHull({ span: 20.6 })
  const next = nextSetup({ ...setup, hull }, 'ice', 4294967295)
  assert.deepEqual(next.hull, hull)
  // On the globe another number is another place of the same planet.
  assert.ok(next.globe && next.place)
  assert.equal(next.seed, preset('ice').seed)
  assert.notDeepEqual(nextSetup(setup, 'ice', 1).place, nextSetup(setup, 'ice', 2).place)
  const link = flightAddress('http://localhost/sandbox.html?camera=orbit&extra=1', next)
  assert.equal(link.searchParams.get('extra'), '1')
  assert.equal(launchParameters(link.search).band, 'ship')
  assert.equal(launchParameters(link.search).setup.seed, next.seed)
  assert.equal(nextSetup(next, 'station', 8).seed, undefined)
  assert.deepEqual(
    launchParameters('?flight=constructor&seed=-1&camera=toString').setup,
    preset('station'),
  )
  assert.deepEqual(launchParameters(link.search).setup.place, next.place)
  assert.deepEqual(launchParameters('?flight=ice&seed=1e2').setup, preset('ice'))
  // An old address still finds its own small world.
  for (const query of ['?flight=ice&seed=50', '?flight=ice&globe=0']) {
    const old = launchParameters(query).setup
    assert.deepEqual([old.seed, old.globe, old.place], [50, undefined, undefined])
    const again = flightAddress('http://localhost/sandbox.html', old)
    assert.deepEqual(launchParameters(again.search).setup, old)
  }
})

test('the address of a restored save leads back to its own place', async () => {
  const flight = nextSetup(preset('station'), 'meadow', 3)
  const saved = saveFrame(await send({ kind: 'reset', setup: flight }))
  assert.ok(validSave(saved))
  const link = flightAddress('http://localhost/sandbox.html', setupOf(saved))
  const again = launchParameters(link.search).setup
  assert.deepEqual([again.place, again.globe, again.seed], [flight.place, true, flight.seed])
})

test('port approaches include orthogonal flight and a recoverable vertical landing', async () => {
  const high = await reset('snowport')
  const { align, body, unit, surfaceVelocity } = await import('../src/sandbox/simulation/frames.ts')
  near(dot(body(high.pose).nose, unit(surfaceVelocity(high.craft.state))), 1)
  near(high.craft.altitude_m - high.air.ground_m, 1150)
  const deck = await reset('dustport')
  assert.ok(deck.air.on_pad)
  near(deck.air.vertical_m_s, -9)
  near(deck.craft.altitude_m - deck.air.ground_m, 105)
  const coast = saveFrame(deck)
  const crash = await fly(5)
  assert.ok(crash.air.crashed && crash.air.on_pad)
  await restore(coast)
  let actual = deck
  for (let i = 0; i < 180 && !actual.air.landed && !actual.air.crashed; i++) {
    const h = actual.craft.altitude_m - actual.air.ground_m
    const down = -actual.air.vertical_m_s
    const target = Math.min(16, Math.sqrt(2 * 4.2 * Math.max(0, h - 1)) + 1)
    const thrust = Math.max(
      0,
      Math.min(1, ((9.8 + 3 * (down - target)) * (8900 + actual.craft.state.fuel_kg)) / 200000),
    )
    // The wind pushes the broad wings, so lean against the drift.
    const v = surfaceVelocity(actual.craft.state)
    const up = unit(actual.craft.state.position_m)
    const drift = v.map((x, k) => x + down * up[k])
    const lean = up.map((x, k) => x - drift[k] * Math.min(0.08, 0.16 / Math.max(1, mag(drift))))
    actual = await fly(0.1, thrust, align(actual.pose, lean))
  }
  assert.ok(actual.air.landed && actual.air.on_pad)
  assert.ok(actual.craft.state.fuel_kg < deck.craft.state.fuel_kg)
})
