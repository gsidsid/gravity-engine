import assert from 'node:assert/strict'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { airframe } from '../src/sandbox/transmission/index.ts'
import { preset, RADIUS, saveFrame } from '../src/sandbox/simulation/schema.ts'
import { spin } from '../src/sandbox/simulation/frames.ts'

const setup = preset('spaceport')
function tick(time, power = 0, jets = [0, 0, 0], change = {}) {
  const state = {
    time_s: time,
    position_m: [RADIUS + 200, 0, 0],
    velocity_m_s: [0, spin * (RADIUS + 200), 0],
    fuel_kg: setup.fuel,
  }
  return {
    setup,
    craft: { state, altitude_m: 200, thrust_n: power * 200000 },
    pose: { attitude_xyzw: [0, 0, 0, 1], omega_rad_s: [0, 0, 0], jets, rcs_kg: 100 },
    ...change,
  }
}
function touchdown(speed, water = false) {
  return {
    landed: true,
    on_pad: !water,
    thermal: { coating_kg: 0 },
    environment: { speed_m_s: speed, water },
  }
}

const length = (vector) => Math.hypot(...vector)
function magnitude(frames) {
  return Math.max(...frames.map((v) => length(v.position)))
}
function burn(hz = 60, warp = 1, clock = 0) {
  const model = airframe()
  return Array.from({ length: 3 * hz }, (_, i) => {
    const now = i / hz
    return model.sample(tick(clock + now * warp, now >= 0.5 && now < 1.5 ? 1 : 0), true, true, 1 / hz)
  })
}
function onset(t) {
  const model = airframe()
  model.sample(tick(0, 0, undefined, { setup: t.setup }), true, true, 0)
  return Array.from({ length: 30 }, () => model.sample(t, true, true, 1 / 60))
}
test('a real force edge starts a small damped response without jarring the controls', () => {
  const a = burn()
  assert.deepEqual(a, burn())
  assert.equal(magnitude(a.slice(0, 30)), 0)
  const [start, stop] = a.filter((v) => v.strike)
  assert.equal(start, a[30])
  assert.equal(stop, a[90])
  assert.ok(start.strike.pitch > stop.strike.pitch)
  assert.notEqual(start.strike.seed, stop.strike.seed)
  const steady = a.slice(60, 90)
  assert.ok(magnitude(steady) > 0.000025)
  assert.ok(magnitude(a.slice(30, 45)) > 1.5 * magnitude(steady))
  assert.ok(magnitude(a.slice(90, 105)) > magnitude(steady))
  assert.ok(magnitude(a.slice(150)) < 1e-7)
  assert.ok(magnitude(a) < 0.00028)
  assert.ok(a.every((v) => length(v.rotation) < 0.00018))
  assert.notDeepEqual(
    steady.map((v) => v.position),
    burn(60, 1, 3)
      .slice(60, 90)
      .map((v) => v.position),
  )
})

test('spring and shaft trajectories agree across displays, solver rates and warp', () => {
  const reference = burn(30)
  for (const hz of [30, 60, 120])
    for (const warp of [0.05, 1, 10]) {
      const run = burn(hz, warp)
      for (let i = 0; i < reference.length; i++) {
        const a = reference[i],
          b = run[(i * hz) / 30]
        const values = (v) => [...v.position, ...v.rotation, v.pitch, v.frictionRate, v.energy]
        assert.ok(values(a).every((x, j) => Math.abs(x - values(b)[j]) < 1e-11))
      }
    }
})

test('a steady burn varies the friction cadence without detuning the cabin', () => {
  const model = airframe()
  const sustained = Array.from({ length: 840 }, (_, i) =>
    model.sample(tick(i / 60, 1), true, true, 1 / 60),
  )
  const spread = (values) => Math.max(...values) - Math.min(...values)
  assert.ok(sustained.every((v) => !v.strike && v.energy > 0.5 && v.frictionRate > 0.5))
  assert.ok(spread(sustained.map((v) => v.frictionRate)) > 0.32)
  assert.ok(spread(sustained.map((v) => v.pitch)) < 0.06)
})

