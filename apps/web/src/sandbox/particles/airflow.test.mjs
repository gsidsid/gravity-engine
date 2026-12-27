import assert from 'node:assert/strict'
import test from 'node:test'
import { Airflow, airColumn } from './airflow.ts'

const calm = {
  time_s: 0, origin_m: [0, 0, 0], wind_m_s: [0, 0, 0], gust_m_s: 0, density_kg_m3: 1.2, jets: [], movers: [],
}
const burn = { at: [0, 20, 0], along: [0, -1, 0], thrust_n: 200000, speed_m_s: 4511, radius_m: 1.7, ground_m: 0 }
const speed = (v) => Math.hypot(v[0], v[1], v[2])

test('still air stays still and wind passes through', () => {
  const air = new Airflow()
  air.update(calm)
  assert.deepEqual(air.at([3, 2, 1]), [0, 0, 0, 0])
  air.update({ ...calm, wind_m_s: [12, 0, -5] })
  assert.deepEqual(air.at([300, 2, 1]), [12, 0, -5, 0])
})

test('a free jet keeps the momentum of its thrust', () => {
  const air = new Airflow()
  air.update({ ...calm, jets: [{ ...burn, along: [1, 0, 0] }] })
  for (const x of [60, 150, 400]) {
    let sum = 0
    const step = 0.004 * x
    for (let r = step / 2; r < x; r += step) sum += 1.2 * air.at([x, 20 + r, 0])[0] ** 2 * 2 * Math.PI * r * step
    assert.ok(Math.abs(sum / 200000 - 1) < 0.08, `${x} m: ${sum}`)
  }
})

test('exhaust overrules a blizzard near the ship and yields far away', () => {
  const air = new Airflow()
  air.update({ ...calm, wind_m_s: [30, 0, 0], jets: [burn] })
  const under = air.at([0, 8, 0]), beside = air.at([-15, 0.5, 0]), far = air.at([-900, 0.5, 0])
  assert.ok(under[1] < -150 && under[3] > 0.9)
  assert.ok(beside[0] < 0, 'blows against the wind')
  assert.ok(Math.abs(far[0] - 30) < 3 && far[3] < 0.1)
})

test('lower and harder means more wind on the ground', () => {
  const at = (height, thrust) => {
    const air = new Airflow()
    air.update({ ...calm, jets: [{ ...burn, at: [0, height, 0], thrust_n: thrust }] })
    // Far out only the thrust matters, so take the strongest spot on the ground.
    return Math.max(...Array.from({ length: 200 }, (_, i) => speed(air.at([i + 0.5, 0.3, 0]))))
  }
  assert.ok(at(12, 2e5) > at(40, 2e5) && at(40, 2e5) > at(160, 2e5))
  assert.ok(at(20, 2e5) > at(20, 5e4))
})

test('two jets side by side blow with the momentum of both', () => {
  const air = new Airflow(), two = { ...burn, thrust_n: burn.thrust_n / 2 }
  for (const p of [[25, 0.5, 0], [0, 4, 60], [0, burn.at[1] - 8, 0]]) {
    air.update({ ...calm, jets: [burn] })
    const one = speed(air.at(p))
    air.update({ ...calm, jets: [two, two] })
    assert.ok(Math.abs(speed(air.at(p)) - one) < 0.02 * one, `${speed(air.at(p))} against ${one}`)
  }
  air.update({ ...calm, jets: [burn] })
  const alone = air.peak
  air.update({ ...calm, jets: [two, two] })
  assert.ok(Math.abs(air.peak - alone) < 0.01 * alone)
})

test('no air, no wind from exhaust; sideways exhaust misses the ground', () => {
  const air = new Airflow()
  air.update({ ...calm, density_kg_m3: 0, jets: [burn] })
  assert.equal(speed(air.at([0, 10, 0])), 0)
  air.update({ ...calm, jets: [{ ...burn, along: [1, 0, 0] }] })
  assert.ok(speed(air.at([-20, 0.2, 0])) < 0.1)
})

