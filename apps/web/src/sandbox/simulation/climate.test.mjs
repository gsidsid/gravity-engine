import assert from 'node:assert/strict'
import test from 'node:test'
import { airColours, hydrometeors } from './weather.ts'

const sand = [0.36, 0.245, 0.145]

test('the older worlds keep their rain, snow and sand', () => {
  assert.deepEqual(hydrometeors('dune', 300, 0, [16, 0, 0]), { rain: 0, snow: 0, drift: 0.5 })
  assert.equal(hydrometeors('ice', 250, 0, [10, 0, 0]).snow, 0.09)
  assert.equal(hydrometeors('meadow', 290, 0.5, [10, 0, 0]).rain, 0.5)
})

test('where the land decides, the theme changes nothing', () => {
  for (const local of [{ dust_kg_m3: 2e-6, lying: 0 }, { dust_kg_m3: 0, lying: 1 }, { dust_kg_m3: 0, lying: 0 }])
    for (const kelvin of [250, 300])
      assert.deepEqual(hydrometeors('ice', kelvin, 0.2, [14, 0, 0], local), hydrometeors('dune', kelvin, 0.2, [14, 0, 0], local))
  assert.ok(hydrometeors('dune', 250, 0, [14, 0, 0], { dust_kg_m3: 0, lying: 1 }).snow > 0.1)
  assert.equal(hydrometeors('ice', 285, 0, [14, 0, 0], { dust_kg_m3: 0, lying: 1 }).snow, 0)
})

test('the colour of the air turns smoothly from one climate to the next', () => {
  const look = (k) => {
    const c = airColours({ temperature_k: 250 + 60 * k, humidity: 1 - 0.8 * k, dust_kg_m3: 3e-6 * k ** 3, fog: (1 - k) ** 4 }, sand)
    return [...c.mist, ...c.sun, ...c.valley.slice(2)]
  }
  let last = look(0)
  for (let k = 0.005; k <= 1; k += 0.005) {
    const now = look(k)
    now.forEach((v, i) => assert.ok(v >= 0 && v <= 1 && Math.abs(v - last[i]) < 0.02, `${k} ${i}`))
    last = now
  }
  const cold = look(0), dusty = look(1)
  assert.ok(cold[2] > cold[0] && dusty[0] > dusty[2] + 0.2)
})
