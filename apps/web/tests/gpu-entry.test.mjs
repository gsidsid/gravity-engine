import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { withGPU } from './gpu-fixture.mjs'
import { descent, initSync, skin } from '../src/pkg/gravity.js'
import { body } from '../src/sandbox/simulation/frames.ts'
import { skinOf } from '../src/sandbox/simulation/airframe.ts'

// Change the pose while travelling through the same air at 65 km. Compare
// the live shader with the independently solved physical skin patches.
function windward() {
  initSync({ module: readFileSync(new URL('../src/pkg/gravity_bg.wasm', import.meta.url)) })
  const h = Math.SQRT1_2
  const patches = [0, 2, 4, 9].map(i => skinOf()[i])
  const world = { theme: 'ice', seed: 7, port: false }
  const state = { position_m: [6436000,0,0], velocity_m_s: [0,6965,0], time_s: 0, fuel_kg: 2500 }
  return [[0,0,h,h],[0,0,0,1],[-h,0,0,h],[0,0,-h,h]].map(attitude_xyzw => {
    const axes = body({ attitude_xyzw })
    const air = JSON.parse(descent(JSON.stringify({
      state, world, dry_kg: 8900, shield_kg: 500, step_s: 0, throttle: 0, nose: axes.nose,
    })))
    const { fuel_kg, ...motion } = state
    const report = JSON.parse(skin(JSON.stringify({
      ...motion, world, step_s: 0, attitude_xyzw, omega_rad_s: [0,0,0], patches,
      backing_w_m2_k: 5, inner_k: [290,290,290,290],
    })))
    return {
      axes, v: air.environment.relative_air_m_s, ambient: air.environment.temperature_k,
      q: air.dynamic_pressure_pa, heat: air.heat_w, expected: report.skin.map(p => p.temp_k),
    }
  })
}

if (process.argv.includes('--gpu'))
  test('both entry shields respond to heat, preserve surface IDs and leave the pilot unobstructed', async () => {
    const cases = windward()
    const { rows, radiance, faces } = await withGPU(async cases =>
      (await import('/tests/gpu-entry-browser.mjs')).exercise(window.fixture, cases), cases)
    for (const [i, temperatures] of faces.entries()) {
      const expected = cases[i].expected
      assert.equal(temperatures.indexOf(Math.max(...temperatures)), i)
      for (const [j, k] of temperatures.entries())
        assert.ok(Math.abs(k - expected[j]) < 3, `pose ${i}, face ${j}: ${k} K, sensor ${expected[j]} K`)
    }
    assert.equal(rows.length,12)
    for (const r of rows) {
      assert.deepEqual(r.tags,[r.reveal ? r.kind === 3 ? 10 : 9 : 0])
      assert.ok(Number.isFinite(r.peak))
      if (r.kind === 7) assert.equal(r.peak > .1, Boolean(r.heat && r.reveal))
    }
    assert.equal(radiance[0],0)
    assert.ok(radiance[1] > 1)
  })