test('resolved RCS, trim and belly forces reach different mounts', () => {
  const left = onset(tick(0.02, 0, [0, -1, 0]))
  const right = onset(tick(0.02, 0, [0, 1, 0]))
  assert.ok(left[0].strike.pan < -0.6 && right[0].strike.pan > 0.6)
  assert.ok(left[1].position[0] < 0 && right[1].position[0] > 0)
  for (const jets of [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ]) {
    const pulse = onset(tick(0.02, 0, jets))
    assert.equal(pulse.filter((v) => v.strike).length, 1)
    assert.ok(magnitude(pulse) > 0.00002)
  }
  const loaded = (ventral, trim) =>
    onset(tick(0.02, 1, undefined, { actuators: { main: 0, ventral, trim } }))
  // The aggregated thrust meter can still report total force. Don't
  // excite an axial engine again if actuator telemetry is available.
  assert.equal(magnitude(loaded(0, [0, 0, 0])), 0)
  const belly = loaded(1, [0, 0, 0])
  assert.ok(belly[1].position[1] > Math.abs(belly[1].position[2]) * 4)
  assert.ok(loaded(0, [0, 0, -1])[0].strike.pan < 0)
  assert.ok(loaded(0, [1, 0, 0])[1].position[2] < 0)
  assert.ok(loaded(0, [0, -1, 0])[1].position[1] < 0)
})

test('fuel mass, structure, pressure and incidence matter, stale air does not', () => {
  const heavy = tick(0.03, 0.5, undefined, { setup: preset('raise') })
  heavy.craft.state.fuel_kg = heavy.setup.fuel
  const empty = structuredClone(heavy)
  empty.craft.state.fuel_kg = 500
  const damaged = structuredClone(empty)
  damaged.hardware = { drive: { integrity: 0.5 }, cabin: { integrity: 1 } }
  const kick = onset(heavy)[0].strike
  const light = onset(empty)[0].strike
  const loose = onset(damaged)[0].strike
  assert.ok(light.pitch > kick.pitch && light.strength > kick.strength)
  assert.ok(loose.pitch < light.pitch && loose.strength > light.strength)
  const wind = (speed, q) =>
    tick(0.03, 0, undefined, {
      air: { dynamic_pressure_pa: q, environment: { relative_air_m_s: speed } },
    })
  const cross = wind([0, 0, 200], 20000)
  const energy = (t) => onset(t).at(-1).energy
  assert.ok(energy(cross) > energy(wind([200, 0, 0], 20000)))
  assert.ok(energy(cross) > energy(wind([0, 0, 50], 1200)))
  assert.ok(onset(cross)[0].pan < 0)
  cross.craft.altitude_m = 130000
  assert.equal(magnitude(onset(cross)), 0)
})

test('leaving the seat, pausing, restore, replay and blank frames cannot fire a false strike', () => {
  const model = airframe()
  const step = (t, active = true, seat = true, dt = 1 / 60) => model.sample(t, active, seat, dt)
  const read = (t) => assert.equal(step(t).strike, undefined)
  read(tick(0))
  assert.ok(step(tick(0.1, 1)).strike)
  read(tick(0.1, 1))
  for (const flags of [
    [false, true],
    [true, false],
    [true, true, NaN],
    [true, true, -1],
  ]) {
    const silent = step(tick(0.2, 1), ...flags)
    assert.equal(silent.awake, false)
    assert.equal(length(silent.position) + length(silent.rotation) + silent.energy, 0)
    read(tick(0.2, 1))
  }
  read(tick(0.05))
  read(tick(60, 1))
  read(tick(60.01, 0, undefined, { setup: { ...setup, stand: 'R1-A' } }))
  assert.equal(step(tick(60.02, 1), true, true, 1).strike, undefined)
  model.reset()
  read(tick(60.03))
})

