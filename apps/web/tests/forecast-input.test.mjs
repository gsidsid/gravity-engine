import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { descent, initSync } from '../src/pkg/gravity.js'
import { inertia, partsOf } from '../src/sandbox/simulation/airframe.ts'
import { descentInput, partsText } from '../src/sandbox/simulation/forecastInput.ts'
import { resolveHull } from '../src/sandbox/vessel/shape.ts'

initSync({ module: readFileSync(new URL('../src/pkg/gravity_bg.wasm', import.meta.url)) })

const request = {
  drive: 'kestrel',
  state: { position_m: [6371700, 0, 0], velocity_m_s: [80, 460, 0], fuel_kg: 3100, time_s: 0 },
  dry_kg: 8900, shield_kg: 0, step_s: 1 / 60, throttle: 0, nose: [1, 0, 0],
}
const controls = {
  attitude_xyzw: [0, 0, 0, 1], omega_rad_s: [0, .01, 0], stick: [0, 0, 0],
  inertia_kg_m2: inertia(12000), lost: [], flaps_rad: undefined,
}

test('a sensor-only read has no airframe, even with a custom hull', () => {
  const sensor = { ...request, step_s: 0 }
  assert.equal(descentInput(sensor, undefined, resolveHull({ span: 16 })), JSON.stringify(sensor))
})

test('live and forecast descent preserve the WASM result through changes of hull, controls and damage', () => {
  const custom = resolveHull({ span: 16, wingSweep: .2 })
  assert.notEqual(partsText(custom), partsText())
  let step = request
  for (const hull of [undefined, custom, custom, undefined]) {
    const moving = {
      ...controls, stick: [.15, .2, -.04], flaps_rad: [.2, -.1, .02, .05], lost: [3],
    }
    for (const rig of [controls, moving, controls]) {
      const { flaps_rad, ...other } = rig
      const old = JSON.stringify({ ...step, airframe: { ...other, parts: partsOf(hull), flaps_rad } })
      const current = descentInput(step, rig, hull)
      assert.deepEqual(JSON.parse(current), JSON.parse(old))
      const result = descent(current)
      assert.equal(result, descent(old))
      const { state, thermal } = JSON.parse(result)
      assert.ok(state.time_s > step.state.time_s)
      step = { ...step, state, thermal }
    }
  }
})
