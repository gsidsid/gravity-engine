import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { advance, finish, wait, resumeOnReply } from '../src/sandbox/view/slices.ts'
import { cityOutline } from '../src/sandbox/view/cityOutline.ts'
import { surveyDevice } from './district-fixture.mjs'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/[.](ts|json|js)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
  load(url, context, next) {
    if (url.endsWith('/sandbox/light/pipeline.ts'))
      return { format: 'module', shortCircuit: true, source: 'export const pipelineOf = scene => scene' }
    return next(url, context)
  },
})
const { distantPort } = await import('../src/sandbox/port/distant.ts')
const { alongside } = await import('../src/sandbox/view/alongside.ts')
hooks.deregister()

const capital = {
  wards: [[90, -245, 100, 65, 400, 205, 0, 1, 0, 2, 0, 5]],
  houses: [[17, 8, 10, 21, 64, 1, 0, 0], [-21, -9, 4, 7, 90, 9, 0, 1]],
}

test('surveyed towers keep their rotation, commissioning floors and absolute deck heights', () => {
  const [houses, base] = [...cityOutline(capital, 180, 'badlands')].filter(Boolean)
  const row = (m, i) => [0, 1, 7, 2, 3, 4, 5, 6].map(k => m.instances[9*i+k] || 0)
  assert.deepEqual(row(houses, 0), [0, -10, 64, 21, 0, 98, 220, -262])
  assert.deepEqual(row(houses, 1), [-4, 0, 90, 0, -7, 81, 242, -224])
  assert.deepEqual(row(base, 0), [0, -100, 205, 65, 0, 90, 15, -245])
})

test('the skyline holds through the field retirement and gives the same pixels to the lit city', async t => {
  const engine = new NullEngine(), scene = new Scene(engine)
  const { draw } = await surveyDevice(t, scene)
  const worker = globalThis.Worker
  globalThis.Worker = class { postMessage() {} terminate() {} }
  const port = distantPort(scene, { theme: 'badlands' })
  t.after(() => {
    if (worker === undefined) delete globalThis.Worker
    else globalThis.Worker = worker
    port.dispose()
    scene.dispose()
    engine.dispose()
  })
  t.mock.method(engine, 'getDeltaTime', () => 64)
  t.mock.method(Mesh.prototype, 'isReady', () => true)
  port.survey({ central: [], districts: [], base: 180, capital })
  assert(port.retireField())
  for (let i = 0; i < 25; i++) {
    scene.onBeforeRenderObservable.notifyObservers(scene)
    draw()
    scene.onAfterRenderObservable.notifyObservers(scene)
  }
  const { rows, draws } = draw()
  assert.equal(draws.length, 2)
  assert.equal(rows.length, 3)
  assert(rows.every(r => r.upper === 1 && r.lower === 0))
  assert.equal(port.root.getChildMeshes().length, 0)
  const model = new Mesh('Terminal', scene)
  model.metadata = { cityEntry: port.entry }
  let ready = false
  model.isReady = () => ready
  const release = port.releaseCity()
  for (let i = 0; i < 8; i++) assert.equal(advance(release, Infinity), false)
  assert.equal(port.entry.share, 0)
  ready = true
  let previous = 0, frames = 0
  while (!advance(release, Infinity)) {
    const share = port.entry.share
    assert(share >= previous && share - previous < .13)
    const active = draw().rows
    assert.equal(active.length, 3)
    assert(active.every(row => row.lower === Math.fround(share)))
    previous = share
    assert(++frames < 20)
  }
  assert(frames >= 10)
  assert.equal(port.entry.share, 1)
  assert.equal(draw().rows.length, 0)
})

test('only worker gaps admit other uploads and one completed lane can wake the joint budget', () => {
  const log = []
  let a, b, signals = 0
  function* first() {
    log.push('start')
    a = resumeOnReply()
    yield wait
    log.push('primary')
    return 12
  }
  function* other() {
    log.push('fill')
    b = resumeOnReply()
    yield wait
    log.push('secondary')
    return 51
  }
  let result
  function* pair() { result = yield* alongside(first(), other()) }
  const work = pair()
  assert(!advance(work, Infinity, undefined, () => signals++))
  assert.deepEqual(log, ['start', 'fill'])
  a(); b()
  assert.equal(signals, 1)
  assert(advance(work, Infinity))
  assert.deepEqual(result, [12, 51])
  assert.deepEqual(log, ['start', 'fill', 'primary', 'secondary'])
})

test('abandoning a pair closes both pending workers and ignores their late signals', () => {
  let closed = 0, wakes = 0
  const resumes = []
  function* job() {
    try { resumes.push(resumeOnReply()); yield wait }
    finally { closed++ }
  }
  const work = alongside(job(), job())
  assert(!advance(work, Infinity, undefined, () => wakes++))
  work.return()
  assert.equal(closed, 2)
  resumes.forEach(f => f())
  assert.equal(wakes, 0)
  assert.deepEqual(finish(alongside(job(), job())), [undefined, undefined])
})