test('frozen contact includes exactly one surface response then unloads even with stale telemetry', () => {
  function land(speed, water) {
    const observer = airframe()
    observer.sample(tick(0), true, true, 0)
    const stopped = tick(0.01, 1, [1, 1, 0], {
      air: { ...touchdown(speed, water), dynamic_pressure_pa: 9000 },
    })
    return Array.from({ length: 60 }, () => observer.sample(stopped, false, true, 1 / 60))
  }
  const pad = land(2, false)
  assert.equal(pad.filter((v) => v.strike).length, 1)
  assert.equal(pad.at(-1).awake, false)
  assert.equal(magnitude(pad.slice(40)), 0)
  assert.ok(pad[0].strike.strength > land(2, true)[0].strike.strength)
  assert.ok(pad[0].strike.strength < land(6, false)[0].strike.strength)
  const shutdown = airframe()
  shutdown.sample(tick(1, 1), true, true, 0)
  const failed = tick(1.1, 1, undefined, { air: { failed: true } })
  assert.ok(shutdown.sample(failed, false, true, 0.016).strike)
  assert.equal(shutdown.sample(failed, false, true, 0.016).strike, undefined)
  shutdown.reset()
  assert.equal(shutdown.sample(failed, false, true, 0.016).awake, false)
})

test('combined hot loads and rapid reversals stay within optical and mix limits', () => {
  const observer = airframe()
  for (let i = 0; i < 4000; i++) {
    const toggle = i % 2 === 0 ? 1 : -1
    const v = observer.sample(
      tick(i / 60, 1, [toggle, toggle, -toggle], {
        air: { dynamic_pressure_pa: 1e6, environment: { relative_air_m_s: [0, 300, 400] } },
        actuators: { main: i % 2, ventral: 1 - (i % 2), trim: [toggle, toggle, toggle] },
        hardware: { drive: { integrity: 0.07 }, cabin: { integrity: 0.1 } },
      }),
      true,
      true,
      1 / 60,
    )
    assert.ok(length(v.position) < 0.00056 && length(v.rotation) < 0.0004)
    assert.ok(
      Math.abs(v.pan) <= 1 &&
        v.pitch > 0.5 &&
        v.pitch < 1.5 &&
        v.frictionRate > 0.25 &&
        v.frictionRate < 1.6,
    )
    assert.ok(v.energy >= 0 && v.energy <= 1 && (!v.strike || v.strike.strength <= 1))
  }
})

test('a worker burn, cut and checkpoint restore use delivered forces and leave snapshots untouched', async (t) => {
  const { initSync } = await import('../src/pkg/gravity.js')
  const { readFileSync } = await import('node:fs')
  initSync({ module: readFileSync(new URL('../src/pkg/gravity_bg.wasm', import.meta.url)) })
  let reply
  const previous = globalThis.self
  const worker = (globalThis.self = {
    postMessage: (r) => {
      reply = structuredClone(r)
    },
  })
  t.after(() => {
    if (previous === undefined) delete globalThis.self
    else globalThis.self = previous
  })
  await import('../src/sandbox/simulation/flight.worker.ts')
  const model = airframe()
  async function sample(request) {
    await worker.onmessage({ data: structuredClone(request) })
    assert.equal(reply.kind, 'tick', reply.message)
    const snapshot = structuredClone(reply.tick)
    const response = model.sample(reply.tick, true, true, 0.02)
    assert.deepEqual(reply.tick, snapshot)
    return response
  }
  const fly = (throttle, axes = [0, 0, 0]) =>
    sample({ kind: 'pilot', dt: 0.02, throttle, axes, assist: false, samples: false })
  assert.equal((await sample({ kind: 'reset', setup: preset('station') })).energy, 0)
  const start = await fly(1)
  const save = saveFrame(reply.tick)
  assert.ok(start.strike)
  assert.ok((await fly(0)).strike)
  assert.ok((await fly(0, [0, -1, 0])).pan < 0)
  model.reset()
  assert.equal((await sample({ kind: 'restore', save })).strike, undefined)
  const empty = { ...save, craft: { ...save.craft, fuel_kg: 0 } }
  await sample({ kind: 'restore', save: empty })
  assert.equal((await fly(1)).energy, 0)
})

