import assert from 'node:assert/strict'
import test from 'node:test'
import { columns, freeze, rows, span } from './rime.ts'
import { beadField } from './water.ts'
import { glazing } from './weather.ts'

function grown() {
  const work = freeze()
  for (;;) {
    const step = work.next()
    if (step.done) return step.value
  }
}
const rime = grown()
const share = (frost, x0, x1, y0, y1) => {
  let ice = 0
  let all = 0
  for (let x = x0; x < x1; x += 0.004)
    for (let y = y0; y < y1; y += 0.007) {
      all++
      if (rime.at(x, y) < frost) ice++
    }
  return ice / all
}

test('frost creeps in from the seals and leaves the heated middle clear', () => {
  assert.equal(share(0.001, 0, 1, 0.08, 0.71), 0)
  let last = 0
  for (const frost of [0.2, 0.5, 1]) {
    const now = share(frost, 0, 1, 0.08, 0.71)
    assert.ok(now > last)
    last = now
  }
  assert.ok(last > 0.5 && last < 0.7)
  assert.ok(share(0.4, 0.3, 0.7, 0.076, 0.1) > 0.3)
  assert.ok(share(0.4, 0.42, 0.58, 0.25, 0.5) < 0.02)
  assert.ok(share(1, 0.42, 0.58, 0.25, 0.5) < 0.1)
})

test('the map is the same each time, is not mirrored and does not repeat', () => {
  assert.deepEqual(grown().texels, rime.texels)
  const alike = (dx, mirrored) => {
    let xy = 0
    let xx = 0
    let yy = 0
    for (let y = 45; y < 385; y += 3)
      for (let x = 0; x < columns - dx; x += 3) {
        const from = mirrored ? columns - 1 - x : x + dx
        const a = rime.texels[(x + y * columns) * 4 + 1] - 128
        const b = rime.texels[(from + y * columns) * 4 + 1] - 128
        xy += a * b
        xx += a * a
        yy += b * b
      }
    return xy / Math.sqrt(xx * yy)
  }
  assert.ok(alike(1, false) > 0.6)
  assert.ok(Math.abs(alike(0, true)) < 0.2)
  for (let shift = 60; shift < 700; shift += 10) assert.ok(Math.abs(alike(shift, false)) < 0.25)
  assert.equal(rime.texels.length, columns * rows * 4)
  assert.ok(rime.at(0.5, 0.4) <= span)
})

function tick(time, kelvin, weather = {}) {
  return {
    setup: { mission: 'test', seed: 1 },
    pose: { attitude_xyzw: [0, 0, 0, 1] },
    craft: { state: { time_s: time, position_m: [6.4e6, 0, 0], velocity_m_s: [0, 0, 0] } },
    air: {
      airspeed_m_s: 40,
      thermal: { skin_k: kelvin },
      environment: { temperature_k: kelvin, humidity: 0.95, rain_mm_h: 0, snow_mm_h: 0, relative_air_m_s: [40, 0, 0], ...weather },
    },
  }
}
/** Holds one weather and returns the last state of the glass and all meltwater. */
function hold(model, from, seconds, kelvin, weather) {
  let frame
  let melt = 0
  for (let t = from; t <= from + seconds; t++) {
    frame = model.sample(tick(t, kelvin, weather)).frame
    melt += frame.melt
  }
  return { ...frame, melt }
}

test('ice needs cold and moisture, and melts into water', () => {
  assert.ok(hold(glazing(), 0, 300, 255, { humidity: 0.2 }).frost < 0.001)
  assert.ok(hold(glazing(), 0, 300, 290, { humidity: 1 }).frost < 0.001)
  const model = glazing()
  const cold = hold(model, 0, 300, 255, { humidity: 1, snow_mm_h: 3 })
  assert.ok(cold.frost > 0.5)
  assert.equal(cold.melt, 0)
  assert.ok(cold.thaw < 0.01)
  const warm = hold(model, 301, 200, 285)
  assert.ok(warm.frost < 0.05)
  assert.ok(warm.melt > 0.4)
  assert.ok(warm.thaw > 0.9)
})

test('meltwater starts as beads along the retreating ice', () => {
  const water = beadField()
  const state = { rain: 0, wet: 0.2, speed: 0, slip: 0, up: 0, flow: 0, bank: 0, evaporation: 0, frost: 0.5, melt: 0.01 }
  water.advance(state, 1 / 60, false, rime.at)
  assert.ok(water.beads.length > 5)
  for (const bead of water.beads) assert.ok(Math.abs(rime.at(bead.x / 1280, bead.y / 720) - 0.5) < 0.2)
})
