// Node 24 with the same release WASM as the web build. Exercise the actual
// worker queue, physics, landing search, actuators and checkpoint reader.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { after, test } from 'node:test'
import { initSync } from '../src/pkg/gravity.js'
import { engines } from '../src/sandbox/avionics/vehicle.ts'
import { apronDatum, selectedStand } from '../src/sandbox/berths/operations.ts'
import { globe } from '../src/sandbox/simulation/body.ts'
import { add, body, dot, mag, scale, surfaceVelocity } from '../src/sandbox/simulation/frames.ts'
import { launchParameters } from '../src/sandbox/simulation/launch.ts'
import { packageKey } from '../src/sandbox/simulation/roadPlan.ts'
import { canDepart, dryOf, preset, saveFrame, validSave } from '../src/sandbox/simulation/schema.ts'
import { offsetOn, seatOf } from '../src/sandbox/simulation/stations.ts'
import { approachFor, worldFor } from '../src/sandbox/simulation/worlds.ts'

initSync({ module: readFileSync(new URL('../src/pkg/gravity_bg.wasm', import.meta.url)) })
const previous = globalThis.self
const replies = []
const worker = globalThis.self = { postMessage(reply) {
  if (reply.kind !== 'landing') replies.push(structuredClone(reply))
} }
// A missing port package must use the real procedural survey, and the flight
// must not re-request it for every 20 ms integration piece approaching air.
const downloads = [], originalFetch = globalThis.fetch
const city = { url: 'city', digest: '-' }, roads = { url: 'roads', digest: '-', city }
const plans = { [packageKey(worldFor(preset('dustport')))]: roads }
const hook = registerHooks({
  load(url, context, next) {
    if (url.endsWith('/simulation/releasePlans.ts'))
      return { shortCircuit: true, format: 'module', source: 'export default ' + JSON.stringify(plans) }
    return next(url, context)
  },
})
globalThis.fetch = async url => {
  downloads.push(url)
  return new Response(null, { status: 404 })
}
after(() => {
  globalThis.fetch = originalFetch
  if (previous === undefined) delete globalThis.self
  else globalThis.self = previous
})
await import('../src/sandbox/simulation/flight.worker.ts')
hook.deregister()

async function request(data, expected = 'tick') {
  await worker.onmessage({ data: structuredClone(data) })
  assert.equal(replies.length, 1)
  const reply = replies.pop()
  assert.equal(reply.kind, expected, reply.message)
  if (expected !== 'tick') return reply
  const t = reply.tick
  assert.equal(t.craft.state.time_s, t.station.state.time_s)
  assert.ok(validSave(saveFrame(t)))
  if (t.setup.start === 'orbit' && !t.air) {
    assert.equal(reply.roads, undefined)
    for (const k of ['ground', 'skin', 'haven']) assert.equal(t[k], undefined)
  }
  return t
}
const setup = (mission, start, height, more) => ({
  ...preset(mission), vehicle: 'kestrel', start, height, shield: start === 'orbit' ? 500 : 0, ...more,
})
const reset = setup => request({ kind: 'reset', setup })
const restore = t => request({ kind: 'restore', save: saveFrame(t) })
const fly = (dt, vertical = 0) => request({ kind: 'pilot', dt, instruments: { vertical },
  axes: [0, 0, 0], throttle: 0, assist: true, samples: false })
const near = (value, target, error = 1e-6) =>
  assert.ok(Math.abs(value - target) < error, value + ' should be within ' + error + ' of ' + target)

