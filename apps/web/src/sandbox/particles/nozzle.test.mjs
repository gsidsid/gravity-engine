import assert from 'node:assert/strict'
import test from 'node:test'
import { expand, mainEngine, prandtlMeyer } from './nozzle.ts'
import { airColumn } from './airflow.ts'
import { turbulence } from './turbulence.ts'

const at = (km, power = 1) => expand(mainEngine, power, airColumn(km * 1000).pressure_pa)
test('turning angle matches the tables for air at Mach 2', () => {
  assert.ok(Math.abs((prandtlMeyer(2, 1.4) * 180) / Math.PI - 26.38) < 0.02)
})
test('squeezed at the ground, matched on the way up, wide open in vacuum', () => {
  const low = at(0), high = at(300)
  assert.ok(low.ratio < 1 && low.settled < 1 && low.turn < 0.12 && low.free === 0, JSON.stringify(low))
  const matched = [...Array(200)].map((_, i) => at(i / 10)).find((g) => g.ratio >= 1)
  assert.ok(Math.abs(matched.settled - 1) < 0.02)
  assert.ok(high.free === 1 && high.turn > 1, JSON.stringify(high))
  for (let km = 1; km < 120; km++) assert.ok(at(km).settled >= at(km - 1).settled && at(km).free >= at(km - 1).free)
})
test('less throttle gives shorter cells and a thinner stream', () => {
  assert.ok(at(0, 0.4).cell < at(0, 1).cell && at(0, 0.4).settled < at(0, 1).settled)
  for (const v of Object.values(at(0, 0))) assert.ok(Number.isFinite(v))
})
test('turbulence repeats without a seam and fills its range', () => {
  const t0 = performance.now()
  const { size, data } = turbulence()
  console.log('made in', Math.round(performance.now() - t0), 'ms')
  const v = (x, y, z, c) => data[((z * size + y) * size + x) * 4 + c]
  for (let c = 0; c < 4; c++) {
    let seam = 0, inside = 0, sum = 0, low = 255, high = 0
    for (let y = 0; y < size; y++) for (let z = 0; z < size; z++) {
      seam += Math.abs(v(0, y, z, c) - v(size - 1, y, z, c))
      inside += Math.abs(v(20, y, z, c) - v(21, y, z, c))
      sum += v(20, y, z, c); low = Math.min(low, v(20, y, z, c)); high = Math.max(high, v(20, y, z, c))
    }
    assert.ok(seam < inside * 2.2, `channel ${c}: ${seam} against ${inside}`)
    assert.ok(Math.abs(sum / size ** 2 - 128) < 45 && high - low > 110, `channel ${c}: mean ${sum / size ** 2}, ${low} to ${high}`)
  }
})
