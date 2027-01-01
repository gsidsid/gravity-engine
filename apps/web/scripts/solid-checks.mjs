// Ships that fly into the rocks and trees of the sandbox. Run under Node 24
// after building the same WASM package as the sandbox.
import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { contact, older, state, upright, worst } from './landing.mjs'
import { spread } from '../src/sandbox/genesis/natives.ts'
import { add, body, cross, dot, mag, scale, spin, surfaceVelocity, unit, zero } from '../src/sandbox/simulation/frames.ts'
import { inertia } from '../src/sandbox/simulation/airframe.ts'
import { RADIUS, preset, saveFrame, validSave } from '../src/sandbox/simulation/schema.ts'
import { stemsOf } from '../src/sandbox/simulation/solid.ts'
import { directionOn, felledOn, sameChart, vectorOn } from '../src/sandbox/simulation/stations.ts'
import { treesOf } from '../src/sandbox/simulation/trees.ts'
import { worldFor } from '../src/sandbox/simulation/worlds.ts'
import { ground_stones, solid_rocks } from '../src/pkg/gravity.js'
import { row, unpackRubble } from '../src/sandbox/land/rubble.ts'

const replies = []
const old = globalThis.self
const port = (globalThis.self = { postMessage: (reply) => replies.push(structuredClone(reply)) })
after(() => (globalThis.self = old))
await import('../src/sandbox/simulation/flight.worker.ts')
async function send(data) {
  await port.onmessage({ data: structuredClone(data) })
  const reply = replies.findLast((r) => r.kind !== 'landing')
  replies.length = 0
  assert.equal(reply.kind, 'tick', reply.message)
  return reply.tick
}
const setup = preset('forest')
const world = worldFor(setup)
const key = JSON.stringify(world)
const start = await send({ kind: 'reset', setup })
const [x0, z0] = start.air.environment.offset_m
/** A ship at rest in the air over a place, or on its way with some speed. */
async function put(east, south, height, sink = 0, [vx, vz] = [0, 0]) {
  const save = saveFrame(start)
  const craft = { ...state(east, south, height, -sink, world.place), fuel_kg: save.craft.fuel_kg }
  const { velocity_m_s: v } = craft
  // A restored flight keeps its height over the ground that its save shows.
  const air = { ...save.air, ground_m: contact(world, east, south).height }
  craft.velocity_m_s = add(v, vectorOn(world.place, [vx, 0, vz]))
  return send({ kind: 'restore', save: { ...save, craft, air, pose: upright(east, south, height, world.place) } })
}
const step = (dt = 1 / 60) => send({ kind: 'pilot', dt, axes: zero, assist: false, throttle: 0, samples: false })
/** Of the way, the height and the tumbling, for each kilogram. */
const energy = (t) =>
  0.5 * mag(surfaceVelocity(t.craft.state)) ** 2 + 9.8 * t.craft.altitude_m + 0.5 * inertia(1) * mag(t.pose.omega_rad_s) ** 2
const damage = (t) => Math.max(...(t.hardware.parts ?? [{ damage: 0 }]).map((p) => p.damage))

/** A place without rocks where no ground stands in the way of a ship that comes
 * from the west 11 m up. The land may change, so it is looked for. */
async function clearing(key, x, z, height) {
  for (let k = 0; k < 2500; k++) {
    const at = [x + 48 * (k % 50), z + 48 * Math.floor(k / 50)]
    if (solid_rocks(key, at[0] - 40, at[1] - 24, 48).length) continue
    const ground = await height(...at)
    let rise = 0
    for (const east of [-24, -16, -8, 8]) rise = Math.max(rise, (await height(at[0] + east, at[1])) - ground)
    if (rise < 3) return at
  }
  assert.fail('no open place without rocks')
}

