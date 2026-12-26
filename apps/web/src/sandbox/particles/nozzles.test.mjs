import assert from 'node:assert/strict'
import test from 'node:test'
import { Airflow } from './airflow.ts'
import { liftNozzles, liftRadius } from './nozzles.ts'

const hover = (height, wind = [0, 0, 0]) => {
  const air = new Airflow()
  const jets = liftNozzles().map(({ at, along, share }) => ({
    at, along, thrust_n: 118000 * share, speed_m_s: 11278, radius_m: liftRadius, ground_m: -height,
  }))
  air.update({ time_s: 0, origin_m: [0, 0, 0], wind_m_s: wind, gust_m_s: 0, density_kg_m3: 1.2, jets, movers: [] })
  return air
}

test('two pairs carry the whole lift, straight down without vanes', () => {
  const all = liftNozzles()
  assert.equal(all.length, 2)
  assert.equal(all.reduce((sum, n) => sum + n.share, 0), 1)
  assert.ok(all[0].at[0] > 2 && all[1].at[0] < -2)
  for (const n of all) assert.deepEqual(n.along.map((v) => v + 0), [0, -1, 0])
})

test('vanes turn the gas aft and left and keep its direction a unit', () => {
  for (const { along } of liftNozzles([0.3, 0.2])) {
    assert.ok(along[0] < 0 && along[1] < 0 && along[2] < 0)
    assert.ok(Math.abs(Math.hypot(...along) - 1) < 1e-12)
  }
})

test('a hover on the lift engines clears a blizzard off the ground below', () => {
  const air = hover(14, [14, 0, 5])
  for (const [x, z] of [[-18, 0], [18, 0], [0, 18], [0, -18]]) {
    const [u, , w] = air.at([x, -13, z])
    // Outward on every side, also against the wind.
    assert.ok(u * x + w * z > 0, `${x}, ${z}`)
  }
  assert.equal(hover(14).burning.length, 2)
  assert.ok(air.scours(air.burning[0], 8))
})
