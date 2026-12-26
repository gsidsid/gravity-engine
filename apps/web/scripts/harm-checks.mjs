// Build the WASM package (trajectory + surface) first, then run under Node 24
// node --test apps/web/scripts/harm-checks.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, test } from 'node:test'
import { hardware, initSync } from '../src/pkg/gravity.js'
import { preset, saveFrame, validSave } from '../src/sandbox/simulation/schema.ts'
import { partsOf } from '../src/sandbox/simulation/airframe.ts'

initSync({ module: readFileSync(new URL('../src/pkg/gravity_bg.wasm', import.meta.url)) })
const former = globalThis.self
const replies = []
const port = { postMessage: (r) => replies.push(structuredClone(r)) }
globalThis.self = port
after(() => {
  if (former === undefined) delete globalThis.self
  else globalThis.self = former
})
await import('../src/sandbox/simulation/flight.worker.ts')
async function request(data) {
  await port.onmessage({ data: structuredClone(data) })
  const reply = replies.pop()
  assert.equal(reply.kind, 'tick', reply.message)
  return reply.tick
}
const names = [
  ...['tail', 'engine bay', 'aft pod', 'fore pod', 'aft cabin', 'fore cabin', 'neck', 'cheeks', 'tip'],
  ...['left wing', 'right wing', 'left fin', 'right fin'],
  ...['left elevon', 'right elevon', 'left rudder', 'right rudder'],
]
const sample = (more) =>
  JSON.parse(
    hardware(
      JSON.stringify({
        ...{ step_s: 1, nose: [1, 0, 0], roof: [0, 1, 0], velocity_m_s: [100, 0, 0] },
        ...{
          heat_w: 0,
          dynamic_pressure_pa: 0,
          fuel_kg: 2500,
          burned_kg: 0,
          coating_kg: 0,
          ablated_kg: 0,
        },
        ...{ up: [0, 1, 0], parts: partsOf() },
        ...more,
      }),
    ),
  )
const most = (h, key = 'damage') =>
  names[h.parts.reduce((b, p, i, l) => (p[key] > l[b][key] ? i : b), 0)]

test('the parts of the ship wear out one by one', (t) => {
  assert.equal(partsOf().length, names.length)
  assert.equal(sample({}).parts, undefined)
  // The left wing tip touches first.
  const lean = [0, Math.cos(0.7), Math.sin(0.7)]
  const strike = sample({ step_s: 0.01, impact_m_s: 5, up: lean })
  assert.ok(strike.marks[0].at_m[2] < -5, JSON.stringify(strike.marks))
  assert.equal(names[strike.marks[0].part], 'left wing')
  assert.match(most(strike), /^left/)
  assert.equal(strike.parts[8].damage, 0)
  assert.equal(strike.failed, false)
  const hot = sample({ step_s: 6, heat_w: 14e6 })
  assert.match(most(hot, 'soot'), /neck|cheeks|tip/)
  assert.equal(hot.parts[3].soot, 0)
  const side = sample({ velocity_m_s: [0, 0, 300], dynamic_pressure_pa: 90000 })
  assert.ok(side.parts[3].damage > 0 && side.parts[3].from[2] > 0)
  const list = strike.parts.map((p, i) => [names[i], p.damage.toFixed(2)].join(' '))
  t.diagnostic(list.filter((s) => !s.endsWith('0.00')).join(', '))
})

test('a wing bends, snaps and takes its lift along', (t) => {
  const push = { velocity_m_s: [100, -300, 0], dynamic_pressure_pa: 80000, step_s: 0.05 }
  let h, bent
  for (let i = 0; i < 100 && !h?.parts?.[9].away; i++) {
    h = sample({ ...push, prior: h })
    if (Math.hypot(...(h.parts?.[9].bend ?? [0])) > 0.2) bent ??= h
  }
  assert.ok(bent && !bent.parts[9].away, 'it bends first')
  assert.ok(h.parts[9].away && h.parts[13].away, 'the elevon goes with its wing')
  assert.ok(h.shed > 0)
  assert.equal(h.parts[4].away, undefined)
  t.diagnostic(`bend ${bent.parts[9].bend.map((v) => v.toFixed(2))}, shed ${h.shed.toFixed(3)}`)
})

test('a ship that falls on land keeps its marks in a checkpoint', { timeout: 60000 }, async () => {
  let t = await request({ kind: 'reset', setup: preset('landing') })
  assert.equal(t.hardware.parts, undefined)
  const pilot = { kind: 'pilot', dt: 0.25, throttle: 0, axes: [0, 0, 0], assist: true, samples: false }
  for (let i = 0; i < 4000 && !t.air.crashed && !t.air.landed; i++) t = await request(pilot)
  assert.ok(t.air.crashed)
  assert.ok(t.hardware.marks.length > 0 && t.hardware.parts.some((p) => p.damage === 1))
  // Broken parts let go, and one sound group stays.
  const gone = t.hardware.parts.filter((p) => p.away)
  assert.ok(gone.length > 0 && gone.length < names.length)
  assert.ok(gone.every((p) => p.away === 255 || p.away < 8))
  assert.ok(t.hardware.shed > 0 && t.hardware.shed < 1)
  const save = saveFrame(t)
  assert.ok(validSave(save))
  assert.deepEqual((await request({ kind: 'restore', save })).hardware, t.hardware)
  const bad = structuredClone(save)
  bad.hardware.parts[0].damage = 1.5
  assert.equal(validSave(bad), false)
  const odd = structuredClone(save)
  odd.hardware.parts[0].away = 9
  assert.equal(validSave(odd), false)
  const fresh = await request({ kind: 'reset', setup: preset('landing') })
  assert.equal(fresh.hardware.marks, undefined)
})
