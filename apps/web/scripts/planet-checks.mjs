// Exercise the production worker's wire format, contact model and instruments together.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { initSync, site_plan, landscape, regional_scan, planet_rows, planet_tile, planet_sky, descent } from '../src/pkg/gravity.js'
import { worldFor, validWorld } from '../src/sandbox/simulation/worlds.ts'
import { decodeSite, obstacleAt, structures } from '../src/sandbox/simulation/sites.ts'
import { coordinateIndex, elevation, soundingAt } from '../src/sandbox/simulation/relief.ts'
import { lowFlight } from '../src/sandbox/simulation/lowFlight.ts'
import { unpack } from '../src/sandbox/simulation/survey.ts'
import { RADIUS } from '../src/sandbox/simulation/schema.ts'
import { globe } from '../src/sandbox/simulation/body.ts'
import { spin, scale, add, cross, unit } from '../src/sandbox/simulation/frames.ts'
import { packWaves } from '../src/sandbox/ocean/waves.ts'

initSync({ module: readFileSync(new URL('../src/pkg/gravity_bg.wasm', import.meta.url)) })
const near = (actual, expected, epsilon = 1e-6) =>
  assert.ok(Math.abs(actual - expected) <= epsilon, JSON.stringify({ actual, expected, epsilon }))
const world = (mission) => worldFor({ mission })
const scan = (key, x, z) => unpack(landscape(JSON.stringify(key), x !== undefined, x ?? 0, z ?? 0))
function readAt(world, x, z, alt, vertical = 0, step_s = 0, east = 0, south = 0) {
  const nose = unit([RADIUS, x, -z]),
    position_m = scale(nose, RADIUS + alt)
  const velocity_m_s = add(add(cross([0, 0, spin], position_m), scale(nose, vertical)), [
    0,
    east,
    -south,
  ])
  const state = { position_m, velocity_m_s, time_s: 0, fuel_kg: 1350 }
  return JSON.parse(
    descent(JSON.stringify({ world, state, dry_kg: 8900, shield_kg: 0, throttle: 0, nose, step_s })),
  )
}
test('the page and the engine have the same globe', () => {
  const source = readFileSync(new URL('../../../crates/environment/src/planet/globe.rs', import.meta.url), 'utf8')
  const read = (name) => Number(source.match(new RegExp(`${name}: f64 = (?:std::f64::consts::TAU / )?([\\d_.]+);`))[1].replaceAll('_', ''))
  assert.equal(globe.radius_m, read('RADIUS_M'))
  assert.equal(globe.mu, read('GRAVITY_M_S2') * globe.radius_m ** 2)
  assert.equal(globe.spin_rad_s, (2 * Math.PI) / read('SPIN_RAD_S'))
  const season = readFileSync(new URL('../../../crates/environment/src/planet/season.rs', import.meta.url), 'utf8')
  assert.equal(globe.tilt_deg, Number(season.match(/tilt_deg: ([\d.]+),/)[1]))
  assert.equal(globe.year_s, read('YEAR_S'))
  const earth = season.slice(season.indexOf('EARTH: Self'))
  for (const name of ['eccentricity', 'near_phase']) assert.equal(globe[name], Number(earth.match(new RegExp(`${name}: ([\\d.]+),`))[1]))
})
test('maps of the whole planet and of its surroundings fit into memory', () => {
  // A coast, whose wide map once filled the memory.
  const key = JSON.stringify({ theme: 'meadow', seed: 2026, port: false, place: [7776000, 138207300], globe: true })
  const { memory } = initSync({ module: readFileSync(new URL('../src/pkg/gravity_bg.wasm', import.meta.url)) })
  regional_scan(key)
  assert.equal(planet_rows(key, 128, 0, 64).length, 12 * 128 * 64)
  for (const level of [0, 4, 8]) assert.equal(planet_tile(key, 0, level, 0, 0).length, 12 * 128 * 128)
  assert.equal(planet_sky(key, 128, 0, 64, 0).length, 4 * 128 * 64)
  assert.ok(memory.buffer.byteLength < 700e6, `${memory.buffer.byteLength >> 20} MB`)
})
test('the terrain grid and its finer windows agree with physical contact across a recenter', () => {
  const key = world('alpine'),
    base = scan(key)
  assert.equal(base.east.length, 353)
  assert.equal(base.east[176], 0)
  near(base.south[352], 20544)
  assert.ok(Number.isNaN(coordinateIndex(base.east, 20545)))
  near(coordinateIndex(base.east, 20544), 352)
  for (let i = 0; i < base.biomes.length; i += 8 * 157) {
    const weights = base.biomes.subarray(i, i + 8)
    assert.ok(weights.every((v) => v >= 0 && v <= 1))
    near(
      weights.reduce((a, b) => a + b),
      1,
    )
  }
  const a = scan(key, -1800, 160),
    b = scan(key, -1796, 164)
  assert.equal(a.east.length, 257)
  for (const [x, z] of [
    [-1798.71, 161.51],
    [-1798.53, 161.92],
    [-1800, 160],
    [-1801.2, 158.96],
  ]) {
    const h = readAt(key, x, z, 4800).ground_m
    near(elevation(a, x, z), h, 0.0005)
    near(elevation(b, x, z), h, 0.0005)
    near(soundingAt({ base, detail: a }, x, z), h, 0.0005)
  }
  assert.ok(Number.isNaN(soundingAt({ base }, 1e6, 0)))
  const coarse = elevation(base, 20, -80)
  near(soundingAt({ base, detail: b }, 20, -80), coarse)
})

