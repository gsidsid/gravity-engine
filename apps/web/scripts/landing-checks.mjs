// node --test apps/web/scripts/landing-checks.mjs
// Does a ship stand on the ground that is drawn? Every limit below is the worst
// value measured over these worlds and seeds, rounded up a little. Heights are
// in metres. Known faults are marked, see `fault` in landing.mjs.
import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { landscape } from '../src/pkg/gravity.js'
import { refine } from '../src/sandbox/land/detail.ts'
import { initialPose, spin, unit } from '../src/sandbox/simulation/frames.ts'
import { RADIUS, preset, saveFrame, validSave } from '../src/sandbox/simulation/schema.ts'
import { unpack } from '../src/sandbox/simulation/survey.ts'
import { approaches } from '../src/sandbox/simulation/worlds.ts'
import {
  contact,
  facet,
  fault,
  finest,
  lands,
  name,
  older,
  reach,
  solve,
  state,
  stream,
  worst,
} from './landing.mjs'

test('the ground around a landed ship is drawn where it holds the ship', (t) => {
  const under = worst(),
    around = worst()
  for (const world of lands) {
    const random = stream(world.seed + 1),
      key = JSON.stringify(world),
      far = finest(world)
    // Only heights matter here, so the survey behind the colours is one cell.
    const base = { axis: Float64Array.of(-reach, reach), vertices: new Float32Array(16) }
    const zero = new Float32Array(16)
    const [east, south] = [random.range(-4000, 4000), random.range(-4000, 4000)]
    const detail = unpack(landscape(key, true, east, south))
    // The very mesh that the renderer uploads, blended into the tiles.
    const mesh = refine(base, { climate: zero, grass: zero, mineral: zero, earth: zero, state: zero }, detail, far)
    const find = (axis, v) => {
      const i = Math.max(0, axis.findIndex((x) => x > v) - 1)
      return [i, (v - axis[i]) / (axis[i + 1] - axis[i])]
    }
    const drawn = (x, z) => {
      const [i, f] = find(detail.east, x),
        [j, g] = find(detail.south, z),
        n = detail.east.length
      return facet((a, b) => mesh.position[3 * ((j + b) * n + i + a) + 1], f, g)
    }
    const [x0, z0] = [detail.east[128], detail.south[128]]
    for (const [found, half, count] of [
      [under, 11.9, 60],
      [around, 127, 60],
    ])
      for (let k = 0; k < count; k++) {
        const x = x0 + random.range(-half, half),
          z = z0 + random.range(-half, half)
        const hit = contact(world, x, z)
        if (!hit.water) found.add(Math.abs(drawn(x, z) - hit.height), [name(world), x, z])
      }
  }
  t.diagnostic(`within 12 m of the ship: ${under}`)
  t.diagnostic(`to the edge of the contact mesh: ${around}`)
  assert.ok(under.count > 500 && under.value < 0.0005)
  assert.ok(around.value < 1)
})

/** Four feet as far out as the hull is wide. There is no landing gear yet: the
 * flight model rests a ship on the one point under its centre. */
const stance = 6.5
const feet = (world, east, south) =>
  [
    [stance, 0],
    [0, stance],
    [-stance, 0],
    [0, -stance],
  ].map(([x, z]) => contact(world, east + x, south + z).height)
/** Places on dry land whose four feet lean by at most `degrees`. */
function* sites(world, count, degrees) {
  const random = stream(world.seed + 3)
  let [x, z] = [0, 0]
  for (let k = 0; k < 500 && count > 0; k++) {
    // Look around one place for a while. New land costs far more to read.
    if (k % 25 === 0) [x, z] = [0, 0].map(() => random.range(-9000, 9000))
    const east = x + random.range(-120, 120),
      south = z + random.range(-120, 120)
    const here = contact(world, east, south)
    if (here.water) continue
    const [e, s, w, n] = feet(world, east, south)
    if (Math.hypot(e - w, s - n) / (2 * stance) > Math.tan((degrees * Math.PI) / 180)) continue
    count--
    yield { east, south, here, gaps: [e, s, w, n].map((h) => h - here.height) }
  }
}
// Both checks inspect the same deterministic landings. Solve each once
// per world, even when the footprint diagnostic runs on its own.
const samples = new Map()
function touchdowns(world) {
  if (!samples.has(world)) {
    const results = Array.from(sites(world, 14, 7.5), (site) => {
      const start = state(site.east, site.south, site.here.height + 0.5, -1)
      return { site, down: solve(world, start, 5) }
    })
    samples.set(world, results)
  }
  return samples.get(world)
}

