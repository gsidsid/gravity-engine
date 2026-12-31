// node --test tests/entry-glow.test.mjs
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.endsWith('/light/shroud.ts')) {
      if (name.startsWith('@babylonjs/core/')) name += '.js'
      else if (name.startsWith('./')) name += '.ts'
    }
    return next(name, context)
  },
})
const { entryFlow, luminousShock } = await import('../src/sandbox/light/shroud.ts')
hooks.deregister()

test('ordinary flight heats the hull without making the air incandescent', () => {
  // A wet coast at 58 m, with a headwind. The worker gives a positive heat
  // load even at low speed. The luminous volume activates above 0.002.
  for (const [speed, watts] of [[60.61, 643], [270.28, 56278], [560.23, 500917]]) {
    const heating = Math.sqrt(watts / 14e6)
    assert.ok(heating > 0.002)
    assert.ok(luminousShock(heating, speed, 290.29) < 0.002)
  }
  assert.equal(luminousShock(0, 7600, 220), 0)
})

test('live wind-relative recovery takes precedence over an older skin report', () => {
  const warm = luminousShock(0.7, 1200, 290)
  assert.ok(warm > 0.002 && warm < 0.7)
  assert.equal(warm, luminousShock(0.7, 0, undefined, 290 + 0.9 * 1200 ** 2 / (2 * 1005)))
  assert.equal(warm, luminousShock(0.7, 1200, 290, 2000))
  assert.equal(luminousShock(0.7, 2140, 220, 230), 0.7)
  assert.equal(luminousShock(0.7, 535, 290, 2100), luminousShock(0.7, 535, 290))
})

test('recorded or missing atmospheric readings preserve replay and legacy behaviour', () => {
  assert.ok(luminousShock(0.6, 0, undefined, 320) < 0.002)
  assert.equal(luminousShock(0.6, 0, undefined, 1700), 0.6)
  assert.equal(luminousShock(0.6, 0), 0.6)
  assert.equal(luminousShock(0.6, NaN, 240, 950), luminousShock(0.6, 0, 950))
  assert.equal(luminousShock(0.6, 0, Infinity, NaN), 0.6)
})

test('visible power rises continuously into the original hot entry with a flat shoulder', () => {
  const power = k => luminousShock(1, 0, k) ** 2
  let previous = 0
  for (let k = 200; k <= 1800; k++) {
    const light = power(k)
    assert.ok(light >= previous && light <= 1)
    previous = light
  }
  const red = Math.exp(23587 * (1 / 1350 - 1 / 950))
  assert.ok(Math.abs(power(950) / red - 1) < 1e-6)
  assert.ok(1 - power(1349.99) < 1e-7)
  assert.equal(power(1350), 1)
  assert.equal(power(2000), 1)
})

test('the same wind follows live yaw and pitch without producing cockpit glow at ordinary speeds', () => {
  const axes = { nose: [1,0,0], roof: [0,1,0], right: [0,0,1] }
  const modest = entryFlow(1, [560,0,0], axes, 500917, 180000, 290)
  assert.ok(modest.heat > .1)
  assert.equal(modest.shock, 0)
  const air = pose => entryFlow(2, [6500,0,0], pose, 9e6, 3384, 231.5)
  const front = air(axes)
  const aft = air({ ...axes, nose: [-1,0,0], roof: [0,-1,0] })
  const right = air({ nose: [0,0,-1], roof: axes.roof, right: [1,0,0] })
  assert.deepEqual(front.ahead, [1,0,0])
  assert.deepEqual(aft.ahead, [-1,0,0])
  assert.deepEqual(right.ahead, [0,0,1])
  assert.ok(front.shock > .7)
  assert.equal(front.shock, right.shock)
  assert.deepEqual(front.film, aft.film)
  assert.equal(front.film[1], 231.5 + .9 * 6500 ** 2 / 2010)
  assert.equal(entryFlow(3, [6500,0,0], axes, 0, 0, 230).shock, 0)
})
