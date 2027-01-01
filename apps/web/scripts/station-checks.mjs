// node --test apps/web/scripts/station-checks.mjs
// A flight that crosses the ground charts of several stations. Nothing that the
// ship feels may show where one chart ends and the next begins.
import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { add, initialPose, mag, scale, sub, surfaceVelocity } from '../src/sandbox/simulation/frames.ts'
import { RADIUS, preset, saveFrame, validSave } from '../src/sandbox/simulation/schema.ts'
import { attitudeOn, between, directionOn, nearestStation, offsetOn, plots, shares, shipLocation, vectorOn } from '../src/sandbox/simulation/stations.ts'
import { placeShip } from '../src/sandbox/simulation/destinations.ts'
import { worldFor } from '../src/sandbox/simulation/worlds.ts'
import { older, solve } from './landing.mjs'

const replies = []
const old = globalThis.self
const port = (globalThis.self = { postMessage: (reply) => replies.push(structuredClone(reply)) })
after(() => (globalThis.self = old))
await import('../src/sandbox/simulation/flight.worker.ts')
async function send(data) {
  await port.onmessage({ data: structuredClone(data) })
  const reply = replies.pop()
  assert.equal(reply.kind, 'tick', reply.message)
  return reply.tick
}
const fly = (dt) =>
  send({ kind: 'pilot', dt, axes: [0, 0, 0], assist: true, throttle: 0, samples: false })

/** A ship high over a place of the chart of the flight, with a speed over the ground. */
async function launch(setup, [east, south], height, velocity) {
  const save = saveFrame(await send({ kind: 'reset', setup }))
  const position_m = scale(directionOn(setup.place, east, south), RADIUS + height)
  const still = { ...save.craft, position_m, velocity_m_s: [0, 0, 0], time_s: 0 }
  const wind = scale(surfaceVelocity(still), -1)
  const craft = { ...still, velocity_m_s: add(wind, vectorOn(setup.place, velocity)) }
  const pose = initialPose(craft, false, true)
  return send({ kind: 'restore', save: { ...save, craft, pose, station: { ...save.station, time_s: 0 } } })
}

for (const [mission, place] of [
  ['meadow', undefined],
  ['marsh', [39732488, -161760629]],
  ['dune', [-71000000, 179990000]],
])
  test(`${mission} ${place ?? 'home'}: a fast ship changes charts and feels nothing`, async (t) => {
    const setup = { ...older(mission), ...(place ? { place } : {}) }
    let last = await launch(setup, [0, 0], 30000, [1500, -200, 700])
    const charts = new Set()
    let [jump, turn] = [0, 0]
    for (let i = 0; i < 80; i++) {
      const next = await fly(0.5)
      if (next.air?.landed || next.air?.crashed || next.hardware?.failed) break
      const { state } = next.craft
      const [east, south] = offsetOn(next.setup.place, state)
      charts.add(String(next.setup.place))
      assert.ok(Math.hypot(east, south) < 8600, `${east} ${south} on ${next.setup.place}`)
      // The chart of the reading may be the one that the ship has just left.
      const world = worldFor(next.setup)
      const here = solve(world, state).environment
      assert.ok(Math.hypot(here.offset_m[0] - east, here.offset_m[1] - south) < 1e-3)
      if (last.setup.place !== next.setup.place) {
        const before = solve(worldFor(last.setup), state)
        const now = solve(world, state)
        jump = Math.max(jump, Math.abs(before.ground_m - now.ground_m))
        turn = Math.max(turn, mag(sub(before.state.velocity_m_s, now.state.velocity_m_s)))
        const save = saveFrame(next)
        assert.ok(validSave(save))
        const back = await send({ kind: 'restore', save })
        assert.deepEqual(back.setup.place, next.setup.place)
        assert.deepEqual(back.craft.state, state)
      }
      last = next
    }
    t.diagnostic(`${charts.size} charts, ground differs by ${jump.toFixed(3)} m`)
    assert.ok(charts.size >= 3, `${charts.size} charts`)
    assert.equal(turn, 0)
    assert.ok(jump < 3, `${jump}`)
  })

