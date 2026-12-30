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
const { luminousShock } = await import('../src/sandbox/light/shroud.ts')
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
