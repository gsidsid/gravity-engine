// The landing that the planner suggests, on every kind of land and at every
// stand. Run under Node 24 after building the same WASM package as the sandbox.
import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { isDeepStrictEqual } from 'node:util'
import { contact, flights, state, upright, worst } from './landing.mjs'
import { stands } from '../src/sandbox/berths/operations.ts'
import { suggestion } from '../src/sandbox/maneuver/path.ts'
import { zero } from '../src/sandbox/simulation/frames.ts'
import { preset, saveFrame } from '../src/sandbox/simulation/schema.ts'
import { approaches, worldFor } from '../src/sandbox/simulation/worlds.ts'
import { ground_seat, ground_stones, landscape } from '../src/pkg/gravity.js'
import { spread } from '../src/sandbox/genesis/natives.ts'
import { grid } from '../src/sandbox/land/field.ts'
import { row, unpackRubble } from '../src/sandbox/land/rubble.ts'
import { scatter } from '../src/sandbox/land/scatter.ts'
import { seating, unpack, unseat } from '../src/sandbox/simulation/survey.ts'
import { treesNear, treesOf } from '../src/sandbox/simulation/trees.ts'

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
  const { place } = from.setup
  const craft = { ...state(east, south, ground + clearance, -1, place), fuel_kg: save.craft.fuel_kg }
  const pose = upright(east, south, ground + clearance, place)
  return (await send({ kind: 'restore', save: { ...save, craft, pose } }, 'tick')).tick
}