test('a sea-only flight, a moving swell and a marsh chart use the same wave phases', () => {
  for (const mission of ['marsh', 'ocean']) {
    const key = world(mission),
      sea = scan(key)
    assert.equal(sea.waves.length, 16)
    const x = mission === 'marsh' ? 916 : 0,
      z = mission === 'marsh' ? 1477 : 0
    const height = (time, offset) =>
      sea.sea + packWaves(new Array(64), { time, offset, waves: sea.waves })
    const at = readAt(key, x, z, 4500, 0, 0.75)
    const { water, offset_m, wave_speed_m_s } = at.environment
    if (mission === 'ocean') {
      assert.equal(sea.east.length, 0)
      assert.ok(water)
      near(soundingAt({ base: sea, sea: sea.sea }, 0, 0), sea.sea)
      assert.throws(() => scan(key, 0, 0))
    }
    const waterline = height(0.75, offset_m)
    if (mission === 'marsh') {
      const bed = elevation(scan(key, ...offset_m), ...offset_m)
      assert.equal(water, waterline > bed)
      near(at.ground_m, Math.max(waterline, bed), 0.0005)
    }
    if (water) {
      near(at.ground_m, waterline)
      near(wave_speed_m_s, (height(0.7501, offset_m) - height(0.7499, offset_m)) / 0.0002)
    }
  }
  const key = world('ocean'),
    h = readAt(key, 0, 0, 100).ground_m
  const gentle = readAt(key, 0, 0, h + 0.08, -1.5, 1)
  assert.ok(gentle.landed && gentle.environment.water && !gentle.crashed)
  const fast = readAt(key, 0, 0, h + 0.2, -16, 1)
  assert.ok(fast.crashed && !fast.landed && fast.environment.water)
  assert.ok(fast.state.time_s > 0 && fast.state.time_s < 0.1)
})

