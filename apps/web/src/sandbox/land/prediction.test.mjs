import assert from 'node:assert/strict'
import test from 'node:test'
import { goTo, RADIUS, spin } from '../simulation/body.ts'
import { add, cross, scale } from '../simulation/frames.ts'
import { directionOn, offsetOn, vectorOn } from '../simulation/stations.ts'
import { approach, canReplace, chartVelocity, nextSurvey, priority, surveyMotion, surveyTurn } from './prediction.ts'

test('both the current chart and its successor follow ground travel, including at the pole', () => {
  try {
    for (const globe of [true, undefined]) {
      goTo({ globe })
      for (const home of [undefined, [89995000, -98000000]]) {
        const next = home ? [89995000, 72000000] : [0, 500000]
        const time_s = 9803.2,
          c = Math.cos(spin * time_s),
          s = Math.sin(spin * time_s)
        const turn = ([x, y, z]) => [c * x - s * y, c * y + s * x, z]
        const position_m = turn(scale(directionOn(home, 8950, 815), RADIUS + 3150))
        const still = cross([0, 0, spin], position_m)
        const state = { time_s, position_m, velocity_m_s: still, fuel_kg: 0 }
        for (const place of [home, next]) {
          assert.ok(chartVelocity(place, state).every((v) => Math.abs(v) < 1e-9))
        }
        state.velocity_m_s = add(still, turn(vectorOn(home, [700, -350, 116])))
        // Independently sample the actual chart on either side of this instant.
        function sample(place, dt) {
          const p = add(position_m, scale(state.velocity_m_s, dt))
          const [x, z] = offsetOn(place, { position_m: p, time_s: time_s + dt })
          return [x, Math.hypot(...p), z]
        }
        for (const place of [home, next]) {
          const dt = 0.001,
            before = sample(place, -dt),
            after = sample(place, dt)
          const measured = after.map((v, i) => (v - before[i]) / (2 * dt))
          for (const [i, v] of chartVelocity(place, state).entries()) {
            assert.ok(Math.abs(measured[i] - v) < 0.00001)
          }
        }
      }
    }
  } finally {
    goTo()
  }
})

test('camera turns reverse the priority of distant siblings but keep the family at the eye first', () => {
  const eye = { x: 500, y: 600, z: 500 }
  const east = { x: 1, y: 0, z: 0 },
    west = { x: -1, y: 0, z: 0 }
  const at = (x, gaze) => priority({ x, z: 0, size: 1000 }, eye, 0.6, gaze)
  assert.ok(at(-1, east) > at(1, east))
  assert.ok(at(-1, west) < at(1, west))
  for (const gaze of [east, west, undefined]) assert.equal(at(0, gaze), 0.6)
  assert.equal(at(1, { x: 0, y: -1, z: 0 }), at(-1, undefined))
})

test('look ahead continuously across high-speed passes, stop at a finite distance and react to reversal', () => {
  const eye = { x: 0, y: 40, z: 0 }
  const along = (x) => approach(eye, { x, y: 0, z: 0 })
  assert.equal(along(0), undefined)
  assert.equal(along(Infinity), undefined)
  const square = (x) => ({ x, z: 0, size: 500, low: 30, high: 80 })
  const ahead = along(5000)
  // In and out again before even the first old 2 s sample.
  assert.equal(ahead(square(3), 250), 0.25)
  assert.equal(ahead(square(-3), 250), Infinity)
  assert.equal(along(-5000)(square(3), 250), Infinity)
  assert.equal(along(-5000)(square(-3), 250), 0.15)
  assert.equal(ahead(square(25), 250), Infinity)
  assert.equal(along(50)(square(3), 250), Infinity)
  assert.equal(ahead({ ...square(3), z: 1 }, 250), Infinity)
})

test('a descent requests terrain under the approach and stops at the projected landing', () => {
  const block = { x: 0, z: 0, size: 512, low: 1800, high: 2000 }
  const eye = { x: 120, y: 6000, z: 120 }
  const rate = (x, y) => approach(eye, { x, y, z: 0 }, 2000)
  assert.equal(rate(0, -400)(block, 600), 8.5)
  assert.equal(rate(0, 400)(block, 600), Infinity)
  assert.equal(rate(400, -400)({ ...block, x: 8 }, 600) < 10, true)
  assert.equal(rate(400, -400)({ ...block, x: 12, low: -1000, high: -100 }, 600), Infinity)
})

