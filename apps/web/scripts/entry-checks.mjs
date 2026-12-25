// Node 24, after packaging the surface worker. Optional GRAVITY_PKG points to
// alternate WASM bindings, GRAVITY_SURFACE to the native gravity-surface CLI.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { after, test } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { sample, study } from '../src/sandbox/entry/model.ts'

const pkg = process.env.GRAVITY_PKG
  ? pathToFileURL(process.env.GRAVITY_PKG + '/')
  : new URL('../src/pkg/', import.meta.url)
const workerUrl = new URL('../src/sandbox/entry/compute.worker.ts', import.meta.url)
const moduleUrl = new URL('gravity.js', pkg)
const { initSync, surface } = await import(moduleUrl)
assert.equal(typeof surface, 'function', 'Package the surface feature before running entry checks')
initSync({ module: readFileSync(new URL('gravity_bg.wasm', pkg)) })

// Exercise the real worker handler and fixture. Node substitutes only the
// worker message transport and the optional location of the generated module.
const replies = []
const worker = { postMessage: (value) => replies.push(structuredClone(value)) }
const previous = globalThis.self
globalThis.self = worker
after(() => {
  if (previous === undefined) delete globalThis.self
  else globalThis.self = previous
})
const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (context.parentURL === workerUrl.href && specifier === '../../pkg/gravity.js')
      return { url: moduleUrl.href, shortCircuit: true }
    return next(specifier, context)
  },
})
try {
  await import(workerUrl)
} finally {
  hooks.deregister()
}

