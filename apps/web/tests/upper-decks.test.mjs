// node --test apps/web/tests/upper-decks.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  activeStands,
  apronDatum,
  flightStands,
  selectedStand,
  standApproach,
  stands,
  upperHeading,
} from '../src/sandbox/berths/operations.ts'
import { finalApproach } from '../src/sandbox/berths/final.ts'
import { guidanceColor, survey } from '../src/sandbox/approachLights/survey.ts'
import { optics } from '../src/sandbox/approachLights/light.ts'
import { destination } from '../src/sandbox/maneuver/path.ts'
import { height } from '../src/sandbox/maneuver/chart.ts'
import {
  checkpointSetup,
  flightAddress,
  launchParameters,
  nextSetup,
} from '../src/sandbox/simulation/launch.ts'
import { worldFor } from '../src/sandbox/simulation/worlds.ts'
import { keepRoads } from '../src/sandbox/simulation/roadPlan.ts'
import { body, cross, dot, initialPose, local, scale, spin } from '../src/sandbox/simulation/frames.ts'
import { horizonPose } from '../src/sandbox/flightdeck/regulation.ts'
import { goTo } from '../src/sandbox/simulation/body.ts'
import { attitudeOn, directionOn } from '../src/sandbox/simulation/stations.ts'
import { preset, RADIUS, validSave } from '../src/sandbox/simulation/schema.ts'

// Coordinates checked independently against the two bar markings on each
// climate's drawing. Each row gives east, ASL, south of U1 and U2, lead-in side.
for (const [mission, x, y, z1, z2, side] of [
  ['spaceport', 674, 826, 15, 407, -1],
  ['dustport', 754, 933, -236, 156, -1],
  ['snowport', -744, 990, 196, -196, 1],
]) {
  const setup = preset(mission),
    world = worldFor(setup),
    theme = world.theme
  test(mission + ' advertises the pair only on its own verified flight survey', () => {
    const field = stands(theme),
      all = flightStands(theme)
    assert.deepEqual(all.slice(0, -2), field)
    assert.deepEqual(
      all.slice(-2).map((b) => b.id),
      ['U1', 'U2'],
    )
    assert.ok(field.every((b) => b.type !== 'upper'))
    const plan = { world, numbers: new Float64Array() }
    keepRoads(plan)
    assert.equal(activeStands(world), field)
    keepRoads({ ...plan, upperDeck: y - 1 })
    assert.equal(activeStands(world), field)
    keepRoads({ ...plan, upperDeck: y })
    assert.equal(activeStands(world), all)
    assert.equal(activeStands({ ...world, seed: world.seed + 1 }), field)
    assert.equal(activeStands({ ...world, port: false }), field)
  })
  for (const [id, z] of [
    ['U1', z1],
    ['U2', z2],
  ]) {
    const s = { ...setup, stand: id }
    test(mission + ' ' + id + ' has a single position on the radio, chart and final approach', () => {
      const b = selectedStand(s)
      assert.deepEqual([b.x, b.deck + apronDatum, b.z, b.radius], [x, y, z, 112])
      assert.deepEqual(standApproach(s), { east: x, south: z, height: 220, velocity: [0, -9, 0] })
      assert.deepEqual(destination({ setup: s }), [x, y, z])
      assert.equal(height({ ground: 180, stand: b }, [x + 111, 0, z]), y)
      assert.equal(height({ ground: 180, stand: b }, [x + 113, 0, z]), 180)
      const url = flightAddress('https://example.invalid/sandbox.html', s)
      assert.deepEqual(launchParameters(url.search).setup, s)
      url.searchParams.set('at', '0.1,0.1')
      assert.equal(launchParameters(url.search).setup.stand, undefined)
      assert.equal(nextSetup(s, 'station').stand, undefined)
      goTo(world)
      const position_m = scale(directionOn(s.place, x, z), RADIUS + y + 220)
      const state = {
        position_m,
        velocity_m_s: cross([0, 0, spin], position_m),
        time_s: 0,
        fuel_kg: s.fuel,
      }
      const save = {
        ...s,
        version: 1,
        craft: state,
        station: { ...state, fuel_kg: 0 },
        complete: false,
      }
      assert.equal(validSave(save), true)
      assert.equal(validSave({ ...save, stand: 'U3' }), false)
      const attitude = body(upperHeading(horizonPose(state), theme))
      const axes = local(position_m)
      assert.ok(dot(attitude.nose, axes.east) * -side > 0.9999)
      assert.ok(dot(attitude.roof, axes.up) > 0.9999)
      const air = {
        ground_m: y,
        on_pad: true,
        dynamic_pressure_pa: 0,
        thermal: { coating_kg: 0 },
        environment: {
          offset_m: [x, z],
          relative_air_m_s: [0, 0, 0],
          water: false,
          obstruction: false,
        },
      }
      const pose = initialPose(state, true)
      pose.attitude_xyzw = attitudeOn(s.place, pose.attitude_xyzw)
      const t = { setup: s, air, craft: { state, altitude_m: y + 220 }, pose }
      assert.ok(finalApproach(t, 0.05))
      for (const change of [
        { ground_m: 180 },
        { ground_m: y - 1 },
        { ground_m: undefined },
        { on_pad: false },
        { environment: { ...air.environment, obstruction: true } },
        { environment: { ...air.environment, water: true } },
        { environment: { ...air.environment, offset_m: [x + 80, z] } },
      ])
        assert.equal(finalApproach({ ...t, air: { ...air, ...change } }, 0.05), undefined)
    })
    test(mission + ' ' + id + ' uses its rotated flush sockets and two pairs of beams', () => {
      const b = selectedStand(s)
      const fixtures = survey(theme, b),
        active = fixtures.filter((f) => f.role !== 'standby')
      const byRole = (role) => active.filter((f) => f.role === role)
      assert.equal(byRole('gate').length, 2)
      assert.equal(byRole('locator').length, 2)
      assert.equal(byRole('chase').length, 8)
      assert.equal(byRole('threshold').length, 2)
      assert.ok(active.every((f) => !f.ride && Math.abs(f.at[1] - b.deck) < 0.04))
      for (const f of byRole('gate')) {
        assert.equal(f.at[0], x + side * 174.5)
        assert.ok(Math.abs(Math.abs(f.at[2] - z) - 31.43) < 1e-6)
        assert.ok(Math.abs(f.at[0] + f.axis[0] - x) < 35 && f.axis[1] > 0)
      }
      for (const f of byRole('chase')) {
        const i = Math.round((f.phase * 5) / 3)
        assert.ok(f.linked && i >= 1 && i <= 4)
        assert.ok(Math.abs(f.at[0] - x - side * (174.5 - i * 11.74)) < 1e-6)
        assert.ok(Math.abs(Math.abs(f.at[2] - z) - (31.43 - i * 1.721)) < 1e-6)
      }
      for (const f of [...byRole('threshold'), ...byRole('locator')]) {
        const r = Math.hypot(f.at[0] - x, f.at[2] - z)
        assert.ok(r > 112 && r < 114)
      }
      assert.notEqual(guidanceColor(b, x, b.deck - 15, z, 0), guidanceColor(b, x, b.deck + 15, z, 0))
      const mesh = optics(fixtures)
      assert.ok(mesh.pos.length < 9000 && mesh.indices.length < 7200)
    })
  }
}