test('a ship leaves its port and finds it again', async () => {
  const setup = preset('spaceport')
  // The city extends well beyond the original 18.5 km field. Fly in
  // from outside the 126 km handoff and cross back inside 117 km.
  await launch(setup, [127000, 0], 20000, [-900, 0, 0])
  let next = await fly(0.1)
  assert.notDeepEqual(next.setup.place, setup.place, 'still on the chart of the port')
  assert.ok(validSave(saveFrame(next)))
  for (let i = 0; i < 40 && !worldFor(next.setup).port; i++) next = await fly(0.5)
  assert.deepEqual(next.setup.place, setup.place)
  assert.equal(worldFor(next.setup).port, true)
})

test('a checkpoint outside the recorded chart uses the ship location before the first surface query', async () => {
  const setup = placeShip({ place: [-10588300, -99859700], start: 'air', height: 500 })
  const save = saveFrame(await send({ kind: 'reset', setup }))
  const at = [30_000, 0], up = directionOn(setup.place, ...at)
  const position_m = scale(up, RADIUS + 1200)
  const stationary = { ...save.craft, position_m, velocity_m_s: [0, 0, 0] }
  const craft = { ...stationary, velocity_m_s: add(scale(surfaceVelocity(stationary), -1), scale(up, 2)) }
  const felled = [{ at, way: [0.6, 0.8], height_m: 20, speed_m_s: 9, time_s: 0 }]
  // The contact lattice is square. A long diagonal still has valid
  // support, including the margin just outside the last drawn tile.
  const corner = scale(directionOn(setup.place, 20_500, 20_500), RADIUS + 1200)
  const overlap = await send({ kind: 'restore', save: { ...save, craft: { ...craft, position_m: corner } } })
  assert.deepEqual(overlap.setup.place, setup.place)
  const stale = { ...save, air: { ...save.air, state: craft, ground_m: 1195 }, craft, felled }
  assert.ok(validSave(stale))
  const restored = await send({ kind: 'restore', save: stale })
  const { place } = restored.setup
  assert.deepEqual(place, nearestStation(up))
  assert.deepEqual(restored.craft.state, craft)
  assert.deepEqual(restored.station.state, stale.station)
  assert.deepEqual(restored.felled[0].at, offsetOn(place, { position_m: up, time_s: 0 }))
  const actual = solve(worldFor(restored.setup), craft)
  assert.ok(Math.abs(restored.air.ground_m - actual.ground_m) < 1e-6)
  assert.ok(validSave(saveFrame(restored)))
  assert.ok(!(await fly(.05)).air.crashed)

  // A stale observation cannot lift a descending ship away from impact.
  const sink = { ...craft, position_m: scale(up, RADIUS + actual.ground_m + 15), velocity_m_s: add(craft.velocity_m_s, scale(up, -42)) }
  const fall = await send({ kind: 'restore', save: { ...stale, craft: sink } })
  assert.deepEqual(fall.craft.state, sink)
  assert.ok((await fly(.8)).air.crashed)
  const buried = { ...sink, position_m: scale(up, RADIUS + actual.ground_m - 5) }
  await assert.rejects(send({ kind: 'restore', save: { ...stale, craft: buried } }), /below the ground/)
})

test('a live Kestrel crosses both poles and the date line in both directions', async () => {
  for (const [place, offset, velocity, centre] of [
    [[89_537_000, 110_000_000], [0, -7900], [0, 0, -360], [90_000_000, 0]],
    [[-89_537_000, 74_000_000], [0, 7900], [0, 0, 360], [-90_000_000, 0]],
    [[0, -179_537_000], [-7900, 0], [-360, 0, 0], [0, 180_000_000]],
    [[0, 179_537_000], [7900, 0], [360, 0, 0], [0, 180_000_000]],
  ]) {
    const setup = placeShip({ place, start: 'air', height: 4000, weather: 10 })
    const start = await launch(setup, offset, 4000, velocity)
    const end = await fly(1.35)
    const state = end.craft.state
    assert.ok(!end.air.crashed && !end.air.failed && !end.hardware.failed)
    assert.ok(Math.abs(state.time_s - 1.35) < 1e-8)
    assert.deepEqual(end.setup.place, centre)
    assert.notEqual(Math.sign(shipLocation(start.craft.state)[1]), Math.sign(shipLocation(state)[1]))
    const [x, z] = offsetOn(centre, state), [e, s] = end.air.environment.offset_m
    assert.ok(Math.hypot(x - e, z - s) < 1e-5)
    assert.ok(Math.abs(solve(worldFor(start.setup), state).ground_m - end.air.ground_m) < 1)
    const save = saveFrame(end)
    assert.ok(validSave(save))
    assert.deepEqual((await send({ kind: 'restore', save })).craft.state, state)
  }
})

