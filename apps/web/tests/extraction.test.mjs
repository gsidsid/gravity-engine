// node --test apps/web/tests/extraction.test.mjs
// Inspect the real manufactured parts, not a second visual model.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { readFileSync } from 'node:fs'

const loader = registerHooks({
  resolve(specifier, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (specifier.startsWith('@babylonjs/core/') && !specifier.endsWith('.js')) specifier += '.js'
      if (/^\.\.?\//.test(specifier) && !/[.](ts|json)$/.test(specifier)) specifier += '.ts'
    }
    return next(specifier, context)
  },
  load(url, context, next) {
    if (url.endsWith('/sandbox/port/layout.json'))
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export default ' + readFileSync(new URL(url), 'utf8'),
      }
    return next(url, context)
  },
})
const { Yard } = await import('../src/sandbox/port/fabrication.ts')
const { Works } = await import('../src/sandbox/port/kit.ts')
const { stands, serviceFrame, dockTime, apronDatum, rise, access } =
  await import('../src/sandbox/berths/operations.ts')
const { spin } = await import('../src/sandbox/simulation/frames.ts')
const { flow } = await import('../src/sandbox/extraction/flow.ts')
const { layout, manifold, count, radius, inner, pitch } =
  await import('../src/sandbox/extraction/layout.ts')
const { extractorBanks } = await import('../src/sandbox/extraction/banks.ts')
const { opening } = await import('../src/sandbox/extraction/opening.ts')
const { turbulence, size } = await import('../src/sandbox/extraction/turbulence.ts')
const { track, displacement, span } = await import('../src/sandbox/berths/carriage.ts')
loader.deregister()

const regions = ['ice', 'badlands']
const bays = (theme) => stands(theme).filter((b) => b.type === 'bay')
const close = (a, b, tolerance = 1e-6) =>
  assert.ok(Math.abs(a - b) < tolerance, `${a} outside ${b} ±${tolerance}`)

// A controlled equatorial descent. +X is vertical, +Y east and +Z north.
// Tick's inertial velocity includes spin. Every test exercises the actual
// receiving interlock and motion clock, including the latent pressure pulse.
function state(bay, clearance = 0, speed = -1.31) {
  const altitude = apronDatum + bay.deck + clearance,
    r = 6371000 + altitude
  return {
    setup: { mission: bay.id.startsWith('F') ? 'snowport' : 'dustport', stand: bay.id },
    craft: {
      altitude_m: altitude,
      state: { time_s: 37, position_m: [r, 0, 0], velocity_m_s: [speed, spin * r, 0], fuel_kg: 1100 },
    },
    pose: { attitude_xyzw: [0, 0, 0, 1] },
    air: {
      vertical_m_s: speed,
      landed: !clearance,
      thrust_n: 0,
      environment: { offset_m: [bay.x, bay.z], wind_m_s: [-11, 0, -5] },
    },
  }
}

test('only powered belly jets steer lift-room dust with their differential', () => {
  const bay = bays('badlands')[0]
  const t = state(bay, 6)
  t.setup.vehicle = 'kestrel'
  t.actuators = { ventral: .5, vanes: [.1, -.05], balance: [.15, -.36] }
  assert.equal(flow(t, .4).balance, undefined)
  t.pose.attitude_xyzw = [0, 0, -Math.SQRT1_2, Math.SQRT1_2]
  const plume = flow(t, 0)
  assert.deepEqual(plume.balance, t.actuators.balance)
  t.actuators.balance = undefined
  const still = flow(t, 0)
  for (const key of ['x0', 'z0', 'jetForeX', 'jetForeZ', 'jetX', 'jetZ', 'strength']) close(plume[key], still[key])
  t.actuators.balance = [-.2, .5]
  t.actuators.ventral = 0
  assert.equal(flow(t, 0).balance, undefined)
})