test('a globe orbit is circular in the inertial frame at the chosen meridian, including a pole and a city', async () => {
  for (const initial of [
    setup('dustport', 'orbit', 125000, { stand: 'U1' }),
    setup('ice', 'orbit', 500000, { place: [90000000, -78000000] }),
    setup('meadow', 'orbit', 238000, { place: [0, 0] }),
  ]) {
    const t = await reset(initial)
    const { up, east } = seatOf(initial.place)
    const r = globe.radius_m + initial.height
    const v = Math.sqrt(globe.mu / r)
    const s = t.craft.state
    near(dot(up, s.position_m), r)
    near(dot(up, s.velocity_m_s), 0)
    near(dot(east, s.velocity_m_s), v)
    near(dot(body(t.pose).nose, east), 1)
    assert.equal(t.systems.active, false)
    assert.equal(t.systems.gear, 0)
    assert.equal(t.air, undefined)
    assert.deepEqual((await restore(t)).craft.state, s)
    const coast = await fly(110)
    for (const f of [t.craft, coast.craft]) {
      for (const key of ['altitude_m', 'periapsis_m', 'apoapsis_m']) near(f[key], initial.height)
      near(f.speed_m_s, v)
      assert.equal(f.state.fuel_kg, initial.fuel)
    }
    assert.equal(coast.air, undefined)
    assert.equal(coast.craft.state.time_s, 110)
  }
  assert.deepEqual(downloads, [])
})

test('an orbit checkpoint descending through the air boundary acquires real flight sensors', async () => {
  const t = await reset(setup('badlands', 'orbit', 170000))
  const save = saveFrame(t)
  const { up, east } = seatOf(save.place)
  save.craft.position_m = scale(up, globe.radius_m + 120002)
  save.craft.velocity_m_s = add(scale(up, -10), scale(east, 225))
  assert.equal((await request({ kind: 'restore', save })).air, undefined)
  const entry = await fly(.5)
  assert.ok(entry.craft.altitude_m < 120000 && entry.air.environment)
  assert.ok(entry.air.ground_m > 0 && entry.air.vertical_m_s < 0)
  near(entry.air.thermal.coating_kg, 500)
  assert.equal(entry.air.state.time_s, entry.craft.state.time_s)
})

test('air height is above local terrain or waves, ground speed is zero, heading affects attitude only', async () => {
  const storm = launchParameters('?flight=ocean', 'kestrel').setup
  for (const initial of [storm, setup('forest', 'air', 10), setup('ice', 'air', 20000, { heading: 180 })]) {
    const t = await reset(initial)
    near(t.craft.altitude_m - t.air.ground_m, initial.height)
    near(mag(surfaceVelocity(t.craft.state)), 0)
    assert.equal(t.air.landed || t.air.crashed || t.air.failed, false)
    assert.equal(t.systems.active, true)
    assert.equal(t.systems.gear, Number(initial.height <= 250))
    const { north, east, up } = seatOf(initial.place)
    const { nose, roof } = body(t.pose)
    const bearing = initial === storm ? 278 : initial.heading ?? 90
    near(dot(nose, north), Math.cos(bearing * Math.PI / 180))
    near(dot(nose, east), Math.sin(bearing * Math.PI / 180))
    near(dot(roof, up), 1)
    if (initial === storm) {
      assert.deepEqual(initial.place, [-800000, 1880000])
      assert.equal(initial.height, 133)
      assert.equal(t.air.environment.water, true)
    }
    const resumed = await restore(t)
    assert.deepEqual(resumed.pose, t.pose)
    assert.equal(resumed.setup.heading, initial.heading)
    const hover = await fly(1)
    near(hover.craft.altitude_m, t.craft.altitude_m, .05)
    assert.ok(hover.actuators.ventral > 0 && hover.craft.state.fuel_kg < initial.fuel)
  }
})