test('the designated pad accepts a soft approach while roofs and steep walls stop the craft', () => {
  const key = world('spaceport')
  const pad = readAt(key, 0, 0, 180.1, -1, 0.5)
  assert.ok(pad.on_pad && pad.landed && !pad.environment.obstruction)
  near(pad.ground_m, 180, 0.0005)
  const roof = readAt(key, -181, 0, 223.1, -1, 0.5)
  assert.ok(roof.crashed && !roof.on_pad && roof.environment.obstruction)
  near(roof.ground_m, 223)
  const wall = readAt(key, -130, 0, 197, 0, 0.25, -25)
  assert.ok(wall.crashed && wall.environment.obstruction)
  near(wall.environment.offset_m[0], -133.5, 0.001)
  assert.ok(Math.hypot(...wall.state.position_m) - RADIUS < 200)
  const saved = JSON.parse(
    descent(
      JSON.stringify({
        world: key,
        state: wall.state,
        thermal: wall.thermal,
        nose: [1, 0, 0],
        step_s: 0,
        dry_kg: 8900,
        shield_kg: 0,
        throttle: 0,
      }),
    ),
  )
  assert.ok(saved.crashed && saved.environment.obstruction)
  assert.deepEqual(saved.state, wall.state)
})
test('sensor footprint keeps the nadir in view at any pitch and leads a horizontal pass', () => {
  const ship = [280, 490, 240]
  const points = (arr) => arr.map((p) => ({ p }))
  const descent = lowFlight(ship, 400, [0, -25, 0], points([ship, [280, 400, 240]]))
  assert.deepEqual(descent.center, [280, 400, 240])
  assert.equal(descent.cruise, 0)
  const cruise = lowFlight(ship, 400, [85, 0, 0], points([ship, [730, 490, 240]]))
  assert.ok(cruise.elevation < descent.elevation)
  assert.ok(cruise.center[0] > 280 && cruise.center[0] < 280 + cruise.span)
  assert.equal(cruise.cruise, 1)
  for (const h of [0, 3000, 4500, 6500]) {
    const fixed = lowFlight([0, h, 0], 0, [0, 0, 0], [])
    assert.ok(fixed.span >= 62 && Number.isFinite(fixed.elevation))
    if (h === 0 || h >= 6400) assert.equal(fixed.strength, h === 0 ? 1 : 0)
    else assert.ok(fixed.strength > 0 && fixed.strength < 1)
  }
})
test('a planet reproduces from its seed and bad survey payloads fail before upload', () => {
  const a = { mission: 'dune', seed: 0 },
    b = { ...a, seed: 0xffffffff }
  assert.ok(validWorld(a) && validWorld(b))
  for (const seed of [-1, 1.2, 2 ** 32, NaN]) assert.ok(!validWorld({ ...a, seed }))
  assert.equal(world('station'), undefined)
  const raster = (setup) => planet_rows(JSON.stringify(worldFor(setup)), 64, 0, 32)
  const first = raster(a)
  assert.equal(first.length, 64 * 32 * 12)
  assert.notDeepEqual(first, raster(b))
  assert.deepEqual(first, raster(a))
  const input = JSON.stringify(world('ocean'))
  const data = landscape(input, false, 0, 0)
  assert.throws(() => planet_rows(input, 48, 0, 99))
  assert.throws(() => planet_tile(input, 6, 0, 0, 0))
  assert.throws(() => landscape(input, false, NaN, 0))
  assert.throws(() => unpack(data.subarray(1)))
  assert.throws(() => unpack(data.subarray(0, data.length - 1)))
  data[0] = 0
  assert.throws(() => unpack(data))
})

test('a sweep catches corners and sub-cell ridge grazes between clear endpoints', () => {
  const key = world('spaceport')
  for (const dt of [0.05, 0.025]) {
    const hit = readAt(key, -132.45, 53.85, 197, 0, dt, -50, 50)
    assert.ok(hit.crashed && hit.environment.obstruction)
    near(hit.state.time_s, 0.021038879, 1e-6)
    near(hit.ground_m, 223)
  }
  // Small sideways change moves the entire path clear of the corner.
  const clear = readAt(key, -132.45, 54.1, 197, 0, 0.05, -50, 50)
  assert.ok(!clear.crashed && !clear.environment.obstruction)
  // Ridges of the finest grain, found on the ground itself. A level step of
  // 0.24 m starts and ends above it and meets the ridge between.
  const bare = world('badlands')
  const ground = (x, z) => readAt(bare, x, z, 5000).ground_m
  const span = 0.24,
    speed = 9,
    whole = span / speed
  let ridges = 0
  for (let n = 0; n < 6000 && ridges < 4; n++) {
    const x = 80 + ((n * 37) % 480) * 0.25,
      z = -300 - ((n * 91) % 800) * 0.25
    const turn = n * 2.399963,
      c = Math.cos(turn),
      s = Math.sin(turn)
    const from = [x - (c * span) / 2, z - (s * span) / 2]
    const low = ground(...from),
      high = ground(x + (c * span) / 2, z + (s * span) / 2)
    const over = ground(x, z) - (low + high) / 2
    if (over < 0.02) continue
    const gap = 0.4 * over
    const climb = (high - low) / whole + 0.5 * 9.8 * whole
    const fly = (dt) => readAt(bare, ...from, low + gap, climb, dt, c * speed, s * speed)
    // Other ground may stand in the way before the ridge.
    const early = fly(whole * 0.2)
    if (early.crashed || early.landed) continue
    ridges++
    const hits = [fly(whole), fly(0.05)]
    for (const hit of hits) {
      assert.ok(hit.crashed || hit.landed)
      assert.ok(hit.state.time_s > whole * 0.2 && hit.state.time_s < whole)
      near(hit.state.time_s, hits[0].state.time_s, 2e-6)
      // It stops on the ground, not above or inside it.
      near(Math.hypot(...hit.state.position_m) - RADIUS, hit.ground_m, 0.001)
    }
  }
  assert.equal(ridges, 4)
})