test('a ship lands on level ground of every world, stays there and restores to the same bits', (t) => {
  let landings = 0,
    refused = 0,
    wet = 0
  for (const world of lands)
    for (const { site, down } of touchdowns(world)) {
      const at = [name(world), site.east, site.south].join()
      const nose = unit(state(site.east, site.south, 0).position_m)
      assert.equal(down.landed, down.tilt_deg <= 15, at)
      assert.equal(down.crashed, !down.landed, at)
      if (!down.landed) {
        // Only a ridge, a step or a stone under the centre explains this.
        assert.ok(site.here.tilt > 14, at)
        refused++
        continue
      }
      if (down.environment.water) {
        // A wave ran up a beach that was dry when the place was picked.
        assert.ok(down.ground_m - site.here.height < 0.1, at)
        wet++
        continue
      }
      landings++
      const [x, z] = down.environment.offset_m
      const mesh = unpack(landscape(JSON.stringify(world), true, x, z))
      const n = mesh.east.length
      const i = mesh.east.findIndex((v) => v > x) - 1,
        j = mesh.south.findIndex((v) => v > z) - 1
      const drawn = facet(
        (a, b) => mesh.vertices[4 * ((j + b) * n + i + a)],
        (x - mesh.east[i]) / (mesh.east[i + 1] - mesh.east[i]),
        (z - mesh.south[j]) / (mesh.south[j + 1] - mesh.south[j]),
      )
      assert.ok(Math.abs(Math.hypot(...down.state.position_m) - RADIUS - drawn) < 0.0005, at)
      const saved = JSON.parse(JSON.stringify(down.state))
      for (const seconds of [0, 5])
        assert.deepEqual(solve(world, saved, seconds, nose).state, down.state)
    }
  t.diagnostic(`${landings} landings, ${refused} refused, ${wet} on a wave`)
  assert.ok(wet < 0.02 * landings)
  assert.ok(landings > 200 && refused < 0.05 * landings)
})
test(
  'the feet of a landed ship reach the ground',
  fault('a ship rests on one point, so its feet can hang over a ridge or sink into a slope (T192)'),
  (t) => {
    const gap = worst()
    let landings = 0,
      apart = 0
    for (const world of lands)
      for (const { site, down } of touchdowns(world)) {
        if (!down.landed) continue
        const far = Math.max(...site.gaps.map(Math.abs))
        gap.add(far, [name(world), site.east, site.south])
        landings++
        // The four feet may lean by 7.5 degrees, which is 0.86 m each way.
        apart += Number(far > 0.86)
      }
    t.diagnostic(`${apart} of ${landings} landings have a foot more than 0.86 m off, worst ${gap}`)
    assert.equal(apart, 0, `${apart} of ${landings}, worst ${gap}`)
  },
)

/** The worker that flies the ship in the browser. */
async function cockpit() {
  const replies = []
  const old = globalThis.self
  const port = (globalThis.self = { postMessage: (reply) => replies.push(structuredClone(reply)) })
  after(() => (globalThis.self = old))
  await import('../src/sandbox/simulation/flight.worker.ts?' + Math.random())
  return async (data) => {
    await port.onmessage({ data: structuredClone(data) })
    const reply = replies.pop()
    assert.equal(reply.kind, 'tick', reply.message)
    return reply.tick
  }
}
test('every approach saves in flight and on the ground and restores to the same flight', async () => {
  const send = await cockpit()
  const fly = (dt) =>
    send({ kind: 'pilot', dt, axes: [0, 0, 0], assist: true, throttle: 0, samples: false })
  for (const mission of Object.keys(approaches))
    for (const seed of [undefined, 1234]) {
      const setup = preset(mission)
      await send({ kind: 'reset', setup: seed === undefined ? setup : { ...setup, seed } })
      let flown = await fly(1.5)
      for (const until of ['in flight', 'on the ground']) {
        if (until === 'on the ground') {
          // Start again close to the ground, so that the way down is short.
          const [east, south] = flown.air.environment.offset_m
          const { time_s, fuel_kg } = flown.craft.state
          const [turn, up] = [spin * time_s, flown.air.ground_m + 12]
          const low = state(east, south, up, -4, setup.place)
          const [position_m, velocity_m_s] = [low.position_m, low.velocity_m_s].map(([x, y, z]) => [
            Math.cos(turn) * x - Math.sin(turn) * y,
            Math.sin(turn) * x + Math.cos(turn) * y,
            z,
          ])
          const save = { ...saveFrame(flown), craft: { position_m, velocity_m_s, time_s, fuel_kg } }
          flown = await send({ kind: 'restore', save })
          // Some places have a large rock, which breaks the ship above the ground.
          const over = () => flown.air.landed || flown.air.crashed || flown.hardware.failed
          for (let k = 0; k < 40 && !over(); k++) flown = await fly(0.25)
          assert.ok(over(), mission)
        }
        // As a file holds it, which has no negative zero.
        const kept = (tick) => JSON.parse(JSON.stringify(saveFrame(tick)))
        const save = kept(flown)
        assert.ok(validSave(save), mission)
        const next = kept(await fly(0.5))
        const restored = kept(await send({ kind: 'restore', save }))
        assert.deepEqual(restored, save, `${mission} ${until}`)
        assert.deepEqual(kept(await fly(0.5)), next, `${mission} ${until}`)
        flown = await send({ kind: 'restore', save })
      }
    }
})