function parked(t) {
  assert.ok(canDepart(t))
  assert.ok(t.air.landed && !t.air.failed && !t.air.crashed && !t.craft.impact)
  assert.ok(!t.air.environment.water && !t.air.environment.obstruction)
  assert.equal(t.systems.gear, 1)
  assert.equal(t.air.ventral_n, 0)
  near(t.craft.altitude_m, t.air.ground_m + t.air.support_m)
}
async function lift(t) {
  parked(t)
  const u = await request({ kind: 'depart' })
  const dt = u.craft.state.time_s - t.craft.state.time_s
  assert.ok(dt > 0 && dt < 1)
  assert.ok(!u.air.landed && !u.air.crashed && u.air.vertical_m_s > 0 && !canDepart(u))
  const motor = engines(t.setup)
  near(u.air.ventral_n, u.actuators.ventral * motor.liftN)
  const spent = t.craft.state.fuel_kg - u.craft.state.fuel_kg
  assert.ok(spent > 0 && spent <= dt * motor.liftN / motor.liftExhaust)
  const rise = u.craft.altitude_m - t.craft.altitude_m
  assert.ok(rise > 0 && rise < .5 * dt * dt * motor.liftN / dryOf(t.setup))
  assert.equal(u.systems.gear, 1)
  assert.equal(u.actuators.main, 0)
  assert.equal(u.systems.switches.rcs, t.systems.switches.rcs)
  assert.equal(u.systems.switches.lights, t.systems.switches.lights)
  await request({ kind: 'depart' }, 'error')
  assert.deepEqual((await fly(0)).craft.state, u.craft.state)
  return u
}

test('low air starts check the actual hull against trunks before a renderer packet arrives', async () => {
  for (const [mission, height] of [['marsh', 15], ['alpine', 20]]) {
    const t = await reset(setup(mission, 'air', height))
    near(t.craft.altitude_m - t.air.ground_m, height)
    const blocked = await request({ kind: 'reset', setup: setup(mission, 'air', 12) }, 'error')
    assert.match(blocked.message, /tree/)
    assert.deepEqual((await request({ kind: 'systems' })).craft.state, t.craft.state)
  }
  // A wide overhanging crown is not itself a trunk collision.
  const initial = setup('forest', 'air', 10)
  await worker.onmessage({ data: { kind: 'trees', world: worldFor(initial),
    list: Float32Array.of(35, 0, 35, 250, 63, 18, .5) } })
  const t = await reset(initial)
  near(t.craft.altitude_m - t.air.ground_m, 10)
  near(mag(surfaceVelocity(t.craft.state)), 0)
})

test('a rocky site is parked on real nearby level ground and can depart again after touchdown', async () => {
  const t = await reset(setup('alpine', 'landed', 0, { heading: 33 }))
  parked(t)
  const offset = Math.hypot(...offsetOn(t.setup.place, t.craft.state))
  assert.ok(offset > 0 && offset <= 400)
  assert.ok(t.air.tilt_deg <= 11)
  near(mag(surfaceVelocity(t.craft.state)), 0)
  assert.deepEqual((await fly(1, 1)).craft.state, t.craft.state)
  await lift(await restore(t))
  await fly(1)
  const touchdown = await fly(4, -1)
  assert.ok(touchdown.air.vertical_m_s < 0)
  const settings = { ...touchdown.systems.switches, rcs: false, lights: false }
  const isolated = await request({ kind: 'systems', settings })
  const restored = await restore(isolated)
  assert.equal(restored.systems.switches.rcs, false)
  assert.ok(restored.pose.rcs_kg > 0)
  const rise = await lift(restored)
  assert.equal(rise.pose.rcs_kg, touchdown.pose.rcs_kg)
  assert.equal(mag(rise.pose.jets), 0)
  assert.equal(mag(rise.actuators.trim), 0)
  // Same-frame switch and takeoff with a pending observation in the worker.
  await restore(touchdown)
  const combined = await request({ kind: 'depart', settings })
  assert.deepEqual(combined.craft.state, rise.craft.state)
  assert.deepEqual(combined.pose, rise.pose)
  assert.deepEqual(combined.systems, rise.systems)
})

test('the landing search avoids a known crown, and an exhausted launch stays parked', async () => {
  const initial = setup('meadow', 'landed', 0, { fuel: 1 })
  await worker.onmessage({ data: { kind: 'trees', world: worldFor(initial),
    list: Float32Array.of(0, 0, 7, 220, 0, 20, .5) } })
  const t = await reset(initial)
  parked(t)
  assert.ok(Math.hypot(...t.air.environment.offset_m) >= 19)
  await request({ kind: 'depart' }, 'error')
  assert.deepEqual((await fly(0)).craft.state, t.craft.state)
})

