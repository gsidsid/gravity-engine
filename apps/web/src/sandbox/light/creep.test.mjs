// node --test src/sandbox/light/creep.test.mjs
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cells, cell_m, Creep, driftFade, gusty, highest_m, lay, liftsSand, liftsSnow, repeat_m, stillGround, stirs } from './creep.ts'

test('windblown grains fade before the height field switches off, through both climbs and descents', () => {
  assert.equal(driftFade(-2), 0)
  assert.equal(driftFade(220), 0)
  assert.equal(driftFade(highest_m), 1)
  assert.equal(driftFade(highest_m + 120), 1)
  assert.ok(driftFade(highest_m - 1) > .999)
  for (let h = 0; h < highest_m; h++) {
    const step = driftFade(h + 1) - driftFade(h)
    assert.ok(step >= 0 && step < .01)
  }
})

test('wet snow needs far more wind than cold dry snow', () => {
  assert.ok(liftsSnow(260) > 5 && liftsSnow(260) < 8)
  assert.ok(liftsSnow(275) > liftsSnow(260) + 4)
})

const land = (snow, height = (x, z) => 0.1 * x - 0.05 * z) => ({
  height,
  loose: (_x, _z, into) => ((into.snow = snow), (into.sand = 0)),
})

test('the map follows the craft and keeps every height in its place', () => {
  const creep = new Creep(),
    key = {}
  creep.update(1000, -500, land(1), key, 0)
  assert.ok(creep.ready)
  const right = () => {
    const [i, j] = creep.corner
    for (const n of [0, 95, 4700, cells * cells - 1]) {
      const x = (i + (n % cells)) * cell_m,
        z = (j + Math.floor(n / cells)) * cell_m
      assert.ok(Math.abs(creep.map[4 * n] + creep.base - (0.1 * x - 0.05 * z)) < 1e-3)
      assert.equal(creep.map[4 * n + 1], 1)
    }
  }
  right()
  const before = creep.version
  // A new map is laid over several frames, and the old one holds until then.
  creep.update(1200, -500, land(1), key, 0)
  assert.equal(creep.version, before)
  right()
  for (let i = 0; i < 20; i++) creep.update(1200, -500, land(1), key, 0)
  assert.equal(creep.version, before + 1)
  assert.equal(creep.corner[0], 100 - cells / 2)
  right()
})

test('a place without ground lets nothing blow', () => {
  const creep = new Creep()
  creep.update(0, 0, land(1, (x) => (x < 0 ? NaN : 3)), {}, 0)
  assert.ok(creep.map.every(Number.isFinite))
  assert.equal(creep.map[1], 0)
})

test('only wind above the limit stirs the ground, and never wet ground', () => {
  const c = stillGround()
  c.creep.update(0, 0, land(1), {}, 0)
  c.dry = 1
  c.snow_m_s = liftsSnow(260)
  c.wind = [3, 0]
  assert.equal(stirs(c), false)
  c.wind = [(liftsSand / gusty[1]) * 1.05, 0]
  assert.equal(stirs(c), true)
  c.dry = 0
  assert.equal(stirs(c), false)
})

test('the threads pass over the ground without jumps as the wind turns', () => {
  const c = { ...stillGround(), at: [350, -90] }
  /** Weight of each direction by its angle, and the place in its threads. */
  const seen = () => {
    const { way, shift } = lay(c),
      all = new Map()
    for (const k of [0, 4]) if (way[k + 2] > 1e-3) all.set(Math.atan2(way[k + 1], way[k]).toFixed(4), [way[k + 2], shift[k], shift[k + 1]])
    return all
  }
  const apart = (a, b, by) => Math.abs(a - b - by * Math.round((a - b) / by))
  let last
  for (let i = 0; i < 400; i++) {
    const turn = i * 0.002
    c.wind = [9 * Math.cos(turn), 9 * Math.sin(turn)]
    c.run = [c.run[0] + c.wind[0] / 60, c.run[1] + c.wind[1] / 60]
    const now = seen()
    assert.ok(Math.abs([...now.values()].reduce((s, [w]) => s + w, 0) - 1) < 5e-3)
    for (const [angle, [weight, along, across]] of now) {
      const was = last?.get(angle)
      if (!was) {
        if (last) assert.ok(weight < 0.05, 'a direction fades in')
        continue
      }
      assert.ok(Math.abs(weight - was[0]) < 0.06)
      assert.ok(apart(along, was[1], 4 * repeat_m) < 0.2 && apart(across, was[2], repeat_m) < 0.05)
    }
    last = now
  }
})
