import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { unpack } from 'raysynapse/dist/shaders.js'
import { flightShader } from '../src/raysynapse/display.ts'
import { exterior, FlightShutter, halfStreak, shutterShader } from '../src/raysynapse/shutter.ts'
import { withGPU } from './gpu-fixture.mjs'
import { expose } from './raysynapse-shutter-browser.mjs'

const require = createRequire(import.meta.url)
const base = JSON.parse(readFileSync(require.resolve('raysynapse/dist/shaders/base.json'), 'utf8'))
const name = 'physical-temporal-linear-resolve-ps.wgsl'
const stock = flightShader(name, new Map(unpack(base, base)).get(name))
const short = shutterShader(name, stock)

test('a fixed two millisecond exposure closes for pauses, camera cuts, resize and stalls', () => {
  const state = new FlightShutter()
  const step = (ms = 16, active = true, cut = false, height = 720) => state.advance(1280, height, ms, active, cut)
  assert.equal(step(), 0)
  for (const hz of [24, 30, 60, 120, 144, 240])
    assert.ok(Math.abs(step(1000 / hz) * (1000 / hz) - 2) < 1e-10)
  assert.equal(step(16, true, true), 0)
  assert.equal(step(16, true, false, 721), 0)
  assert.equal(step(16, false), 0)
  assert.equal(step(), 0)
  assert.equal(step(), .125)
  for (const ms of [0, -1, NaN, Infinity, 500]) assert.equal(step(ms), 0)
  assert.equal(step(), 0)
  assert.ok(halfStreak >= 1 && halfStreak <= 1.5)
})

test('the shutter stays off for maps, panels, diagnostics and reduced motion', () => {
  assert.ok(exterior('flight', 'ship', true, 0, 0, false))
  for (const args of [
    ['flight','ship',false,0,0,false], ['flight','ship',true,6,0,false], ['flight','ship',true,0,2,false],
    ['flight','ship',true,0,0,true], ['local','ship',true,0,0,false], ['hangar','ship',true,0,0,false],
    ['map','ship',true,0,0,false], ['flight','orbit',true,0,0,false], ['flight','cockpit',true,0,0,false],
    ['flight','maneuver',true,0,0,false],
  ]) assert.equal(exterior(...args), false)
})

test('short streaks follow the sharp history write and reject incompatible SDK updates', () => {
  assert.ok(short.indexOf('q.mv = vec4f(aB, gD)') < short.indexOf('aB = flightStreak('))
  assert.equal(shutterShader('output-ps.wgsl', stock), stock)
  for (const source of [short, stock + stock, stock.replace('qz(io,aB)', 'qz(io,E)'), stock.replace('var im:bool=', 'let im:bool=')])
    assert.throws(() => shutterShader(name, source), /Review the RaySynapse/)
})

if (process.argv.includes('--gpu')) test('display streaks retain sharp history, sky and both sides of motion boundaries', async t => {
  const row = (key, pixels, shutter = .12, program = 1, cut = false) =>
    ({key, pixels, shutter, limit: halfStreak, program, cut})
  const records = await withGPU(expose, {
    programs: [stock, short],
    cases: [row('off',16,0),row('stock',16,.12,0),row('active',16),row('fast',8,.24),
      row('before',8.1),row('after',8.7),row('static',0),row('cut',16,.12,1,true),row('capped',24),row('rapid',36)],
  })
  for (const w of [64,43,32]) {
    const r = Object.fromEntries(records.filter(x => x.w === w).map(x => [x.key,x]))
    t.diagnostic(JSON.stringify({w,stock:r.stock,active:r.active}))
    for (const v of Object.values(r)) {
      assert.equal(v.invalid, 0)
      assert.equal(v.sharp, 0, JSON.stringify(v))
      if (v.key !== 'stock') assert.equal(v.leak, 0, JSON.stringify(v))
    }
    for (const key of ['off','cut','static']) assert.equal(r[key].max, 0)
    assert.ok(r.active.covered > .5 && r.active.max < .3)
    // Stay smooth through the stock gather's half-pixel threshold on a fast pan.
    assert.ok(r.before.covered > 0 && r.before.covered < r.after.covered)
    assert.ok(r.after.covered < 1.2 * r.before.covered)
    assert.equal(r.fast.covered, r.active.covered)
    assert.equal(r.rapid.covered, r.capped.covered)
  }
})