test('a cold estuary launch clears the real trunks before the page sends its first tree packet', async () => {
  // Nearest trees to the chart centre from the full 577 x 577 plant survey.
  // Starting at (0, 0) would hit the first trunk on the first lift interval.
  const list = Float32Array.of(
    -.65649724, -9.153922, 4.144927, 163.73615, 63, 16.507076, .48682788,
    -7.9426575, 8.7495575, 3.4514046, 161.11594, 63, 13.74514, .89137316,
    -11.924192, 9.0013075, 1.1247622, 155.19547, 1, 7.756981, .46683323,
  )
  const t = await reset(setup('marsh', 'landed', 0))
  const [x, z] = t.air.environment.offset_m
  for (let i = 0; i < list.length; i += 7)
    assert.ok(Math.hypot(list[i] - x, list[i + 1] - z) >= list[i + 2] + 12)
  await worker.onmessage({ data: { kind: 'trees', world: worldFor(t.setup), list } })
  assert.deepEqual((await request({ kind: 'systems' })).craft.state, t.craft.state)
  const u = await lift(t)
  assert.ok(!u.felled?.length && !u.hardware.parts?.some(p => p.damage > 0))
})

test('open water and invalid starts are rejected, leaving the previous active flight in place', async () => {
  const t = await reset(setup('meadow', 'air', 10, { place: [0, 0] }))
  assert.equal(t.air.environment.water, true)
  const wet = await request({ kind: 'reset', setup: { ...t.setup, start: 'landed', height: 0 } }, 'error')
  assert.match(wet.message, /water/)
  for (const change of [
    { height: 9 }, { height: 20001 }, { heading: 360 }, { heading: NaN }, { start: 'orbit', height: 120000 },
    { start: 'orbit', height: 500001 }, { stand: 'C4' }, { start: 'bogus' }, { mission: 'landing' },
    { vehicle: 'lander' }, { globe: undefined }, { seed: 17 },
  ]) await request({ kind: 'reset', setup: { ...t.setup, ...change } }, 'error')
  assert.deepEqual((await fly(0)).craft.state, t.craft.state)
})

test('a legacy scenario still uses its authored approach and sink rate', async () => {
  const t = await reset({ ...preset('forest'), vehicle: 'kestrel' })
  const old = approachFor('forest')
  const [x, z] = offsetOn(t.setup.place, t.craft.state)
  near(x, old.east)
  near(z, old.south)
  near(mag(surfaceVelocity(t.craft.state)), Math.hypot(...old.velocity))
  near(t.craft.altitude_m - t.air.ground_m, old.height)
})

test('a descent over the launch port requests the city once before entry and reuses it across the boundary', async () => {
  downloads.length = 0
  const t = await reset(setup('dustport', 'orbit', 125000))
  assert.deepEqual(downloads, [], 'a circular orbit does not need the street plan')
  const save = saveFrame(t)
  const { up, east } = seatOf(save.place)
  save.craft.position_m = scale(up, globe.radius_m + 120001.6)
  save.craft.velocity_m_s = add(scale(up, -10), scale(east, 225))
  const descending = await request({ kind: 'restore', save })
  assert.equal(descending.air, undefined)
  assert.deepEqual(downloads.sort(), ['city', 'roads'], 'prepare both packages while still in vacuum')
  const entry = await fly(.2)
  assert.ok(entry.air.environment)
  await fly(.2)
  assert.deepEqual(downloads.sort(), ['city', 'roads'])
})

test('a default pad, a deep capital berth and an upper deck each supply their own real support', async () => {
  for (const stand of [undefined, 'C4', 'U1']) {
    const initial = setup('dustport', 'landed', 0, stand && { stand })
    const t = await reset(initial)
    const pad = selectedStand(t.setup)
    assert.equal(pad.id, stand ?? 'P1')
    assert.ok(t.air.on_pad)
    near(t.air.environment.offset_m[0], pad.x)
    near(t.air.environment.offset_m[1], pad.z)
    near(t.air.ground_m, apronDatum + pad.deck)
    await lift(await restore(t))
    const air = await reset({ ...initial, start: 'air', height: 10 })
    near(air.craft.altitude_m, apronDatum + pad.deck + 10)
    assert.ok(air.air.on_pad && !air.air.landed)
  }
})