/** Ships that version 0.1.0 landed: world, place on the chart, height. A save
 * names its world by kind and seed only, so this is all that decides the ground. */
const parked = [
  ['alpine', 7, true, 0, 0, 180],
  ['ice', 50, true, 0, 0, 180],
  ['badlands', 39, true, 0, 0, 180],
  ['alpine', 7, false, -3000, 946, 153.5173980399817],
  ['alpine', 7, false, -1589, -634, 149.06952344153873],
  ['dune', 77, false, -621, 1041, 75.59585448712289],
  ['dune', 77, false, -1396, 891, 80.4322103168125],
  ['ice', 50, false, -866, -2769, 100.00007595120502],
  ['ice', 50, false, 2502, -995, 131.02482096778647],
  ['meadow', 26, false, -2475, -397, 460.666645586432],
  ['meadow', 26, false, 2669, 913, 87.5062349314813],
  ['marsh', 38, false, -241, -1382, 291.20578574439384],
  ['marsh', 38, false, 310, 1866, 187.7570177578],
  ['badlands', 39, false, 1082, 847, 127.71289280416649],
  ['badlands', 39, false, 1433, -788, 335.8309690535887],
]
function moved(ships) {
  return ships.flatMap(([theme, seed, port, east, south, height]) => {
    const world = { theme, seed, port }
    const now = contact(world, east, south).height
    if (Math.abs(now - height) < 0.001) {
      const ship = solve(world, state(east, south, height))
      assert.ok(ship.landed, name(world))
      return []
    }
    return [`${name(world)} at ${east} ${south}: ${height.toFixed(1)} is now ${now.toFixed(1)}`]
  })
}
test('a ship that version 0.1.0 parked on a pad still stands on it', () => {
  assert.deepEqual(moved(parked.filter(([, , port]) => port)), [])
})
/** How high a flight is over the ground below it. */
const clearance = ({ craft, air }) => Math.hypot(...craft.state.position_m) - RADIUS - air.ground_m
test('a flight that version 0.1.0 saved in the open comes back on or above the new ground', async (t) => {
  const send = await cockpit()
  const away = worst()
  for (const [mission, seed, port, east, south, height] of parked) {
    if (port) continue
    const at = `${mission} ${seed} at ${east} ${south}`
    const { air, ...fresh } = saveFrame(
      await send({ kind: 'reset', setup: { ...older(mission), seed } }),
    )
    // The land has moved here, or this test shows nothing.
    assert.ok(Math.abs(contact({ theme: mission, seed, port }, east, south).height - height) > 1, at)
    for (const up of [0, 40]) {
      const { fuel_kg } = fresh.craft
      const craft = { ...state(east, south, height + up), fuel_kg }
      const save = {
        ...fresh,
        craft,
        pose: initialPose(craft, true),
        air: { ...air, state: craft, ground_m: height, landed: !up },
      }
      assert.ok(validSave(save), at)
      const back = await send({ kind: 'restore', save })
      assert.equal(back.air.landed, !up, at)
      assert.equal(back.air.crashed, false, at)
      if (up) assert.ok(clearance(back) > up - 0.01, `${at}: ${clearance(back)}`)
      else {
        assert.ok(Math.abs(clearance(back)) < 0.001, `${at}: ${clearance(back)}`)
        const [x, z] = back.air.environment.offset_m
        away.add(Math.hypot(x - east, z - south), at)
      }
      assert.equal(back.craft.state.fuel_kg, fuel_kg)
      assert.equal(back.craft.state.time_s, craft.time_s)
      // It has a ground of its own from here on.
      const again = saveFrame(back)
      assert.deepEqual(saveFrame(await send({ kind: 'restore', save: again })), again, at)
    }
  }
  t.diagnostic(`a landed ship moves by ${away}`)
  // Out of the marsh is the longest way.
  assert.ok(away.value < 600)
})