async function request(data) {
  await worker.onmessage({ data: structuredClone(data) })
  assert.equal(replies.length, 1)
  return replies.pop()
}
const near = (actual, expected, tolerance = 1e-7) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} differs from ${expected}`)

const cases = [
  {
    shield: 80,
    peak: 113,
    eventTimes: [61.2751],
    altitude: 24458.20394136384,
    skin: 1233.0855689591995,
    coating: 58.38716620436708,
  },
  {
    shield: 0,
    peak: 112,
    eventTimes: [73.369874],
    altitude: 24618.547038074583,
    skin: 1488.1801220360262,
    coating: 0,
  },
  {
    shield: 2,
    peak: 112,
    eventTimes: [61.277595, 78.766514, 83.824398],
    altitude: 24618.59071979206,
    skin: 1488.1312134922387,
    coating: 0,
  },
]
const runs = new Map()
async function trial(shield) {
  if (!runs.has(shield)) runs.set(shield, request({ shield, speed: 600 }))
  const result = await runs.get(shield)
  assert.ok(!result.error, result.error)
  return result
}

for (const fixture of cases) {
  test(`Entry with ${fixture.shield} kg of coating matches fixed reference telemetry`, async () => {
    const result = await trial(fixture.shield)
    const raw = JSON.parse(result.raw)
    assert.equal(raw.initial.at_us, '9007199254740993')
    assert.equal(raw.final_state.at_us, '9007199414740993')
    assert.equal(raw.initial.mass_kg, 1500 + fixture.shield)
    assert.deepEqual(result, study(result.raw))
    assert.deepEqual(
      result.events.map((e) => e.time),
      fixture.eventTimes,
    )
    assert.equal(result.frames.length, 161 + fixture.eventTimes.length)
    assert.ok(
      result.frames.every(
        (f, i) => f.heat >= 0 && f.heat <= 1 && (!i || f.time > result.frames[i - 1].time),
      ),
    )
    assert.equal(result.peak, fixture.peak)
    assert.equal(sample(result, result.peak).heat, 1)
    const start = sample(result, -1),
      end = sample(result, 999)
    assert.equal(start.time, 0)
    assert.equal(start.shield, fixture.shield / 80)
    assert.equal(end.time, 160)
    near(start.pitch, -0.084579026162957, 1e-10)
    near(end.altitude, fixture.altitude, 1e-5)
    near(end.skin, fixture.skin)
    near(end.coating, fixture.coating)
    near(end.shield, end.coating / 80)
    near(end.angle, Math.atan2(raw.final_state.position_m[1], raw.final_state.position_m[0]))
    near(end.pitch - start.pitch, end.angle)
    near(end.core, raw.final_state.cells[0].core_k)
    near(end.mach, raw.final_state.mach)
    near(end.pressure, raw.final_state.dynamic_pressure_pa)
    near(end.watts, raw.final_state.aerodynamic_w)
    assert.equal(end.failed, fixture.shield !== 80)
    const mid = sample(result, 12.25)
    for (const field of ['altitude', 'mach', 'pitch', 'heat', 'skin', 'pressure', 'core', 'watts']) {
      near(mid[field], sample(result, 12)[field] * 0.75 + sample(result, 13)[field] * 0.25)
    }
  })
}

test('Ablation, depletion and hardware failure use event times rather than the next whole second', async () => {
  const run = await trial(2)
  const [start, empty, failure] = run.events
  assert.deepEqual(
    run.events.map((e) => e.label),
    ['Ablation begins', 'Shield exhausted', 'Fuel feed disconnected'],
  )
  assert.equal(sample(run, start.time).coating, 2)
  assert.ok(sample(run, empty.time - 1e-6).coating > 0)
  assert.equal(sample(run, empty.time).coating, 0)
  assert.equal(sample(run, failure.time - 1e-6).failed, false)
  assert.equal(sample(run, failure.time).failed, true)
  assert.equal(sample(run, failure.time + 1e-6).failed, true)
  near(sample(run, failure.time).skin, 1800, 1e-3)
  assert.equal(sample(run, 0).failed, false)
})

test('Worker accepts both speed endpoints and isolates repeated studies and invalid requests', async () => {
  for (const data of [
    { shield: -1 },
    { shield: 81 },
    { shield: NaN },
    { speed: 399 },
    { speed: 751 },
    { speed: Infinity },
  ]) {
    assert.equal(typeof (await request(data)).error, 'string')
  }
  for (const speed of [400, 750]) {
    const result = await request({ shield: 2, speed })
    assert.ok(!result.error, result.error)
    const input = JSON.parse(
      readFileSync(new URL('../../../examples/surface/entry.json', import.meta.url)),
    )
    input.initial.velocity_m_s[0] = -speed
    input.model.craft.cells[0].coating.mass_kg = 2
    assert.equal(result.raw, surface(JSON.stringify(input)))
  }
  const reset = await request({})
  assert.equal(reset.raw, (await trial(80)).raw)
})

const native =
  process.env.GRAVITY_SURFACE ??
  fileURLToPath(new URL('../../../target/release/gravity-surface', import.meta.url))
const nativeReady = existsSync(native)
for (const { shield } of cases) {
  test(
    `Native and WASM full-report parity at ${shield} kg`,
    { skip: nativeReady ? false : 'Native CLI unavailable, fixed references checked above' },
    async (t) => {
      const name = shield === 0 ? 'entry-bare.json' : 'entry.json'
      const input = JSON.parse(
        readFileSync(new URL('../../../examples/surface/' + name, import.meta.url)),
      )
      if (shield !== 0) input.model.craft.cells[0].coating.mass_kg = shield
      const command = spawnSync(native, ['-'], {
        input: JSON.stringify(input),
        encoding: 'utf8',
        timeout: 30000,
      })
      assert.equal(command.status, 0, command.error?.message ?? command.stderr)
      let checked = 0,
        maxAbs = 0
      function compare(a, b, path) {
        if (typeof a === 'number') {
          assert.equal(typeof b, 'number', path)
          const delta = Math.abs(a - b)
          assert.ok(delta <= 1e-8 + 1e-12 * Math.abs(a), path)
          maxAbs = Math.max(maxAbs, delta)
          checked++
        } else if (a !== null && typeof a === 'object') {
          assert.equal(Array.isArray(a), Array.isArray(b), path)
          assert.deepEqual(Object.keys(a), Object.keys(b), path)
          for (const key of Object.keys(a)) compare(a[key], b[key], path + '.' + key)
        } else assert.equal(a, b, path)
      }
      compare(JSON.parse(command.stdout), JSON.parse((await trial(shield)).raw), 'report')
      assert.ok(checked > 10000)
      t.diagnostic(
        `${checked} numeric fields, largest absolute difference ${maxAbs.toExponential(3)}. Event times and flags match exactly.`,
      )
    },
  )
}
