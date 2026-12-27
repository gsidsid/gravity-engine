import test from 'node:test'
import assert from 'node:assert/strict'
import { bough, leafHalf, leeway, pace, pushed, sag, sags, stem, washHeight } from './sway.ts'
import { Airflow } from '../particles/airflow.ts'

const air = 1.2
test('leaves move first, then boughs, then the stem', () => {
  for (const v of [2, 5, 10, 20, 35]) {
    const [leaf, branch, trunk] = [leafHalf, bough.half, stem.half].map((h) => pushed(v, air, h))
    assert.ok(leaf > branch && branch > trunk && leaf < 1)
  }
})
test('a breeze hardly leans a tree, and a gale does so plainly but not flat', () => {
  assert.ok(stem.most * pushed(4, air, stem.half) < 0.01)
  const gale = stem.most * pushed(27, air, stem.half)
  assert.ok(gale > 0.07 && gale < 0.15)
})
test('thin air pushes less, and none not at all', () => {
  assert.ok(pushed(27, 0.02, stem.half) < 0.03)
  assert.equal(pushed(27, 0, stem.half), 0)
})
test('a tall tree swings in seconds and a sapling faster', () => {
  const seconds = (h) => (2 * Math.PI) / pace(h)
  assert.ok(seconds(25) > 3 && seconds(25) < 6)
  assert.ok(seconds(2) < 1.5)
})
test('snow bends long boughs of a tree, and does not press wide small plants flat', () => {
  assert.ok(sags(0.35) > 0.05 && sags(0.1) < 0.01)
  assert.ok(sags(1.2) <= sag.most)
})
test('a hovering craft moves mature trees through the low wall jet, even in still air', () => {
  const air = new Airflow(), tall = 16
  const jet = { at: [-7, 25, 0], along: [0, -1, 0], thrust_n: 4e5, speed_m_s: 2000, radius_m: 0.5, ground_m: 0 }
  const state = { time_s: 1, origin_m: [0, 0, 0], wind_m_s: [0, 0, 0], gust_m_s: 0, density_kg_m3: 1.2, jets: [jet], movers: [] }
  air.update(state)
  assert.equal(washHeight(0.8), 0.2)
  assert.equal(air.at([0, 0.25 * tall, 0])[0], 0)
  assert.ok(air.at([0, washHeight(tall), 0])[0] > 15)
  const { top } = leeway(air, [0, 0, 0], tall)
  assert.ok(top > 0.05 && top < leeway(air, [0, 0, 0], 5).top)
  air.update({ ...state, density_kg_m3: 0 })
  assert.deepEqual(leeway(air, [0, 0, 0], tall), { top: 0, side: 0 })
})
test('the culling envelope includes both horizontal components of a moving gust', () => {
  const air = new Airflow(), rho = 1.2
  for (let i = 0; i < 50; i++) {
    air.update({ time_s: i * 0.1, origin_m: [0, 0, 0], wind_m_s: [3, 0, -4], gust_m_s: 12, density_kg_m3: rho, jets: [], movers: [] })
    const { top, side } = leeway(air, [0, 0, 0], 16)
    for (let k = -50; k <= 50; k++) {
      const [x, , z] = air.at([k * 5, 9.6, i * 7]), v = Math.hypot(x, z)
      assert.ok(top >= stem.most * Math.hypot(1.46, 0.24) * pushed(v, rho, stem.half))
      assert.ok(side >= Math.hypot(bough.most + 0.225, 0.19) * pushed(v, rho, bough.half))
    }
  }
})
test('leaves that are left out of the picture are out of reach of the wind too', () => {
  const air = new Airflow(),
    state = { time_s: 1, origin_m: [0, 0, 0], gust_m_s: 0, density_kg_m3: 1.2, jets: [], movers: [] }
  air.update({ ...state, wind_m_s: [0, 0, 0] })
  assert.deepEqual(leeway(air, [0, 0, 0], 25), { top: 0, side: 0 })
  air.update({ ...state, wind_m_s: [27, 0, 0], gust_m_s: 5 })
  const { top, side } = leeway(air, [0, 0, 0], 25)
  // Observed at the top of a tall tree in such a gale, and at the end of a bough.
  assert.ok(top * 25 > 3.9 && side * 0.4 * 25 > 2.6)
  const jet = { at: [0, 30, 0], along: [0, -1, 0], thrust_n: 4e5, speed_m_s: 2000, radius_m: 0.5, ground_m: 0 }
  air.update({ ...state, wind_m_s: [27, 0, 0], gust_m_s: 5, jets: [jet] })
  assert.ok(leeway(air, [25, 0, 0], 25).top > top)
})