test('a swept block crossing is never scheduled later than the sampled point of entry', () => {
  let hits = 0
  for (let i = 1; i <= 50; i++) {
    const eye = { x: -800, y: 4500, z: 130 }
    const v = { x: 550 * Math.sin(i), y: -325, z: 550 * Math.cos(i) }
    const when = approach(eye, v)
    for (let x = -6; x <= 6; x++)
      for (let z = -6; z <= 6; z++) {
        const block = { x, z, size: 1024, low: 200, high: 1800 }
        const radius = 1.9 * block.size
        const predicted = when(block, radius)
        for (let t = 0; t < 13.5; t += 0.25) {
          const gap = (q, lo, hi) => Math.max(lo - q, q - hi, 0)
          const d = Math.hypot(
            gap(eye.x + t * v.x, x * 1024, (x + 1) * 1024),
            gap(eye.y + t * v.y, 200, 1800),
            gap(eye.z + t * v.z, z * 1024, (z + 1) * 1024),
          )
          if (d > radius) continue
          assert.ok(predicted <= t + 1e-6)
          hits++
          break
        }
      }
  }
  assert.ok(hits > 1000)
})

test('handoff requires full coverage and sharp ground here, including over a different landscape', () => {
  const old = { shown: 320, covered: true, focused: true, settled: true }
  assert.equal(canReplace(undefined, old), false)
  assert.equal(canReplace({ ...old, covered: false }, old), false)
  assert.equal(canReplace({ ...old, focused: false, shown: 500 }, old), false)
  assert.equal(canReplace({ ...old, shown: 180, settled: false }, old), false)
  assert.ok(canReplace({ ...old, shown: 300, settled: false }, old))
  assert.ok(canReplace({ ...old, shown: 180 }, old))
})

test('fast chart changes get a bounded lead and catch-up does not request a duplicate survey', () => {
  const middle = [0, 0]
  assert.equal(nextSurvey(middle, 500, 0, [125, 0, 0], false), undefined)
  const at = nextSurvey(middle, 2100, 0, [1250, -20, 0], true)
  assert.ok(at[0] > 5000 && at[0] < 5200 && at[1] === 0)
  assert.equal(nextSurvey(at, 2100, 0, [1250, 0, 0], false), undefined)
  assert.ok(nextSurvey(at, 2100, 0, [-1250, 0, 0], false)[0] < 0)
  assert.deepEqual(nextSurvey(middle, 20000, 0, [850, 0, 0], true), [20480, 0])
})

test('survey lead accounts for early high-speed passage, landing and ascent',()=>{
  const xy=[0,0]
  assert.deepEqual(nextSurvey(xy,0,0,[535,0,0],false,440),[2944,0])
  assert.equal(nextSurvey(xy,0,0,[535,-500,0],false,120),undefined)
  assert.deepEqual(nextSurvey(xy,2100,0,[535,-500,0],false,120),[2304,0])
  assert.equal(nextSurvey(xy,2100,0,[535,1400,0],false,14500),undefined)
  assert.ok(nextSurvey(xy,2100,0,[535,1400,0],true,14500))
})

test('a port survey follows the ship across its wider region and stops at the chart edge', () => {
  const reach = 131_072
  const next = (east, south, x, z) => nextSurvey([0, 0], east, south, [x, 0, z], true, undefined, reach)
  assert.deepEqual(next(74_000, -70_000, 850, 0), [77_056, -70_016])
  assert.deepEqual(next(-131_000, 131_000, -850, 850), [-reach, reach])
})

test('a paused F1 pilot stays on the port survey until flight begins, even during warmup', () => {
  const moving = surveyMotion()
  const middle = [0, 0]
  const f1 = [838, -2115]
  const velocity = [94, -5, 0]
  assert.ok(nextSurvey(middle, ...f1, velocity, false))
  for (let i = 0; i < 1200; i++) assert.equal(moving(middle, ...f1, velocity, 0), false)
  assert.ok(moving(middle, ...f1, velocity, 0.01))
  assert.equal(moving(middle, ...f1, [0, 0, 0], 0.02), false)
  assert.ok(moving(middle, f1[0] + 1, f1[1], velocity, 0.02))
  assert.ok(moving(middle, 4096, 0, [0, 0, 0], 0.02))
  assert.ok(moving(middle, 4096, 0, [0, 0, 0], 0.02))
})

