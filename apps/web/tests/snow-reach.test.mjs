import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { test } from 'node:test'
import { deposits } from '../src/sandbox/light/matter.ts'
import { SurveyBudget } from '../src/sandbox/light/survey.ts'
import { bankReach } from '../src/sandbox/light/rings.ts'
import { snowClearance } from '../src/sandbox/renderer/snowReach.ts'
import { look } from '../src/sandbox/view/detail.ts'

const loader = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/light/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (name.startsWith('./') && !name.endsWith('.ts')) name += '.ts'
    }
    return next(name, context)
  },
})
const { SnowSheets } = await import('../src/sandbox/light/snow.ts').finally(() => loader.deregister())

const clear = {
  pack: [.045, 3195.97, 3989.62], yard: 0, wet: 0, rain: 0, snowfall: 0,
  snowDepth: 0, hoar: 0, shipSnow: 0, shipWet: 0, tide: [0, 0],
}
const pose = (x = 0, y = 0, z = 0) => [1,0,0,0, 0,1,0,0, 0,0,1,0, x,y,z,1]
const above = (weather = clear, eye = pose(45,26), site = pose(), reach = 1856) =>
  snowClearance(weather, 0, eye, site, 1e6, reach)

test('dry rooftop survey can sleep, local weather or a long lens require both grids', () => {
  assert.ok(above() > 128)
  const lens = () => Math.max(bankReach('near'), bankReach('wide'))
  try {
    look(.845, 1370)
    assert.ok(above(clear, pose(), pose(), lens()) > 128)
    look(.42, 1370)
    assert.ok(above(clear, pose(), pose(), lens()) < 0)
  } finally {
    look(.8, 1080)
  }
  for (const change of [
    { pack: [.045, 1900, 3989] }, { pack: [0, 3200, 3989] }, { pack: [.045, 3989, 3196] },
    { pack: [Infinity, 3200, 3989] }, { pack: [.045, NaN, 3989] }, { pack: [.045, 3200, Infinity] },
    { snowDepth: .01 }, { snowfall: .001 }, { rain: .2 }, { wet: .011 }, { tide: [0, .01] },
    { shipWet: .01 }, { shipSnow: .001 }, { hoar: .001 }, { yard: 1 }, { yard: -1 },
  ]) assert.ok(above({ ...clear, ...change }) < 0, JSON.stringify(change))
  assert.ok(snowClearance(clear, .01, pose(), pose(), 1e6, 1856) < 0)
  assert.ok(above(clear, pose(0,1100)) < 0)
  assert.ok(above(clear, pose(44000,26)) < 0, 'curvature only')
  for (const i of [0, 1, 6, 11, 14, 15]) {
    const skew = pose()
    skew[i] = i === 14 ? Infinity : 0.35
    assert.ok(above(clear, pose(), skew) < 0)
  }
  for (const bad of [NaN, 0, -1, Infinity, 1e5]) assert.ok(above(clear, pose(), pose(), bad) < 0)
})

test('a positive margin excludes all nearby receivers even on a rotated site and curved ground', () => {
  let n = 0
  for (const reach of [50, 480, 1856, 3500]) {
    for (const radial of [0, 1024, 33000, 58000]) {
      for (const height of [0, 177, 650, 1400, 3060]) {
        const eye = pose(radial, height, radial * -.2)
        const site = pose(2, 1200, -30)
        site[0] = site[5] = .8
        site[1] = -.6
        site[4] = .6
        if (above(clear, eye, site, reach) <= 0) continue
        for (let i = 0; i < 100; i++) {
          const y = 2 * i / 99 - 1
          const h = Math.sqrt(Math.max(0, 1 - y * y))
          const dx = h * Math.cos(2.4 * i), dz = h * Math.sin(2.4 * i)
          const X = Math.fround(eye[12] + reach * (site[0] * dx + site[1] * y))
          const Y = Math.fround(eye[13] + reach * (site[4] * dx + site[5] * y))
          const Z = Math.fround(eye[14] + reach * dz)
          assert.ok(Y + (X*X + Z*Z) / 2e6 < Math.fround(clear.pack[1]))
          n++
        }
      }
    }
  }
  assert.ok(n > 2000)
})

test('dormant grids keep their valid generation, reactivate before the snow and discard changed deposits', () => {
  let restore
  const noop = () => {}
  const draws = [], targets = [], uniforms = {}
  const effect = {
    _bindTexture: noop, setFloat: noop, setFloatArray4: noop,
    setFloat2(name, ...v) { uniforms[name] = v },
    setFloat4(name, ...v) { uniforms[name] = v },
  }
  const budget = new SurveyBudget()
  const snow = new SnowSheets({
    onContextRestoredObservable: { add(fn) { restore = fn }, remove: noop },
    createRenderTargetTexture: (_, { label }) => {
      targets.push(label)
      return { texture: {}, dispose: noop }
    },
    updateTextureWrappingMode: noop, unBindFramebuffer: noop,
    enableScissor: noop, disableScissor: noop,
  }, { write: () => draws.push('skyline'), publish: noop }, budget)
  const web = { root: 23, texture: { uniqueId: 5 }, revision: 3 }
  function step(margin, x = 0, depth = .045) {
    budget.begin(true)
    draws.length = 0
    snow.advance(name => { draws.push(name); return effect }, noop, web, { x, y: 6, z: 0 },
      depth, 0, deposits.snow, undefined, undefined, undefined, margin)
    snow.bind(effect)
  }
  function hidden() {
    assert.deepEqual(uniforms.nearTiles, [0,0,0,0])
    assert.deepEqual(uniforms.wideTiles, [0,0,0,0])
    assert.deepEqual(uniforms.snowShare, [0,0])
    assert.ok(!draws.includes('skyline') && !draws.includes('settle'))
  }
  step(above())
  hidden()
  assert.deepEqual(targets, ['snow grain', 'frost feathers'])
  step(10)
  hidden()
  step(0)
  assert.ok(draws.includes('skyline'))
  // Drain both grids under the same per-frame survey bound as launch.
  for (let i = 0; i < 360 && budget.queued; i++) {
    step(65)
    assert.ok(budget.used <= budget.limit)
  }
  assert.equal(budget.queued, 0)
  assert.deepEqual(uniforms.snowShare, [1,1])
  step(129)
  hidden()
  step(0)
  assert.deepEqual(draws, [])
  assert.deepEqual(uniforms.snowShare, [1,1])
  step(400, 0, .15)
  hidden()
  step(-1, 0, .15)
  assert.ok(draws.includes('settle') && !draws.includes('skyline'))
  assert.ok(uniforms.snowShare.every(x => x <= .125))
  step(400, 3000)
  hidden()
  web.revision++
  step(400, 3000)
  hidden()
  step(-1, 3000)
  assert.ok(draws.includes('skyline'))
  assert.deepEqual(uniforms.snowShare, [0,0])
  snow.restart()
  step(400)
  hidden()
  restore()
  step(400)
  hidden()
  step(-1)
  assert.ok(draws.includes('skyline'))
  snow.dispose()
})