const pass = (air, from, to, seek = false) => {
  for (let t = from; t <= to + 1e-9; t += 0.05)
    air.update({
      ...calm, time_s: t, origin_m: [200 * t, 15, 0],
      movers: [{ id: 'a', at: [0, 0, 0], velocity_m_s: [200, 0, 0], weight_n: 137000, span_m: 12, drag_m2: 9 }],
    })
}
test('a fast pass leaves a wake that fades, and a seek clears it', () => {
  const air = new Airflow()
  pass(air, 0, 2)
  const near = air.at([-60, -4, 0]), old = air.at([-380, -4, 0])
  assert.ok(near[0] > 1 && near[1] < -0.3, String(near))
  assert.ok(speed(near) > speed(old))
  assert.ok(speed(air.at([-60, 0, 120])) < 0.05)
  air.update({ ...calm, time_s: 900 })
  assert.equal(speed(air.at([-60, -4, 0])), 0)
})

test('the column matches the flight model at its knots and ends in vacuum', () => {
  assert.ok(Math.abs(airColumn(0).pressure_pa - 100840) < 50)
  assert.ok(Math.abs(airColumn(10000).density_kg_m3 - 0.414) < 1e-9)
  assert.equal(airColumn(130000).pressure_pa, 0)
})

test('the scoured patch ends where the wash drops to the given speed', () => {
  const air = new Airflow()
  air.update({ ...calm, jets: [burn] })
  const { center, radius_m } = air.scours(air.burning[0], 10)
  assert.deepEqual(center, [0, 0, 0])
  assert.ok(Math.abs(speed(air.at([radius_m, 0, 0])) - 10) < 0.3, String(radius_m))
  air.update({ ...calm, jets: [{ ...burn, at: [0, 900, 0] }] })
  assert.equal(air.scours(air.burning[0], 10), undefined)
})

test('peak is never below the wash found on the ground, and close to it', () => {
  const air = new Airflow()
  for (const height of [12, 30, 80]) {
    air.update({ ...calm, jets: [{ ...burn, at: [0, height, 0] }] })
    let most = 0
    for (let r = 0.5; r < 6 * height; r += 0.5) most = Math.max(most, speed(air.at([r, 0, 0])))
    assert.ok(air.peak >= most && air.peak < most * 1.35, `${height} m: ${air.peak} against ${most}`)
  }
  air.update({ ...calm, wind_m_s: [3, 0, 4], gust_m_s: 2 })
  assert.equal(air.peak, 7)
})

test('in vacuum the air stays at rest, and exhaust presses on the ground below', () => {
  const air = new Airflow(), jet = { ...burn, at: [0, 25, 0], thrust_n: 45000 }
  air.update({ ...calm, density_kg_m3: 0, jets: [jet] })
  assert.deepEqual(air.at([3, 1, 0]), [0, 0, 0, 0])
  assert.equal(air.scours(jet, 10), undefined)
  const near = air.presses(air.burning[0], 4), far = air.presses({ ...jet, at: [0, 60, 0] }, 4)
  assert.ok(near.most_pa > far.most_pa && near.radius_m > 20, JSON.stringify([near, far]))
  // All of the thrust arrives on a flat ground, less what flies off sideways.
  let sum = 0
  for (let r = 0.05; r < 2500; r += 0.1) sum += near.most_pa * (1 + (r / 25) ** 2) ** (-13 / 2) * 2 * Math.PI * r * 0.1
  assert.ok(sum / 45000 > 0.85 && sum / 45000 < 1, String(sum))
  assert.equal(air.presses({ ...jet, at: [0, 5000, 0] }, 4), undefined)
})
test('on a slope the wash runs along the ground, most of it downhill', () => {
  // The ground falls by 0.5 m for each metre east.
  const long = Math.hypot(0.5, 1), normal = [0.5 / long, 1 / long, 0], air = new Airflow()
  air.update({ ...calm, jets: [{ ...burn, normal }] })
  const ground = (x) => [x, -0.5 * x + 0.3, 0]
  const down = air.at(ground(24)), up = air.at(ground(-24))
  for (const v of [down, up]) assert.ok(Math.abs(v[0] * normal[0] + v[1] * normal[1]) < 0.02 * Math.hypot(...v.slice(0, 3)), `parallel: ${v}`)
  assert.ok(down[0] > 0 && down[1] < 0 && up[0] < 0 && up[1] > 0)
  assert.ok(down[0] > -1.5 * up[0], `${down[0]} against ${up[0]}`)
})
