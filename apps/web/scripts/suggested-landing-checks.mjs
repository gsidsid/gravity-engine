// The landing that the planner suggests, on every kind of land and at every
// stand. Run under Node 24 after building the same WASM package as the sandbox.
import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { contact, state, worst } from './landing.mjs'
import { stands } from '../src/sandbox/berths/operations.ts'
import { suggestion } from '../src/sandbox/maneuver/path.ts'
import { initialPose, zero } from '../src/sandbox/simulation/frames.ts'
import { preset, saveFrame } from '../src/sandbox/simulation/schema.ts'
import { approaches, worldFor } from '../src/sandbox/simulation/worlds.ts'

const replies = []
const old = globalThis.self
const port = (globalThis.self = { postMessage: (reply) => replies.push(structuredClone(reply)) })
after(() => (globalThis.self = old))
await import('../src/sandbox/simulation/flight.worker.ts')
async function send(data, kind) {
  await port.onmessage({ data: structuredClone(data) })
  const reply = replies.pop()
  assert.equal(reply.kind, kind, reply.message)
  return reply
}
const reset = async (setup) => (await send({ kind: 'reset', setup }, 'tick')).tick
/** The path that the planner suggests to a ship, and how its forecast ends. */
async function suggest(t) {
  const path = suggestion(t)
  const spec = { scope: 'local', dv: zero, delay: 0, throttle: 1, path }
  const { maneuver } = await send({ kind: 'plan', spec, revision: 1 }, 'forecast')
  return { last: path.points.at(-1), maneuver }
}
/** A ship that hovers upright over a place of the chart. */
async function hover(from, east, south, clearance) {
  const save = saveFrame(from)
  const ground = contact(worldFor(from.setup), east, south).height
  const craft = { ...state(east, south, ground + clearance, -1), fuel_kg: save.craft.fuel_kg }
  const pose = initialPose(craft, true, true)
  return (await send({ kind: 'restore', save: { ...save, craft, pose } }, 'tick')).tick
}

// The forest flight uses the same land as the alpine one.
for (const mission of Object.keys(approaches).filter((name) => name !== 'forest'))
  test(`${mission}: a slow ship is offered level, dry ground that it reaches`, async (t) => {
    const search = worst()
    let landed = 0
    let wet = 0
    const seeds = [undefined, 1234]
    const places = [0, 1, 2, 3]
    for (const seed of seeds) {
      const setup = { ...preset(mission), ...(seed === undefined ? {} : { seed }) }
      const world = worldFor(setup)
      const from = await reset(setup)
      for (const k of places) {
        const [angle, r] = [2.4 * k + 0.3, 350 + 560 * k]
        const [east, south] = [Math.round(r * Math.cos(angle)), Math.round(r * Math.sin(angle))]
        const at = `${mission} ${world.seed} at ${east} ${south}`
        const ship = await hover(from, east, south, [25, 60, 140][k % 3])
        const { last, maneuver } = await suggest(ship)
        assert.equal(maneuver.enough, true, `${at}: ${maneuver.reason}`)
        assert.equal(maneuver.evaluation.landed, !!last.land, at)
        if (!last.land) continue
        landed++
        const ground = contact(world, last.p[0], last.p[2])
        search.add(Math.hypot(last.p[0] - east, last.p[2] - south), at)
        assert.equal(ground.obstruction, false, at)
        if (ground.water) {
          // Only with no dry ground in reach, and then without a crossing.
          assert.ok(Math.hypot(last.p[0] - east, last.p[2] - south) < 0.1, at)
          wet++
          continue
        }
        assert.ok(ground.tilt < 12, `${at}: ${ground.tilt}°`)
        assert.ok(Math.abs(ground.height - last.p[1]) < 0.01, at)
      }
    }
    t.diagnostic(`furthest crossing: ${search}`)
    assert.ok(mission === 'ocean' || wet <= 2, `${wet} on water`)
    // The others are told to climb, because all ground in reach is steep.
    assert.ok(landed >= 0.6 * seeds.length * places.length, `${landed}`)
  })

test('the forest flight lands on level ground from where it starts', async () => {
  const start = await reset(preset('forest'))
  const [east, south] = start.air.environment.offset_m
  const { last, maneuver } = await suggest(start)
  assert.ok(maneuver.enough && maneuver.evaluation.landed, maneuver.reason)
  // The land may change. Wherever the ship starts, straight down only counts
  // if that ground is level.
  const below = contact(worldFor(start.setup), east, south)
  assert.ok(below.tilt < 12 || Math.hypot(last.p[0] - east, last.p[2] - south) > 10)
})

test('every stand of every port is reached by the suggested landing', async () => {
  for (const mission of ['spaceport', 'snowport', 'dustport']) {
    const setup = preset(mission)
    for (const stand of stands(worldFor(setup).theme)) {
      const { last, maneuver } = await suggest(await reset({ ...setup, stand: stand.id }))
      const at = `${mission} ${stand.id}`
      assert.equal(maneuver.enough, true, `${at}: ${maneuver.reason}`)
      // The deep bays start with a descent from far above.
      assert.equal(!!last.land, !stand.capital, at)
      if (last.land) assert.deepEqual([last.p[0], last.p[2]], [stand.x, stand.z], at)
    }
  }
})