test('contact knows the rocks that are drawn', () => {
  let count = 0
  // Spread up to 600 m around the start, until there are enough of them.
  for (let n = 0; n < 600 && count < 12; n++) {
    const [away, turn] = [3 * Math.sqrt(n), 2.4 * n]
    const [a, b] = [Math.floor(x0 / 8 + away * Math.cos(turn)), Math.floor(z0 / 8 + away * Math.sin(turn))]
    const tile = unpackRubble(ground_stones(key, 0, a, b))
    const near = solid_rocks(key, 8 * a, 8 * b, 8)
    for (let k = 0; k < tile.stones.length; k += row) {
      const wide = tile.stones[k + 11]
      if (wide < 0.51) continue
      const [x, z] = [tile.origin[0] + tile.stones[k], tile.origin[2] + tile.stones[k + 2]]
      const found = [...Array(near.length / 5).keys()].some((n) => Math.hypot(near[5 * n + 2] - x, near[5 * n + 3] - z) < 0.01 && Math.abs(near[5 * n + 4] - wide) < 0.01)
      assert.ok(found, `no rock of ${wide} m at ${x} ${z}`)
      count++
    }
  }
  assert.ok(count >= 12, `only ${count} rocks`)
})

/** Flies on until the ship lies still or is lost. */
async function fall(ship, steps, time) {
  let top = energy(ship),
    hit = 0,
    quickest = 0
  for (let i = 1; i <= steps && !ship.air.landed && !ship.air.crashed && !ship.hardware.failed; i++) {
    const began = performance.now()
    const next = await step()
    if (i > 1) time.add(performance.now() - began, i)
    assert.ok(energy(next) < top + 0.5, `${energy(next)} J/kg after ${top}`)
    top = Math.min(top, energy(next))
    if (damage(next) > damage(ship)) {
      hit ||= i
      quickest = Math.max(quickest, mag(surfaceVelocity(ship.craft.state)))
    }
    ship = next
  }
  return { ship, hit, quickest }
}

test('a falling ship stops on a large rock and gains nothing', async (t) => {
  const rocks = []
  for (let k = 0; k < 1000 && rocks.length < 4; k++) {
    const list = solid_rocks(key, x0 + 90 * (k % 40), z0 + 40 + 90 * Math.floor(k / 40), 90)
    for (let i = 0; i < list.length; i += 5) if (list[i + 4] > 3) rocks.push(list.slice(i, i + 5))
  }
  assert.ok(rocks.length > 3)
  const time = worst()
  for (const [, , x, z, wide] of rocks.slice(0, 4)) {
    const ground = contact(world, x, z).height
    const { ship, hit, quickest } = await fall(await put(x, z, ground + wide + 14, 4), 240, time)
    const up = ship.craft.altitude_m - contact(world, ...ship.air.environment.offset_m).height
    t.diagnostic(`${wide.toFixed(1)} m wide: hit in step ${hit} at ${quickest.toFixed(1)} m/s, damage ${damage(ship).toFixed(2)}, ${up.toFixed(1)} m up`)
    assert.ok(hit, 'the ship passed through the rock')
  }
  t.diagnostic(`longest step: ${time} ms`)
})