// The forest flight uses the same land as the alpine one.
for (const mission of Object.keys(approaches).filter((name) => name !== 'forest'))
  test(`${mission}: a slow ship is offered level, dry ground that it reaches`, async (t) => {
    const search = worst()
    let landed = 0
    let wet = 0
    const setups = flights(mission)
    const places = [0, 1, 2, 3]
    for (const setup of setups) {
      const world = worldFor(setup)
      const from = await reset(setup)
      for (const k of places) {
        const [angle, r] = [2.4 * k + 0.3, 350 + 560 * k]
        const [east, south] = [Math.round(r * Math.cos(angle)), Math.round(r * Math.sin(angle))]
        const at = `${mission} ${world.seed} ${world.place ?? ''} at ${east} ${south}`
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
    // A marsh has the most open water.
    assert.ok(mission === 'ocean' || wet <= (mission === 'marsh' ? 3 : 2), `${wet} on water`)
    // The others are told to climb, because all ground in reach is steep.
    assert.ok(landed >= 0.6 * setups.length * places.length, `${landed}`)
  })

/** The trees that the page plants on a world, and the rocks it draws. */
function growth(world) {
  const key = JSON.stringify(world)
  const survey = unpack(landscape(key, false, 0, 0))
  const seat = unseat(ground_seat(key, seating.step / 8, seating.half, 0, seating.rows, 0, 0))
  const data = {
    ...world,
    axis: survey.east,
    south: survey.south,
    vertices: survey.vertices,
    biomes: survey.biomes,
    sea: survey.waves.length ? survey.sea : undefined,
    seat: { step: seating.step, ...seat },
  }
  const list = treesOf(scatter(data, grid(data).climate).patches, spread)
  const tiles = new Map()
  /** Free ground from a place to the next rock at least `least` metres wide. */
  const rocks = (x, z, least) => {
    let gap = Infinity
    for (const dx of [-16, 0, 16])
      for (const dz of [-16, 0, 16]) {
        const [i, j] = [Math.floor((x + dx) / 16), Math.floor((z + dz) / 16)]
        const name = `${i}:${j}`
        if (!tiles.has(name)) tiles.set(name, unpackRubble(ground_stones(key, 1, i, j)))
        const { origin, stones } = tiles.get(name)
        for (let k = 0; k < stones.length; k += row)
          if (stones[k + 11] >= least)
            gap = Math.min(
              gap,
              Math.hypot(origin[0] + stones[k] - x, origin[2] + stones[k + 2] - z) - stones[k + 11] / 2,
            )
      }
    return gap
  }
  return { list, rocks }
}
for (const mission of ['forest', 'meadow', 'badlands'])
  test(`${mission}: a suggested landing is clear of trees and rocks`, async (t) => {
    const setup = preset(mission)
    const world = worldFor(setup)
    const { list, rocks } = growth(world)
    const from = await reset(setup)
    const [x0, z0] = from.air.environment.offset_m
    const time = worst()
    const airy = (x, z) => {
      const near = treesNear(list, x, z, 60)
      for (let i = 0; i < near.length; i += 4)
        if (Math.hypot(near[i] - x, near[i + 1] - z) - near[i + 2] < 11.9) return false
      return true
    }
    const bare = (x, z) => rocks(x, z, 1.5) >= 11.9 && rocks(x, z, 0.5) >= 3.9
    const level = (x, z) =>
      [0, 1.5, 4].every((r) =>
        [0, 1, 2, 3].every((q) => {
          const c = contact(world, x + r * Math.cos((q * Math.PI) / 2), z + r * Math.sin((q * Math.PI) / 2))
          return !c.water && !c.obstruction && c.tilt <= 11
        }),
      )
    let [landed, covered, moved] = [0, 0, 0]
    for (let k = 0; k < 10; k++) {
      const [east, south] = [x0 + 260 * k * Math.cos(2.4 * k), z0 + 260 * k * Math.sin(2.4 * k)]
      const at = `${mission} at ${Math.round(east)} ${Math.round(south)}`
      await port.onmessage({ data: { kind: 'trees', world, list: new Float32Array() } })
      const before = (await hover(from, east, south, 60)).haven
      await port.onmessage({ data: { kind: 'trees', world, list } })
      const start = performance.now()
      const ship = await hover(from, east, south, 60)
      time.add(performance.now() - start, at)
      const { last, maneuver } = await suggest(ship)
      if (!last.land || ship.haven.water) continue
      assert.equal(maneuver.enough, true, `${at}: ${maneuver.reason}`)
      landed++
      const [x, , z] = last.p
      if (before && Math.hypot(before.offset_m[0] - x, before.offset_m[1] - z) > 1) moved++
      if (airy(x, z) && bare(x, z)) continue
      // Then there is none in reach, but for spots too small for this grid.
      covered++
      let open = 0
      for (let dx = -400; dx <= 400; dx += 10)
        for (let dz = -400; dz <= 400; dz += 10)
          if (Math.hypot(dx, dz) <= 400) {
            const spot = [east + dx, south + dz]
            // The slowest question comes last.
            if (level(...spot) && airy(...spot) && bare(...spot)) open++
          }
      assert.ok(open <= 2, `${at}: ${open} open places were passed over`)
    }
    t.diagnostic(`${list.length / 4} trees; ${landed} landings, ${moved} moved for trees, ${covered} without a clearing`)
    t.diagnostic(`longest answer in ms: ${time}`)
    assert.ok(landed >= 5, `${landed}`)
  })

test('a new search goes on between the steps of a flight', async (t) => {
  const setup = preset('forest')
  const world = worldFor(setup)
  const plant = (list) => port.onmessage({ data: { kind: 'trees', world, list } })
  const { list } = growth(world)
  const from = await reset(setup)
  const [x0, z0] = from.air.environment.offset_m
  // A place where the ground alone would offer a landing among the trees. It
  // may lie anywhere around the start, because land and woods still change.
  let [x, z, bare, clear] = [x0, z0]
  for (let k = 0; k < 96 && isDeepStrictEqual(bare, clear); k++) {
    const [away, turn] = [200 * (1 + Math.floor(k / 8)), (k % 8) * (Math.PI / 4)]
    x = x0 + away * Math.cos(turn)
    z = z0 + away * Math.sin(turn)
    await plant(list)
    clear = (await hover(from, x, z, 60)).haven
    await plant(new Float32Array())
    bare = (await hover(from, x, z, 60)).haven
  }
  assert.notDeepEqual(bare, clear)
  t.diagnostic(`trees decide at ${Math.round(x - x0)}, ${Math.round(z - z0)} m from the start`)
  await plant(list)
  // The step does not wait for the answer. The old place stands until then.
  const step = async () => (await send({ kind: 'systems' }, 'tick')).tick.haven
  assert.deepEqual(await step(), bare)
  const end = Date.now() + 20_000
  while (!replies.length && Date.now() < end) await new Promise((next) => setTimeout(next, 5))
  assert.deepEqual(replies.splice(0), [{ kind: 'landing' }])
  const found = await step()
  assert.deepEqual(found, clear)
  assert.deepEqual(found, (await hover(from, x, z, 60)).haven)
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
