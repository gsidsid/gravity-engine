// Fly real Kestrel checkpoints under the same WASM as the sandbox.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, test } from 'node:test'
import { initSync } from '../src/pkg/gravity.js'
import { globe } from '../src/sandbox/simulation/body.ts'
import { initialPose } from '../src/sandbox/simulation/frames.ts'
import { preset, saveFrame, validSave } from '../src/sandbox/simulation/schema.ts'

initSync({ module: readFileSync(new URL('../src/pkg/gravity_bg.wasm', import.meta.url)) })
const old = globalThis.self
const replies = []
globalThis.self = { postMessage(reply) {
  if (reply.kind !== 'landing') replies.push(structuredClone(reply))
} }
after(() => {
  if (old === undefined) delete globalThis.self
  else globalThis.self = old
})
await import('../src/sandbox/simulation/flight.worker.ts')

async function ask(data) {
  await self.onmessage({ data: structuredClone(data) })
  assert.equal(replies.length, 1)
  const r = replies.pop()
  assert.equal(r.kind, 'tick', r.message)
  assert.ok(validSave(saveFrame(r.tick)))
  return r.tick
}
const initial = await ask({ kind: 'reset', setup: { ...preset('entry'), vehicle: 'kestrel' } })

async function fly(speed, height, stick, assist = false, rcs = false) {
  const save = saveFrame(structuredClone(initial))
  const r = globe.radius_m + height
  save.craft.position_m = [r, 0, 0]
  save.craft.velocity_m_s = [0, speed + globe.spin_rad_s * r, 0]
  save.pose = initialPose(save.craft, false, true)
  Object.assign(save.systems.switches, { rcs, mode: 'off', level: false, hold: false, brake: false })
  await ask({ kind: 'restore', save })
  const t = await ask({ kind: 'pilot', dt: 0.1, axes: [0, 0, stick], assist, samples: false, throttle: 0 })
  if (!rcs) {
    assert.equal(t.pose.rcs_kg, save.pose.rcs_kg)
    assert.deepEqual(t.pose.jets, [0, 0, 0])
  }
  return t
}

test('the unpowered Kestrel steers continuously across 900 m/s with jets disabled', async () => {
  for (const assist of [false, true]) {
    const rates = []
    for (const speed of [899, 900, 901]) {
      const up = await fly(speed, 22000, 1, assist)
      const down = await fly(speed, 22000, -1, assist)
      assert.ok(up.pose.omega_rad_s[2] > 0 && down.pose.omega_rad_s[2] < 0)
      rates.push(up.pose.omega_rad_s[2] - down.pose.omega_rad_s[2])
    }
    assert.ok(Math.max(...rates) / Math.min(...rates) < 1.02)
  }
})

test('above Mach 3 the same stick loses its moment with air density, including below 0.5 Pa', async () => {
  let previous = Infinity
  for (const height of [40000, 60000, 80000, 100000, 110000, 119500]) {
    const up = await fly(1800, height, 1)
    const down = await fly(1800, height, -1)
    const rate = up.pose.omega_rad_s[2] - down.pose.omega_rad_s[2]
    assert.ok(rate > 0 && rate < previous, `${height} m: ${rate} rad/s`)
    previous = rate
  }
  const coast = await fly(1800, 121000, 1)
  assert.deepEqual(coast.pose.omega_rad_s, [0, 0, 0])
  const powered = await fly(1800, 121000, 1, true, true)
  assert.ok(powered.pose.rcs_kg < 100 && powered.pose.omega_rad_s[2] > 0)
})

test('Mach-dependent control moments survive checkpoints, with old saves still accepted', async () => {
  const t = await fly(2200, 48000, 1)
  const save = saveFrame(t)
  const reach = save.air.airframe.reach_m3
  assert.ok(reach.every(Number.isFinite))
  assert.deepEqual((await ask({ kind: 'restore', save })).air.airframe.reach_m3, reach)
  save.air.airframe.reach_m3 = [1, 2]
  assert.equal(validSave(save), false)
  delete save.air.airframe.reach_m3
  assert.ok(validSave(save))
  await ask({ kind: 'restore', save })
})