test('a ship close to the ground keeps the ground under it', async () => {
  const setup = older('meadow')
  const ground = solve(worldFor(setup), (await launch(setup, [9000, 1000], 9000, [0, 0, 0])).craft.state).ground_m
  // The setup of a save is kept until a command moves the ship.
  const save = saveFrame(await send({ kind: 'reset', setup }))
  const low = { ...save.craft, position_m: scale(directionOn(undefined, 9000, 1000), RADIUS + ground + 12) }
  const craft = { ...low, velocity_m_s: scale(surfaceVelocity({ ...low, velocity_m_s: [0, 0, 0] }), -1) }
  await send({ kind: 'restore', save: { ...save, craft, pose: initialPose(craft, true, true) } })
  const next = await fly(0.1)
  assert.equal(next.setup.place, undefined)
})

test('a flight that begins anywhere is the same flight', async () => {
  const at = (place) =>
    send({ kind: 'reset', setup: { ...older('meadow'), ...(place ? { place } : {}) } })
  const [a, b] = [await at(), await at([39732488, -161760629])]
  const east = (t) => {
    const v = surfaceVelocity(t.craft.state)
    return [vectorOn(t.setup.place, [1, 0, 0]), vectorOn(t.setup.place, [0, 1, 0]), vectorOn(t.setup.place, [0, 0, 1])]
      .map((axis) => axis.reduce((sum, x, i) => sum + x * v[i], 0))
  }
  east(a).forEach((v, i) => assert.ok(Math.abs(v - east(b)[i]) < 0.05, `${east(a)} ${east(b)}`))
  const turned = attitudeOn(b.setup.place, a.pose.attitude_xyzw)
  const same = Math.abs(turned.reduce((sum, v, i) => sum + v * b.pose.attitude_xyzw[i], 0))
  assert.ok(same > 1 - 1e-6, `${same}`)
})

test('the quick lookups for plants agree with the plain ones', () => {
  let n = 1
  const next = () => (n = (n * 16807) % 2147483647) / 2147483647
  const spread = (size) => (next() - 0.5) * size
  const charts = [undefined, [0, 180000], [-24775000, 43798000], [89990000, 1000], [90000000, 0], [100000, 179999000], [60000, -60000]]
  for (let i = 0; i < 12; i++) charts.push(nearestStation([spread(1), spread(1), spread(1)]))
  for (const place of charts) {
    const all = plots(place, [spread(9000), spread(9000)], 6700)
    for (let i = 0; i < 300; i++) {
      const [x, z] = [spread(12000), spread(12000)]
      const seen = { position_m: directionOn(place, x, z), time_s: 0 }
      for (const other of charts.slice(0, 3)) {
        const plain = offsetOn(other, seen),
          quick = between(place, other)(x, z)
        assert.ok(plain.every((v, k) => v === quick[k] || Math.abs(v - quick[k]) < 1e-6 * Math.max(1, Math.abs(v) / 1e4)))
      }
      // Every place has one owner at most, and that is the closest station.
      const owners = all.filter((p) => p.owns(...p.from(x, z)))
      assert.ok(owners.length <= 1)
      const [home] = shares(undefined, 0, 0)
      assert.deepEqual(home, [1, 0, 0])
      const sum = shares(place, x, z).reduce((a, [w]) => a + w, 0)
      assert.ok(Math.abs(sum - 1) < 1e-9)
      if (!owners.length) continue
      const [a, b] = owners[0].from(x, z)
      const near = nearestStation(seen.position_m),
        [east, south] = offsetOn(near, seen)
      const first = offsetOn(undefined, seen)
      const expected = Math.hypot(...first) < 9000 ? first : [east, south]
      assert.ok(Math.hypot(a - expected[0], b - expected[1]) < 1e-3)
    }
  }
})
