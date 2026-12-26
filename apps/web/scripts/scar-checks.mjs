// Build the WASM package (trajectory + surface) first, then run under Node 24
// node --test apps/web/scripts/scar-checks.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, test } from 'node:test'
import { initSync } from '../src/pkg/gravity.js'
import { preset, saveFrame, validSave } from '../src/sandbox/simulation/schema.ts'
import { partsOf, skinNames } from '../src/sandbox/simulation/airframe.ts'
import { markLimit, scarred, validScars } from '../src/sandbox/simulation/scars.ts'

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

const cold = skinNames.map(() => 295)
const strike = (speed_m_s, more = {}) =>
  scarred(undefined, { time_s: 9, temp_k: cold, strike: { speed_m_s, up: [0, 1, 0], ...more } })

test('soot grows with heat and time, stays when the skin cools, and spares the rest', () => {
  assert.equal(scarred(undefined, { time_s: 3, temp_k: cold }), undefined)
  const hot = cold.map((v, i) => (i === 1 ? 1000 : v))
  let s,
    last = 0
  for (let t = 0; t <= 40; t += 0.5) {
    s = scarred(s, { time_s: t, temp_k: hot })
    assert.ok(s.soot[1] >= last && s.soot[1] <= 1)
    last = s.soot[1]
  }
  assert.ok(last > 0.4 && last < 0.6, String(last))
  assert.ok(s.soot.every((v, i) => i === 1 || v === 0))
  const later = scarred(s, { time_s: 5000, temp_k: cold })
  assert.deepEqual(later.soot, s.soot)
  assert.equal(validScars(later, 5000), true)
  assert.equal(validScars(later, 4999), false)
})

test('a harder blow leaves larger marks, always on the side that struck', () => {
  let size = 0
  for (const speed of [6, 14, 30]) {
    const { marks } = strike(speed)
    assert.ok(marks.length > 0 && marks.length <= markLimit)
    assert.ok(marks[0].size_m > size)
    size = marks[0].size_m
  }
  const points = partsOf().flatMap((p) => p.points_m)
  const low = Math.min(...points.map((p) => p[1]))
  const [mark] = strike(6).marks
  assert.ok(Math.abs(mark.at_m[1] - low) < 1e-9)
  const nose = strike(20, { up: [-1, 0, 0] }).marks[0]
  assert.equal(nose.at_m[0], Math.max(...points.map((p) => p[0])))
  // Legs longer than the ship crumples keep the hull off the ground.
  assert.equal(strike(6, { support_m: 20 }), undefined)
  const kept = strike(6)
  assert.equal(
    scarred(kept, { time_s: 9, temp_k: cold, strike: { speed_m_s: 50, up: [0, 1, 0] } }).marks,
    kept.marks,
  )
})

test(
  'a ship that falls on land is marked, and a checkpoint keeps the marks',
  { timeout: 60000 },
  async () => {
    let t = await request({ kind: 'reset', setup: preset('landing') })
    assert.equal(t.scars, undefined)
    for (let i = 0; i < 4000 && !t.air.crashed && !t.air.landed; i++)
      t = await request({
        kind: 'pilot',
        dt: 0.25,
        throttle: 0,
        axes: [0, 0, 0],
        assist: true,
        samples: false,
      })
    assert.ok(t.air.crashed)
    assert.ok(t.scars.marks.length > 0)
    assert.ok(
      Math.min(
        ...Object.values(t.hardware)
          .filter((p) => p.limit_k)
          .map((p) => p.integrity),
      ) < 1,
    )
    const save = saveFrame(t)
    assert.ok(validSave(save))
    const again = await request({ kind: 'restore', save })
    assert.deepEqual(again.scars, t.scars)
    assert.equal(validSave({ ...save, scars: { ...t.scars, soot: [2] } }), false)
    assert.equal((await request({ kind: 'reset', setup: preset('landing') })).scars, undefined)
  },
)
