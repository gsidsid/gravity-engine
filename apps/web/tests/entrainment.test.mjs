import test from 'node:test'
import assert from 'node:assert/strict'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { serviceFrame, stands, apronDatum } from '../src/sandbox/berths/operations.ts'
import { yawStart } from '../src/sandbox/simulation/frames.ts'
import { impingement } from '../src/sandbox/optics/impingement.ts'
import { dustField, resolution } from '../src/sandbox/entrainment/field.ts'
import { createDust } from '../src/sandbox/entrainment/index.ts'
import { receiver } from '../src/sandbox/entrainment/ground.ts'

function tick(mission = 'dune', height = 5) {
  const env = { offset_m: [50, -120], wind_m_s: [0, 0, 0], precipitation: 0, temperature_k: 293 }
  return {
    setup: { mission, seed: 19 },
    systems: { switches: { rcs: true } },
    air: { ground_m: 12, support_m: 4.1, environment: env, thrust_n: 0 },
    craft: {
      altitude_m: 12 + height,
      state: { position_m: [6371000, 0, 0], fuel_kg: 1000, time_s: 0 },
    },
    pose: { attitude_xyzw: yawStart, jets: [0, 0, 0], rcs_kg: 50 },
    actuators: { main: 0, ventral: 0.65, trim: [0, 0, 0], vanes: [0, 0] },
  }
}
function site(theme, id) {
  const t = tick(theme === 'ice' ? 'snowport' : theme === 'badlands' ? 'dustport' : 'spaceport')
  const stand = stands(theme).find((b) => b.id === id)
  assert.ok(stand)
  t.air.environment.offset_m = [stand.x, stand.z]
  t.craft.altitude_m = apronDatum + stand.deck + 5
  delete t.air.ground_m
  return { t, stand }
}
function weight(f) {
  let sum = 0,
    x = 0,
    z = 0
  for (let i = 0; i < f.pixels.length; i += 4) {
    const m = f.pixels[i] + f.pixels[i + 1] + f.pixels[i + 2]
    sum += m
    x += m * (((i / 4) % resolution) + 0.5)
    z += m * (Math.floor(i / 4 / resolution) + 0.5)
  }
  return {
    sum,
    x: f.site[0] + x / sum / (resolution * f.site[3]),
    z: f.site[2] + z / sum / (resolution * f.site[3]),
  }
}
function around(f, x, z, r) {
  const d = 1 / (resolution * f.site[3])
  let mass = 0
  for (let j = 0; j < resolution; j++)
    for (let i = 0; i < resolution; i++) {
      const dx = f.site[0] + (i + 0.5) * d - x,
        dz = f.site[2] + (j + 0.5) * d - z
      if (dx * dx + dz * dz < r * r) mass += f.pixels[(j * resolution + i) * 4]
    }
  return mass
}
test('every downward drive, lift motor and attitude valve contributes at its own projected centre', () => {
  for (const kind of ['drive', 'lift', 'jet']) {
    const t = tick('alpine', kind === 'drive' ? 13 : 5)
    if (kind === 'drive') {
      t.pose.attitude_xyzw = [0, 0, 0, 1]
      t.actuators.main = 0.7
    }
    if (kind === 'jet') t.pose.jets = [0.9, 0, -0.91]
    if (kind !== 'lift') t.actuators.ventral = 0
    const hits = impingement(t, t.craft.altitude_m - t.air.ground_m, 0)
    assert.equal(hits.length, kind === 'drive' ? 3 : kind === 'lift' ? 4 : 3)
    const f = dustField('alpine')
    assert.ok(f.update(t, 0, 0))
    for (const hit of hits) {
      assert.equal(hit.kind, kind)
      assert.ok(around(f, 50 + hit.east, -120 + hit.south, 2 * hit.radius + 1) > 0)
    }
  }
})
test('water, heavy rain, absent surveys and inert or distant engines do not entrain dry material', () => {
  for (const invalid of [
    (t) => {
      t.air.environment.water = true
    },
    (t) => {
      t.air.environment.precipitation = 1
    },
    (t) => {
      t.air.environment.obstruction = true
    },
    (t) => {
      delete t.air.ground_m
    },
    (t) => {
      t.air.failed = true
    },
    (t) => {
      t.craft.state.fuel_kg = 0
    },
    (t) => {
      t.craft.altitude_m = 180
    },
  ]) {
    const t = tick()
    invalid(t)
    const f = dustField('dune')
    assert.equal(f.update(t, 0, 0), false)
    assert.equal(f.active, false)
  }
  const rain = tick()
  rain.air.environment.precipitation = 0.24
  const damp = dustField('dune')
  assert.ok(damp.update(rain, 0, 0))
  const dry = dustField('dune')
  dry.update(tick(), 0, 0)
  assert.ok(weight(damp).sum < 0.55 * weight(dry).sum)
})
test('stand elevations follow the survey or actual deck, including the sunken capital bay and raised Range', () => {
  for (const [theme, id] of [
    ['ice', 'F1'],
    ['badlands', 'C4'],
    ['alpine', 'R1'],
  ]) {
    const { t, stand } = site(theme, id)
    const floor = apronDatum + stand.deck
    const f = dustField(theme)
    assert.equal(receiver(t, theme).level, floor)
    assert.ok(f.update(t, 0, 0))
    assert.equal(f.site[1], floor)
    if (id === 'C4') assert.equal(floor, 62)
    t.air.ground_m = floor + 0.3
    assert.equal(receiver(t, theme).level, floor + 0.3)
  }
})
test('a sloping survey tilts the suspended layer except on flat decks and outside chart coverage', () => {
  const axis = Float64Array.from([-5000, -52, 14, 5000])
  const vertices = new Float32Array(4 * axis.length * axis.length)
  for (const [i, x] of axis.entries())
    for (const [j, z] of axis.entries()) vertices[4 * (i + j * axis.length)] = 16 + 0.125 * x - 0.25 * z
  const chart = { east: axis, south: axis, vertices }
  const f = dustField('alpine', chart)
  const t = tick('alpine')
  assert.ok(f.update(t, 0, 0))
  assert.deepEqual(f.slope.slice(0, 2), [50, -120])
  assert.ok(Math.abs(f.slope[2] - 0.125) < 1e-6)
  assert.ok(Math.abs(f.slope[3] + 0.25) < 1e-6)
  // Climbing along a continuous grade is not a jump to another deck.
  t.air.environment.offset_m[0] += 20
  t.air.ground_m += 2.5
  t.craft.altitude_m += 2.5
  t.actuators.ventral = 0
  assert.ok(f.update(t, 0, 0.1))
  assert.ok(weight(f).x < 55)
  t.actuators.ventral = 0.65
  t.air.environment.offset_m[0] = 4999
  assert.ok(f.update(t, 0, 0.15))
  assert.deepEqual(f.slope.slice(2), [0, 0])
  const bay = dustField('ice', chart)
  assert.ok(bay.update(site('ice', 'F1').t, 0, 0))
  assert.deepEqual(bay.slope.slice(2), [0, 0])
})
test('a sheltered room excludes rain, damps wind and bounds even a footprint extending through its wall', () => {
  const { t, stand } = site('ice', 'F1')
  t.air.environment.wind_m_s = [20, 0, 18]
  t.air.environment.rain_mm_h = 7
  t.air.environment.offset_m[0] += 56
  const f = dustField('ice')
  for (let n = 0; n < 40; n++) f.update(t, 0, n * 0.05)
  assert.ok(f.active)
  assert.equal(f.tone[3], 1)
  assert.ok(f.flow[0] < 3)
  assert.ok(f.rect[2] < stand.x + 60)
})
test('wind advects the remaining sheet after shutdown, with a frozen pause and an immediate relight', () => {
  const fields = []
  for (const wind of [0, 13]) {
    const t = tick()
    t.air.environment.wind_m_s = [wind, 0, -wind * 0.5]
    const f = dustField('dune')
    for (let i = 0; i < 10; i++) f.update(t, 0, i * 0.05)
    const before = f.pixels.slice()
    assert.equal(f.update(t, 0, 0.45), false)
    assert.deepEqual(f.pixels, before)
    t.actuators.ventral = 0
    for (let i = 10; i <= 22; i++) f.update(t, 0, i * 0.05)
    assert.ok(f.active)
    fields.push(weight(f))
    const residue = f.count
    t.actuators.ventral = 0.6
    assert.ok(f.update(t, 0, 1.115))
    assert.ok(f.count > residue)
  }
  assert.ok(fields[1].x - fields[0].x > 2)
  assert.ok(fields[1].z - fields[0].z < -1)
})
test('translation and torque leave their own footprints alongside lift', () => {
  const t = tick()
  t.actuators.trim = [0.38, 0.21, 0]
  t.pose.jets = [0.73, 0, -0.79]
  const impacts = impingement(t, 5, 0)
  // The four trim ports share a direction but strike different points.
  const trim = impacts.filter(hit => hit.kind === 'jet' && hit.u < -.8)
  assert.equal(new Set(trim.map(hit => [hit.east, hit.south].join())).size, 4)
  assert.equal(impacts.filter(hit => hit.kind === 'lift').length, 4)
  assert.equal(impacts.filter(hit => hit.kind === 'jet').length, 7)
  const mixed = dustField('dune')
  const lift = dustField('dune')
  assert.ok(mixed.update(t, 0, 0))
  t.pose.rcs_kg = 0
  assert.ok(lift.update(t, 0, 0))
  for (const hit of impacts.filter((x) => x.kind === 'jet')) {
    const x = 50 + hit.east,
      z = -120 + hit.south,
      r = 2 * hit.radius + 1
    assert.ok(around(mixed, x, z, r) > around(lift, x, z, r))
  }
})
test('pulsing one attitude valve never retriggers every lift motor', () => {
  const t = tick()
  const lift = dustField('dune'),
    pulsed = dustField('dune')
  let uploads = 0
  for (let i = 0; i < 180; i++) {
    t.pose.jets[0] = 0
    lift.update(t, 0, i / 60)
    if (i % 2 === 0) t.pose.jets[0] = 0.1
    uploads += Number(pulsed.update(t, 0, i / 60))
  }
  assert.ok(pulsed.count > lift.count)
  assert.ok(weight(pulsed).sum < weight(lift).sum * 1.1)
  assert.equal(uploads, 90)
})
test('survey changes, teleports, sudden drops and water boundaries discard stale plumes', () => {
  for (const change of [
    (t) => {
      t.setup.seed++
    },
    (t) => {
      t.air.environment.offset_m[0] += 500
    },
    (t) => {
      t.air.ground_m -= 7
    },
    (t) => {
      t.air.environment.water = true
    },
  ]) {
    const f = dustField('alpine')
    const t = tick('alpine')
    assert.ok(f.update(t, 0, 0))
    t.actuators.ventral = 0
    change(t)
    f.update(t, 0, 0.05)
    assert.equal(f.active, false)
    assert.equal(f.count, 0)
  }
})
test('deposition stays consistent across common refresh rates and uploads are bounded', () => {
  const masses = []
  for (const fps of [30, 48, 60, 90, 120]) {
    const f = dustField('dune')
    const t = tick()
    let dirty = 0
    for (let i = 0; i <= fps * 2; i++) if (f.update(t, 0, i / fps)) dirty++
    assert.ok(dirty <= 61)
    masses.push(weight(f).sum)
  }
  assert.ok(Math.max(...masses) < 1.14 * Math.min(...masses))
})
test('the service clock settles a landed plume outside a port, and a rewind clears old material', () => {
  const t = tick(),
    f = dustField('dune')
  f.update(t, 0, 0)
  const initial = f.pixels.slice()
  for (let i = 1; i < 100; i++) f.update(t, 0, i / 30)
  assert.ok(f.count <= 1024)
  t.air.landed = true
  for (let i = 0; i < 80; i++) {
    serviceFrame(t, 0.05, true)
    f.update(t, 0, 3.3)
  }
  assert.equal(f.active, false)
  assert.equal(f.count, 0)
  assert.ok(f.update(tick(), 0, 0))
  assert.deepEqual(f.pixels, initial)
  const off = tick()
  off.actuators.ventral = 0
  f.update(off, 0, 25)
  assert.equal(f.active, false)
})
test('no texture before ignition, one dynamic map across pause, restore and disposal', () => {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  const dust = createDust(scene, 'dune')
  const effect = {
    setFloat4() {},
    setTexture(_name, map) {
      this.map = map
    },
    setFloatArray4() {},
  }
  const t = tick()
  const baseline = scene.textures.length
  try {
    dust.bind(effect)
    assert.equal(scene.textures.length, baseline)
    dust.update(t, 0, 0)
    dust.bind(effect)
    const texture = effect.map
    assert.ok(texture)
    assert.equal(scene.textures.length, baseline + 1)
    let uploads = 0
    texture.update = () => {
      uploads++
    }
    dust.update(t, 0, 0)
    assert.equal(uploads, 0)
    engine.onContextRestoredObservable.notifyObservers(engine)
    assert.equal(uploads, 1)
    dust.update(t, 0, 0.15)
    assert.equal(uploads, 2)
    dust.dispose()
    dust.dispose()
    engine.onContextRestoredObservable.notifyObservers(engine)
    assert.equal(uploads, 2)
    assert.equal(dust.active, false)
    assert.equal(scene.textures.length, baseline)
  } finally {
    dust.dispose()
    scene.dispose()
    engine.dispose()
  }
})