test('an early fast pass gets its full lead on the first moving sample and on reversal', () => {
  for (const speed of [535, 1605, 2140]) {
    const moving = surveyMotion()
    const middle = [0, 0]
    const forecast = (x, v, time) => moving(middle, x, 0, [v, 0, 0], time) &&
      nextSurvey(middle, x, 0, [v, 0, 0], false)
    assert.equal(forecast(0, speed, 0), false)
    assert.ok(forecast(speed / 60, speed, 1 / 60)[0] >= 2944)
    assert.ok(forecast(0, -speed, 2 / 60)[0] <= -2944)
  }
})

test('high speed curves steer the existing survey lead without changing launch or landing rules', () => {
  const at = (speed, rate, changing = false) =>
    nextSurvey([0, 0], 0, 0, [speed, 0, 0], changing, 300, 20480, rate)
  for (const speed of [94, 535, 999.999]) assert.deepEqual(at(speed, 0.4), at(speed, 0))
  for (const invalid of [1, -1, Infinity, NaN]) assert.deepEqual(at(2140, invalid), at(2140, 0))
  assert.deepEqual(at(2140, 0.4, true), at(2140, 0))
  assert.deepEqual(at(1000, 0.9), [2304, 1920]) // 0.7 radian bound
  assert.deepEqual(at(1000, -0.9), [2304, -1920])
  assert.deepEqual(at(2140, 0.4), [2944, 768])
  const near = [1000, -500, 0]
  assert.equal(nextSurvey([0, 0], 0, 0, near, false, 120, 20480, 0.6), undefined)
  assert.deepEqual(nextSurvey([0, 0], 2100, 0, near, false, 120, 20480, 0.6), [2432, 0])
  assert.deepEqual(nextSurvey([0, 0], 20000, 20000, [2140, 0, 0], false, 180, 20480, 0.5), [20480, 20480])
  assert.equal(nextSurvey([2944, 0], 2000, 0, [2140, 0, 0], false, 180, 20480, 0.5), undefined)
})

test('turn history uses simulation seconds and resets across chart, speed, clock and heading jumps', () => {
  const velocity = (a, speed = 2140) => [speed * Math.cos(a), -400, speed * Math.sin(a)]
  const turn = surveyTurn()
  for (let i = 0; i <= 200; i++) {
    const t = i / 200, rate = turn(velocity(3 + 0.4 * t), t)
    if (i < 16) assert.equal(rate, 0)
    else assert.ok(Math.abs(rate - 0.4) < 1e-9)
  }
  assert.equal(turn(velocity(3.39), 1.025), 0)
  assert.ok(turn(velocity(3.35), 1.125) < 0)
  assert.equal(turn(velocity(3.35), 1.15), 0)
  for (const interruption of [
    [velocity(0.1), 0.2, true], [velocity(0.1), 0.1], [velocity(0.1), 0.05],
    [velocity(0.1), 0.7], [velocity(0.1), NaN], [velocity(Math.PI), 0.2],
    [velocity(0.1, 535), 0.2], [[Infinity, 0, 0], 0.2],
  ]) {
    const observe = surveyTurn()
    assert.equal(observe(velocity(0), 0), 0)
    assert.ok(observe(velocity(0.04), 0.1) > 0)
    assert.equal(observe(...interruption), 0)
  }
})

test('a 4× powered descent acquires the landing footprint while the eye is still in orbit', () => {
  const eye = { x: 130, y: 46200, z: -4940 }
  const under = { x: 0, z: 0, size: 1024, low: 180, high: 200 }
  const inbound = approach(eye, { x: 0, y: -2120, z: 240 }, 200)
  const arrival = inbound(under, 1.9 * under.size)
  assert.ok(arrival > 20 && arrival < 21)
  assert.equal(inbound({ ...under, z: -12 }, 1.9 * under.size), Infinity)
  assert.equal(approach(eye, { x: 0, y: 2120, z: -240 }, 200)(under, 1950), Infinity)
})

test('do not rebuild the landing survey while still catching its projected centre', () => {
  const middle = [384,-5120]
  // F1, about four seconds into its 535 m/s turn. The pilot is inside
  // the previously forecast strip, still going towards its centre.
  assert.equal(nextSurvey(middle,312,-4020,[-145,17,-510],false,770), undefined)
  assert.ok(nextSurvey(middle,312,-4020,[145,17,510],false,770))
  assert.ok(nextSurvey(middle,312,-4020,[-145,17,-510],true,770))
  assert.ok(nextSurvey(middle,-316,-5320,[-230,32,-477],false,770))
})