test('trunks stop a slow ship, and a fast one breaks them', async (t) => {
  // Two kinds that grow in the forest, as records of the page have them.
  const place = await clearing(key, x0, z0 + 25, (x, z) => contact(world, x, z).height)
  const time = worst()
  for (const [species, height, speed] of [[0, 24, 4], [0, 24, 45], [3, 15, 45]]) {
    const ground = contact(world, ...place).height
    const record = new Float32Array([place[0], ground, place[1], height, 0, 0, 0.37, species])
    const list = treesOf([{ trees: record }], spread)
    const stems = stemsOf(species, record[0], record[2], height, record[6])
    assert.ok(stems.length && stems[0][3] > 0.05)
    await port.onmessage({ data: { kind: 'trees', world, list } })
    // Its middle passes 9 m up, so the hull meets the lower trunk.
    let ship = await put(place[0] - 0.4 * speed - 3, place[1], ground + 11, 0, [speed, 0])
    for (let i = 0; i < 60 && !ship.felled && !ship.hardware.failed && !ship.air.crashed; i++) {
      const began = performance.now()
      const next = await step()
      if (i) time.add(performance.now() - began, i)
      assert.ok(energy(next) < energy(ship) + 0.5)
      ship = next
    }
    const wide = 2 * stems[0][3]
    t.diagnostic(`${wide.toFixed(2)} m trunk at ${speed} m/s: ${ship.felled ? 'broken' : 'stands'}, damage ${damage(ship).toFixed(3)}, ship ${(ship.air.environment.offset_m[0] - place[0]).toFixed(1)} m past`)
    assert.equal(!!ship.felled, speed > 10)
    if (ship.felled) {
      const [f] = ship.felled
      assert.deepEqual(f.at, [record[0], record[2]])
      assert.ok(f.way[0] > 0.8, `${f.way}`)
      assert.ok(validSave(saveFrame(ship)))
      // A broken tree is not in the way of the next flight past it.
      const felled = ship.felled.map((f) => ({ ...f, time_s: 0 }))
      const again = await send({ kind: 'restore', save: { ...saveFrame(await put(place[0] - 6, place[1], ground + 11, 0, [speed, 0])), felled } })
      assert.deepEqual(again.felled, felled)
      const later = await step()
      assert.deepEqual(later.felled, felled)
    }
  }
  t.diagnostic(`longest step: ${time} ms`)
})

test('trunks are as solid far away, and a broken one goes along to the next chart', async () => {
  const place = [47_970_000, 120_015_000]
  const setup = { ...older('forest'), place }
  const world = worldFor(setup)
  const start = await send({ kind: 'reset', setup })
  /** A ship over a place of this chart, on its way east. */
  async function fly(east, south, ground, over, speed, felled) {
    const save = saveFrame(start)
    const position_m = scale(directionOn(place, east, south), RADIUS + ground + over)
    const velocity_m_s = add(cross([0, 0, spin], position_m), vectorOn(place, [speed, 0, 0]))
    const craft = { ...save.craft, time_s: 0, position_m, velocity_m_s }
    const air = { ...save.air, ground_m: ground }
    // Use the same upright hull as the near test, expressed in this
    // chart. The equatorial pose would be 110 degrees off vertical.
    const pose = upright(east, south, ground + over, place)
    const at_zero = { station: { ...save.station, time_s: 0 }, pose }
    return send({ kind: 'restore', save: { ...save, craft, air, ...at_zero, ...(felled ? { felled } : {}) } })
  }
  const groundAt = async (east, south) => (await fly(east, south, 0, 6000, 0)).air.ground_m
  const at = await clearing(JSON.stringify(world), -700, 325, groundAt)
  const ground = await groundAt(...at)
  const record = new Float32Array([at[0], ground, at[1], 24, 0, 0, 0.37, 0])
  await port.onmessage({ data: { kind: 'trees', world, list: treesOf([{ trees: record }], spread) } })
  let ship = await fly(at[0] - 21, at[1], ground, 11, 45)
  assert.ok(dot(unit(ship.craft.state.position_m), body(ship.pose).nose) > 0.99999)
  for (let i = 0; i < 60 && !ship.felled; i++) {
    const next = await step()
    assert.ok(energy(next) < energy(ship) + 0.5)
    ship = next
  }
  assert.deepEqual(ship.felled?.[0].at, at)
  assert.ok(ship.felled[0].way[0] > 0.8, `${ship.felled[0].way}`)
  const felled = [{ ...ship.felled[0], time_s: 0 }]
  const next = await fly(8300, 0, await groundAt(8300, 0), 900, 45, felled)
  const moved = next.setup.place && !sameChart(next.setup.place, place) ? next : await step()
  assert.ok(!sameChart(moved.setup.place, place))
  assert.deepEqual(moved.felled, felledOn(place, moved.setup.place, felled))
})