// Opt into actual stereo rendering without opening a system audio device.
if (process.env.GRAVITY_AIRFRAME_CHECK === '1' || process.env.GRAVITY_AUDIO_CHECK === '1')
  test(
    'the cabin mounting bus rings, pans and releases at studio and device sample rates',
    { timeout: 120000 },
    async (t) => {
      const { createServer } = await import('vite')
      const { chromium } = await import('playwright')
      const server = await createServer({
        root: fileURLToPath(new URL('../', import.meta.url)),
        configFile: false,
        logLevel: 'error',
        cacheDir: fileURLToPath(new URL('../../../.local/inertia/vite-audio/', import.meta.url)),
        server: { host: '127.0.0.1', port: 0, hmr: false },
        optimizeDeps: { noDiscovery: true },
      })
      let browser
      t.after(async () => {
        await browser?.close()
        await server.close()
      })
      await server.listen()
      browser = await chromium.launch({ channel: process.env.GRAVITY_BROWSER ?? 'chrome' })
      const page = await browser.newPage()
      const errors = []
      page.on('pageerror', (x) => errors.push(x.message))
      page.on('console', (x) => {
        if (['error', 'warning'].includes(x.type())) errors.push(x.text())
      })
      await page.route('**/mounts.html', (r) =>
        r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Cabin vibration</title>' }),
      )
      await page.goto('http://127.0.0.1:' + server.httpServer.address().port + '/mounts.html')
      const model = airframe()
      const frames = Array.from({ length: 336 }, (_, i) => {
        const time = i / 60
        const power = (time >= 0.25 && time < 1.5) || (time >= 3.25 && time < 4.25) ? 1 : 0
        const yaw = time < 2 || time >= 3.25 ? 0 : time < 2.6 ? -1 : 1
        const landed = time >= 4.5
        return model.sample(
          tick(Math.min(4.5, time), power, [0, yaw, 0], landed ? { air: touchdown(3) } : {}),
          !landed,
          time < 3.25 || time >= 3.75,
          1 / 60,
        )
      })
      for (const rate of [44100, 48000]) {
        const result = await page.evaluate(
          async ({ rate, frames }) => {
            const { mounts } = await import('/src/sandbox/transmission/index.ts')
            const ctx = new OfflineAudioContext(2, rate * 6, rate)
            const sink = mounts(ctx, ctx.destination)
            sink.frame(frames[0])
            const changes = frames.slice(1).map((frame, i) =>
              ctx.suspend((i + 1) / 60).then(() => {
                if (i + 1 === 240) sink.reset()
                else if (i + 1 < 240 || i + 1 >= 266) sink.frame(frame)
                return ctx.resume()
              }),
            )
            const [buffer] = await Promise.all([ctx.startRendering(), ...changes])
            sink.close()
            sink.close()
            const channels = [buffer.getChannelData(0), buffer.getChannelData(1)]
            const rms = (start, end, inputs = channels) => {
              let sum = 0,
                count = 0
              for (const channel of inputs)
                for (let i = Math.floor(start * rate); i < end * rate; i++) {
                  sum += channel[i] ** 2
                  count++
                }
              return Math.sqrt(sum / count)
            }
            let peak = 0,
              step = 0
            for (const channel of channels)
              for (let i = 1; i < channel.length; i++) {
                peak = Math.max(peak, Math.abs(channel[i]))
                step = Math.max(step, Math.abs(channel[i] - channel[i - 1]))
              }
            return {
              rate,
              peak,
              step,
              ignition: rms(0.24, 0.31),
              cruise: rms(0.7, 1.42),
              cutoff: rms(1.49, 1.56),
              left: channels.map((channel) => rms(2.17, 2.58, [channel])),
              right: channels.map((channel) => rms(2.77, 3.21, [channel])),
              resumed: rms(3.85, 3.98),
              contact: rms(4.49, 4.56),
              silent: [rms(0, 0.24), rms(3.32, 3.73), rms(4.07, 4.4), rms(5.2, 6)],
            }
          },
          { rate, frames },
        )
        t.diagnostic(JSON.stringify(result))
        assert.deepEqual(result.silent, [0, 0, 0, 0])
        assert.ok(result.peak < 0.15 && result.step < 0.035)
        assert.ok(result.cruise > 0.002 && result.cruise < 0.005)
        assert.ok(result.ignition > result.cruise * 1.35 && result.cutoff > result.cruise * 1.35)
        assert.ok(result.left[0] > result.left[1] * 2.5 && result.right[1] > result.right[0] * 2.5)
        assert.ok(result.resumed > 0.001 && result.contact > 0.002)
      }
      assert.deepEqual(errors, [])
    },
  )
