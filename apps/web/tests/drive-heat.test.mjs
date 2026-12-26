import assert from 'node:assert/strict'
import test from 'node:test'
import { driveAt, driveHeat, registerDrive } from '../src/sandbox/vessel/driveHeat.ts'

test('a cold drive stays dark through long idle periods, including bad inputs', () => {
  const sample = driveHeat()
  assert.equal(sample(0, 0), 0)
  assert.equal(sample(100, 0), 0)
  assert.equal(sample(200, -1), 0)
  assert.equal(sample(300, Infinity), 0)
  assert.equal(sample(400, NaN), 0)
})

test('the liner responds to delivered power, keeps heat after cutoff and cools to black', () => {
  const heat = driveHeat()
  heat(0, 0)
  const low = heat(1, 0.08)
  assert.ok(low > 0 && low < 0.08)
  const hot = heat(4, 1)
  assert.ok(hot > 0.98 && hot <= 1)
  const after = heat(4.01, 0)
  assert.ok(after < hot && after > 0.95)
  const cooling = heat(6.65, 0)
  assert.ok(Math.abs(cooling - hot / Math.E) < 1e-10)
  const relight = heat(6.7, 1)
  assert.ok(relight > cooling)
  assert.equal(heat(36.7, 0), 0)
})

test('pause, service time, replay, new flight and invalid clock have separate behavior', () => {
  const heat = driveHeat()
  heat(7, 1)
  const hot = heat(8, 1)
  assert.equal(heat(8, 0), hot)
  const service = heat(8 + 0.4, 0)
  assert.ok(service > 0 && service < hot)
  assert.equal(heat(1, 1), 0)
  assert.ok(heat(2, 1) > 0)
  heat.reset()
  assert.equal(heat(2, 0), 0)
  assert.ok(heat(3, 1) > 0)
  assert.equal(heat(NaN, 1), 0)
  assert.equal(heat(4, 0), 0)
})

test('absolute clocks integrate consistently at 24, 60 and 120 Hz, independently for each ship', () => {
  const run = (rate) => {
    const heat = driveHeat()
    heat(0, 0)
    for (let i = 1; i <= 3 * rate; ++i) heat(i / rate, i <= rate ? 2 : 0.14)
    return heat(4, 0)
  }
  const expected = run(1)
  for (const rate of [24, 60, 120]) assert.ok(Math.abs(run(rate) - expected) < 1e-10)
  const cold = driveHeat(),
    hot = driveHeat()
  cold(0, 0)
  hot(0, 0)
  assert.equal(cold(2, 0), 0)
  assert.ok(hot(2, 1) > 0.94)
})

test('late solver samples affect only the registered craft and stop on root disposal', () => {
  const root = () => {
    const callbacks = []
    return {
      onDisposeObservable: { addOnce: (callback) => callbacks.push(callback) },
      dispose: () => callbacks.forEach((callback) => callback()),
    }
  }
  const a = root(),
    b = root(),
    calls = []
  driveAt(a, 6, 0.5, 0)
  registerDrive(a, (...values) => calls.push(['a', ...values]))
  registerDrive(b, (...values) => calls.push(['b', ...values]))
  driveAt(a, 7, 0.5, 0.19)
  driveAt(b, 9, 2, 1.5)
  driveAt(a, 8, 0.0005, 0.16)
  a.dispose()
  driveAt(a, 9, 1, 1)
  driveAt(b, NaN, Infinity, -1)
  assert.deepEqual(calls, [
    ['a', 7, 0.5, 0.19],
    ['b', 9, 1, 1],
    ['a', 8, 0, 0.16],
    ['b', 0, 0, 0],
  ])
})