test('Upper deck requests never grant a non-port mission a stand', () => {
  for (const mission of ['alpine', 'ice', 'badlands', 'station', 'landing'])
    assert.equal(launchParameters('?flight=' + mission + '&stand=U1').setup.stand, undefined)
  for (const id of ['U0', 'U3', 'U1-A', 'U11', 'u1'])
    assert.equal(launchParameters('?flight=spaceport&stand=' + id).setup.stand, undefined)
})

test('A checkpoint restores its globe, station, launch height and temporarily inactive assignment', () => {
  const old = 'https://example.invalid/sandbox.html?flight=spaceport&stand=U1'
  const globe = launchParameters('?flight=alpine&seed=0&globe=1&at=-23.761912,81.42,0').setup
  const off = { ...preset('spaceport'), stand: 'U2', place: [2100000, 200000], height: 173 }
  for (const setup of [globe, off]) {
    const restored = checkpointSetup({ ...setup, version: 1, complete: false })
    assert.deepEqual(restored, setup)
    assert.equal(worldFor(restored).port, false)
    assert.equal(selectedStand(restored), undefined)
    const address = flightAddress(old, restored)
    assert.equal(address.searchParams.has('stand'), false)
    assert.deepEqual(worldFor(launchParameters(address.search).setup), worldFor(setup))
    assert.equal(launchParameters(address.search).setup.height, setup.height)
  }
  assert.equal(selectedStand({ ...checkpointSetup(off), place: preset('spaceport').place }).id, 'U2')
  const older = launchParameters('?flight=spaceport&stand=U2&globe=0').setup
  assert.equal(worldFor(older).globe, undefined)
  assert.equal(selectedStand(checkpointSetup(older)).id, 'U2')
  assert.equal(checkpointSetup({ ...off, height: Infinity }).height, undefined)
})