function advance(t, to) {
  while (dockTime(t) < to - 1e-7) serviceFrame(t, Math.min(0.125, to - dockTime(t)), true)
}
for (const theme of regions) {
  test(theme + ' intake registration follows every lift through both stops', () => {
    const yard = new Yard(new Works())
    const expected = []
    for (const bay of bays(theme)) {
      const { mouths, floor } = layout(bay)
      const travel = bay.capital?.hoist ?? rise
      extractorBanks(yard, bay, (s) => [bay.x, bay.deck + s * travel, bay.z])
      for (const m of mouths) expected.push({ bay, m, floor, travel })
    }
    const [part, ...other] = yard.parts()
    assert.equal(other.length, 0)
    assert.equal(part.tracks.length, expected.length)
    const near = new Works()
    part.detail.create(near)
    const { pos, idx, norm } = near.g
    assert.ok(part.g.g.pos.length / 3 <= 100)
    assert.ok(pos.length / 3 > 9000 && pos.length / 3 < 18000)
    assert.ok(idx.length % 3 === 0 && idx.every((i) => i >= 0 && i < pos.length / 3))
    assert.ok(norm.every(Number.isFinite))
    const materials = new Set(near.g.finish.filter((v, i) => i % 2 === 1))
    assert.ok(materials.size >= 6)
    for (let i = 0; i < pos.length; i += 3) {
      assert.ok(Math.abs(pos[i]) <= 1.93)
      assert.ok(Math.abs(pos[i + 2]) <= 0.68)
      assert.ok(pos[i + 1] >= -0.01 && pos[i + 1] <= 0.096)
    }
    for (const [i, { bay, m, floor, travel }] of expected.entries()) {
      for (const s of [0, 0.41, 1, 0.41, 0]) {
        const [x, y, z, turn] = part.tracks[i](s)
        close(x - bay.x, m.x)
        close(z - bay.z, m.z)
        close(y, bay.deck + floor + s * travel)
        close(turn, m.turn)
      }
      const cap = bay.capital
      if (!cap) {
        close(Math.hypot(m.x, m.z), radius)
        assert.ok(radius - 0.68 > 50.8 && radius + 2.05 < 57.8)
        close(Math.sin((m.turn * Math.PI) / 2), m.x / radius)
        close(Math.cos((m.turn * Math.PI) / 2), m.z / radius)
      } else {
        const { step, last, end, outer } = manifold(cap)
        const ax = Math.abs(m.x),
          az = Math.abs(m.z)
        // Collector mouths must clear station-number plates, registration
        // chevrons and the central 100 m recovery circle.
        assert.ok(ax + 0.68 <= cap.u - 108)
        assert.ok(ax - 0.68 >= 50 && az + 1.93 <= cap.v - 133)
        assert.ok(ax + az + 2.61 < cap.u - 48 + cap.v - 66 - 58)
        const row = Math.round((ax - inner) / step)
        close(ax, row === last ? outer : Math.round(inner + row * step))
        close(az, Math.round(az / pitch) * pitch)
        assert.ok(az <= end * pitch)
      }
    }
    assert.equal(layout(bays(theme)[0]).mouths.length, count)
  })
  for (const bay of bays(theme).filter((b) => b.ordinal === 1 || b.capital)) {
    test(bay.id + ' only powered descent or touchdown entrains floor residue', () => {
      const t = state(bay, 3)
      assert.equal(flow(t, 0).strength, 0)
      const a = flow(t, 0.12),
        b = flow(t, 0.62)
      assert.ok(a.strength > 0 && a.strength < b.strength)
      close(a.x0, 0)
      close(a.z0, 0)
      close(a.jetZ, -4.55)
      // A rolled engine pair sweeps east as the vessel rotates.
      t.pose.attitude_xyzw = [Math.SQRT1_2, 0, 0, Math.SQRT1_2]
      close(flow(t, 0.33).jetX, -4.55)
      // A three-degree eastward cant shifts the pressure footprint west.
      const tilt = (3 * Math.PI) / 180
      t.pose.attitude_xyzw = [0, 0, Math.sin(tilt / 2), Math.cos(tilt / 2)]
      assert.ok(flow(t, 0.3).x0 < -0.75)
      assert.equal(flow(state(bay, 45), 1).strength, 0)
      t.air.crashed = true
      assert.equal(flow(t, 1), undefined)
      t.air.crashed = false
      t.air.failed = true
      assert.equal(flow(t, 1), undefined)
      t.air.failed = false
      t.air.environment = undefined
      assert.equal(flow(t, 1), undefined)
    })
    test(
      bay.id + ' pressure front expands, contracts into mouths and clears while the lift rises',
      () => {
        const t = state(bay)
        const first = flow(t, 0)
        const onset = bay.capital ? 1.9 : 2.9
        assert.ok(first.strength > 0)
        assert.ok(first.current > 0)
        assert.equal(first.cloud, undefined)
        advance(t, 1)
        const plume = flow(t, 0)
        assert.ok(plume.front > first.front)
        assert.ok(plume.current < 0.01)
        assert.ok(plume.strength < first.strength)
        assert.equal(plume.pull, 0)
        advance(t, onset)
        assert.equal(flow(t, 0).pull, 0)
        advance(t, onset + 0.9)
        const pump = flow(t, 0)
        assert.ok(pump.open < 1 && pump.pull > 0.4 && pump.pull < 0.7)
        const lane = access(t, dockTime(t))
        close(pump.deck, bay.deck + lane.lift * (bay.capital?.hoist ?? rise))
        serviceFrame(t, 0.12, false)
        assert.deepEqual(flow(t, 0), pump)
        advance(t, onset + 1.72)
        assert.equal(flow(t, 1).pull, 1)
        assert.equal(flow(t, 1).strength, 0)
        advance(t, 31)
        assert.equal(flow(t, 1), undefined)
        const replay = state(bay)
        advance(replay, onset + 0.9)
        assert.deepEqual(flow(replay, 0), pump)
      },
    )
    test(bay.id + ' exterior shedding follows moving leaves with physical aperture and wind', () => {
      const cap = bay.capital
      const clearance = cap ? 1110 : 273
      const t = state(bay, clearance, cap ? -32 : -16)
      const lane = access(t)
      const f = flow(t, 0),
        c = f.cloud
      assert.ok(c.energy > 0 && c.energy <= 1 && c.edge > 0)
      assert.equal(f.strength, 0)
      assert.equal(f.aperture, 0)
      assert.deepEqual(f.wind, t.air.environment.wind_m_s)
      if (cap) {
        for (let i = 0; i < cap.leaves; i++) {
          close(c.sill + i * c.step, track(cap, i) + 4.38)
          close(c.edge + i * c.spacing, displacement(cap, i, lane.open) - span(cap) / 2)
        }
      } else {
        close(c.sill, 104.23)
        close(c.edge, 67.5 * lane.open)
        close(c.edge + c.spacing, 33 + (67.5 - 33) * lane.open)
      }
      assert.equal(opening(bay, 0.52, -0.1), undefined)
      assert.equal(flow(state(bay, clearance, 0), 0), undefined)
      assert.equal(flow(state(bay, clearance, 12), 0), undefined)
      assert.equal(flow(state(bay, 2100, -32), 0), undefined)
      assert.equal(flow(state(bay, 8, -4), 0.7).cloud, undefined)
    })
  }
}

test('open alpine tables never acquire a roof or extractors', () => {
  const t = state(stands('alpine')[0], 8, -4)
  t.setup.mission = 'spaceport'
  assert.equal(flow(t, 1), undefined)
})
test('turbulence is a deterministic, smoothly wrapped volume with distinct channels', () => {
  const a = turbulence(),
    b = turbulence()
  assert.equal(a.length, 4 * size ** 3)
  assert.deepEqual(a, b)
  for (let c = 0; c < 4; c++) {
    let sum = 0,
      variation = 0,
      wrap = 0,
      difference = 0
    for (let i = c; i < a.length; i += 4) {
      sum += a[i]
      variation += Math.abs(a[i] - 128)
      difference += Math.abs(a[i] - a[i - c + ((c + 1) % 4)])
      if ((i - c) % (size * 4) === 0) wrap += Math.abs(a[i] - a[i + 4 * (size - 1)])
    }
    assert.ok(sum / size ** 3 > 100 && sum / size ** 3 < 155)
    assert.ok(variation / size ** 3 > 25)
    assert.ok(wrap / size ** 2 < 53)
    assert.ok(difference / size ** 3 > 33)
  }
})