test('distinct aprons and seeded districts agree with the flight and map surveys', () => {
  const ids = new Set()
  // Two ports have a sunken dock, this deep below the apron.
  for (const [name, depth] of [
    ['snowport', 136],
    ['dustport', 118],
    ['spaceport', 0],
  ]) {
    const key = world(name),
      raw = site_plan(JSON.stringify(key))
    const site = decodeSite(raw)
    ids.add(JSON.stringify(site.central))
    assert.equal(raw, site_plan(JSON.stringify(key)))
    const grid = scan(key)
    // Everything stands on the level apron, except the walls and the four
    // projectors of the sunken dock. Their feet reach down to its floor.
    // Its landing pad follows the main pad in the site plan.
    const [dockX, dockZ] = site.pads[1]
    const floor = site.base - depth
    if (depth) near(elevation(grid, dockX, dockZ), floor, 0.001)
    let footings = 0
    for (const [x, z, w, d, h] of site.central) {
      const corners = [-w, w].flatMap((dx) => [-d, d].map((dz) => [x + dx, z + dz]))
      const level = (at) => Math.abs(at - site.base) <= 0.001
      // The coarse survey misses the edge of the dock by up to a cell. Read the
      // ground itself wherever the survey isn't level.
      if (corners.every((at) => level(elevation(grid, ...at)))) continue
      const heights = corners.map((at) => elevation(scan(key, ...at), ...at))
      if (heights.every(level)) continue
      footings++
      assert.ok(Math.abs(x - dockX) < 850 && Math.abs(z - dockZ) < 950 && h > 0, name + ' ' + [x, z, w, d])
      for (const v of heights) assert.ok(v >= floor - 0.001 && v <= site.base + 0.001, name + ' ' + v)
    }
    assert.ok(depth ? footings > 0 && footings <= 8 : footings === 0, name + ' ' + footings)
    assert.ok(site.districts.length >= 32 && site.districts.length <= 64)
    assert.equal(obstacleAt(site, 0, 0), -Infinity)
    const touchdown = readAt(key, 0, 0, 180.12, -1, 0.45)
    assert.ok(touchdown.landed && touchdown.on_pad && !touchdown.crashed)
    const towers = [...structures(site)]
    assert.ok(towers.length > 320)
    for (const [k, d] of site.districts.entries()) {
      assert.ok(Math.abs(d.x) - d.halfX > 300)
      assert.ok(d.blocks.length > 0)
      // The map draws the level that the ground really has. A fine window is
      // slow, so only some districts get one.
      const [u, v] = d.blocks[0]
      if (k % 10 === 0) near(elevation(scan(key, u, v), u, v), d.base - 3, 0.001)
      for (const [x, z, hx, hz, h] of d.blocks) {
        assert.ok(Math.abs(x - d.x) + hx <= d.halfX && Math.abs(z - d.z) + hz <= d.halfZ && h > 1)
        near(soundingAt({ base: grid, site, port: true }, x, z), d.base - 3, 0.001)
      }
    }
    for (let k = 0; k < towers.length; k += 13) {
      const [x, z] = towers[k].block
      const hit = readAt(key, x, z, 4900)
      assert.equal(hit.environment.obstruction, true)
      near(hit.ground_m, obstacleAt(site, x, z), 0.0001)
    }
    const other = decodeSite(site_plan(JSON.stringify({ ...key, seed: 385726 })))
    assert.deepEqual(site.central, other.central)
    assert.notDeepEqual(site.districts, other.districts)
  }
  assert.equal(ids.size, 3)
  assert.deepEqual(decodeSite(site_plan(JSON.stringify(world('meadow')))).districts, [])
  assert.throws(() => decodeSite('{"version":-1}'))
})