test('a typed location on the upper deck sees the same solid chart before and after the first integration step',async()=>{
  const initial=launchParameters('?start=air&at=25.814714,36.35259,100','kestrel').setup
  assert.deepEqual(initial.place,preset('dustport').place)
  assert.deepEqual(initial.startPlace,[25814714,36352590])
  const upper=selectedStand({...initial,stand:'U1'})
  const t=await reset(initial)
  assert.equal(t.setup.stand,undefined)
  near(t.air.ground_m,apronDatum+upper.deck)
  near(t.craft.altitude_m,t.air.ground_m+100)
  near(t.air.environment.offset_m[0],upper.x,.03)
  near(t.air.environment.offset_m[1],upper.z,.03)
  const live=await fly(.02)
  assert.deepEqual(live.setup,t.setup)
  near(live.air.ground_m,t.air.ground_m)
  near(live.craft.altitude_m,t.craft.altitude_m,.01)
  const resumed=await restore(live)
  near(resumed.craft.altitude_m,live.craft.altitude_m)
  assert.deepEqual(resumed.setup.startPlace,initial.startPlace)
})

test('the same globe area reacts to clear and extreme weather in the actual worker, controls and checkpoint',async()=>{
  for(const [at,component] of [['-0.8,1.88,133','rain_mm_h'],['25.8012,36.3046,370','dust_kg_m3'],['-71.1587,-144.3314,370','snow_mm_h']]){
    const flight=weather=>launchParameters('?start=air&at='+at+'&time=00:00&weather='+weather,'kestrel').setup
    const clear=await reset(flight(0))
    const extreme=await reset(flight(100))
    const a=clear.air.environment,b=extreme.air.environment
    assert.deepEqual(worldFor(clear.setup),worldFor(extreme.setup))
    near(clear.air.ground_m,extreme.air.ground_m)
    assert.equal(a[component],0)
    assert(b[component]>0,at+' lacks '+component)
    assert(a.visibility_m>b.visibility_m)
    assert(Math.hypot(...b.wind_m_s)>Math.hypot(...a.wind_m_s))
    const moved=await fly(.12)
    assert(moved.air.environment[component]>0)
    const restored=await restore(moved)
    assert.equal(restored.setup.noon,extreme.setup.noon)
    assert.equal(restored.setup.weather,100)
    assert((await fly(.02)).air.environment[component]>0)
    const clearAgain=await reset(flight(0))
    assert.deepEqual(clearAgain.air,clear.air)
    assert.deepEqual(clearAgain.ground,clear.ground)
  }
})

test('a low Copper gallery start clears the neighbouring ward under the wing without moving the requested location', async () => {
  const initial = launchParameters('?start=air&at=24.89,34.31,11&heading=110&time=09:00&weather=10','kestrel').setup
  const flight = await reset(initial)
  const [east, south] = flight.air.environment.offset_m
  near(east, -31592.12930093124, 1e-5)
  near(south, 15673.288727715257, 1e-5)
  near(flight.air.ground_m, 295)
  // The aft wheel projects onto the adjacent 313 m slab. The centre
  // stays over the lower gallery and the requested heading is unchanged.
  near(flight.craft.altitude_m, 313 + 4.1 + .3)
  near(mag(surfaceVelocity(flight.craft.state)), 0)
  assert.equal(flight.setup.heading, 110)
  assert.equal(flight.setup.height, 11)
  assert.deepEqual((await restore(flight)).craft.state, flight.craft.state)
  const next = await fly(.1)
  assert.ok(!next.air.crashed && !next.air.failed && !next.hardware.failed)
  const high = await reset({ ...initial, height: 100 })
  near(high.craft.altitude_m, 295 + 100)
})
