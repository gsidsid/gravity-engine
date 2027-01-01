import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { extractMinAndMax } from '@babylonjs/core/Maths/math.functions.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { finish } from '../src/sandbox/view/slices.ts'

const hook = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (name.endsWith('.json')) return { ...next(name, context), importAttributes: { type: 'json' } }
      if (/^\.\.?\//.test(name) && !/[.](ts|json|js)$/.test(name))
        name += existsSync(new URL(name + '.ts', context.parentURL)) ? '.ts' : '/index.ts'
    }
    return next(name, context)
  },
})
const { Works } = await import('../src/sandbox/port/kit.ts')
const { prepareWorks } = await import('../src/sandbox/port/prepared.ts')
const { drawStreet } = await import('../src/sandbox/view/streetModels.ts')
const { paving } = await import('../src/sandbox/urban/pavement/courts.ts')
const { Streets } = await import('../src/sandbox/urban/batches.ts')
const { drawSection } = await import('../src/sandbox/urban/admiralty/drawing.ts')
const { surveyFixtures } = await import('../src/sandbox/urban/fixtures.ts')
const { facesOf } = await import('../src/sandbox/light/rooms.ts')
const original = globalThis.self
const worker = globalThis.self = {}
try { await import('../src/sandbox/view/streetModels.worker.ts') } finally {
  if (original === undefined) delete globalThis.self
  else globalThis.self = original
  hook.deregister()
}

const wall = { theme: 'ice', family: 155, variant: 0, level: 1 }
const court = ['alpine', 158, 92, 21, false, 1, [{ x: 62, z: 42, u: 27, v: 18 }], 7]

const layouts = [wall, { paving: court }, { section: 'bearings', level: 1, theme: 'ice', rise: 173 }]

test('one live worker reproduces ordered facades, surveyed paving and terminal elevations', t => {
  const old = globalThis.self
  globalThis.self = worker
  t.after(() => { if (old === undefined) delete globalThis.self; else globalThis.self = old })
  let received
  worker.postMessage = (part, options) => { received = structuredClone(part, options) }
  for (const order of layouts) {
    received = undefined
    worker.onmessage({ data: structuredClone(order) })
    const g = new Works()
    if (order.paving) paving(g, ...order.paving)
    else if ('section' in order) finish(drawSection(g, order))
    else drawStreet(g, order)
    const expected = finish(prepareWorks(g, false, true))
    if ('section' in order && order.level > 0) {
      expected.fixtures = surveyFixtures(expected.data, expected.panel, expected.lamps)
      expected.glazing = facesOf(expected.data.position, expected.data.uv)
      const p = expected.data.position
      const { minimum, maximum } = extractMinAndMax(p, 0, p.length / 3)
      expected.localBounds = [...minimum.asArray(), ...maximum.asArray()]
    }
    assert.deepEqual(received, expected)
  }
})

test('current walls outrank predicted orders and replace the profile on the next complete survey', t => {
  const before = globalThis.Worker, requests = []
  globalThis.Worker = class {
    postMessage(order) { requests.push({ order, reply: this.onmessage }) }
    terminate() {}
  }
  const engine = new NullEngine(), scene = new Scene(engine)
  scene.activeCamera = new FreeCamera('flight', Vector3.Zero(), scene)
  const root = new TransformNode('capital', scene)
  const streets = new Streets(root, { material: new StandardMaterial('port', scene) })
  t.after(() => {
    scene.dispose()
    engine.dispose()
    if (before === undefined) delete globalThis.Worker
    else globalThis.Worker = before
  })
  const shell = g => { g.box(0x998877, [0, 5, 0], [5, 10, 8]) }
  const profile = streets.part('profile', shell)
  finish(streets.load(profile))
  const local = () => assert.fail('unexpected foreground drawing')
  const future = streets.part('future facade', local), current = streets.part('current facade', local)
  future.street = { ...wall, family: 16 }
  current.street = { ...wall, family: 17 }
  function visit(x) {
    assert(streets.begin({ x, y: 0, z: 0 }))
    streets.request(future, 1820)
    streets.stand(streets.request(current, 520) ? current : profile, 0, 0, 320, 1, 0)
    streets.end()
    streets.stream()
  }
  visit(0)
  visit(10)
  assert.equal(requests.length, 1, 'same current order stays in flight')
  assert.equal(requests[0].order, current.street)
  assert.equal(profile.mesh.thinInstanceCount, 1)
  assert(profile.mesh.isVisible)
  const works = new Works()
  shell(works)
  requests[0].reply({ data: finish(prepareWorks(works, false, true)) })
  streets.stream()
  assert(profile.mesh.isVisible, 'publishing a mesh does not withdraw the current drawing')
  assert.equal(current.mesh.isVisible, false)
  visit(20)
  assert.equal(profile.mesh.isVisible, false)
  assert(current.mesh.isVisible)
  assert.equal(current.mesh.thinInstanceCount, 1)
  assert.equal(requests.length, 2)
  assert.equal(requests[1].order, future.street)
})

test('a turn cancels an unneeded worker, and root disposal releases an unclaimed drawing', t => {
  const before = globalThis.Worker, requests = []
  globalThis.Worker = class {
    postMessage(order) { requests.push({ order, reply: this.onmessage, worker: this }) }
    terminate() { this.closed = true }
  }
  const engine = new NullEngine(), scene = new Scene(engine)
  scene.activeCamera = new FreeCamera('flight', Vector3.Zero(), scene)
  const root = new TransformNode('capital', scene)
  const streets = new Streets(root, { material: new StandardMaterial('port', scene) })
  t.after(() => {
    scene.dispose()
    engine.dispose()
    if (before === undefined) delete globalThis.Worker
    else globalThis.Worker = before
  })
  const local = () => assert.fail('unexpected foreground draw')
  const first = streets.part('first', local), second = streets.part('second', local, true)
  first.street = wall
  second.court = court
  function visit(x, part) {
    assert(streets.begin({ x, y: 0, z: 0 }))
    assert.equal(streets.request(part, 100), false)
    streets.end()
    streets.stream()
  }
  visit(0, first)
  visit(18, first)
  assert.equal(requests.length, 1)
  assert.equal(requests[0].order, wall)
  visit(5000, second)
  assert.equal(requests[0].worker.closed, true)
  assert.equal(requests[1].order.paving, court)
  requests[0].reply({ data: 'stale' })
  streets.stream()
  assert.equal(first.mesh, undefined)
  assert.equal(second.mesh, undefined)
  requests[1].reply({ data: 'pending install' })
  root.dispose()
  assert.equal(requests[1].worker.closed, true)
  assert.equal(requests[1].worker.onmessage, null)
  assert.equal(streets.pending, undefined)
})

// Exercise the built entry in a real module worker. A seemingly valid shared
// chunk can still pull page-only dependencies such as document into the worker.
if (process.argv.includes('--dist')) {
  test('the published workers reproduce the original city, skyline and passenger gate', { timeout: 60000 }, async t => {
    const { readdirSync } = await import('node:fs')
    const { isDeepStrictEqual } = await import('node:util')
    const { fileURLToPath } = await import('node:url')
    const { build, preview } = await import('vite')
    const { chromium } = await import('playwright')
    const dist = new URL('../dist/', import.meta.url)
    const files = readdirSync(new URL('assets/', dist))
    const entry = files.find(name => /^streetModels\.worker-.*\.js$/.test(name))
    const skyline = files.find(name => /^skyline\.worker-.*\.js$/.test(name))
    const city = files.find(name => /^city-.*\.js$/.test(name))
    const boot = files.find(name => /^cityEntry-.*\.js$/.test(name))
    assert.ok(entry && city && skyline && boot, 'Build the web application first')

    const server = await preview({ configFile: false, build: { outDir: fileURLToPath(dist) },
      preview: { host: '127.0.0.1', port: 0 } })
    t.after(() => server.close())
    const browser = await chromium.launch({ channel: process.env.GRAVITY_BROWSER })
    t.after(() => browser.close())
    const page = await browser.newPage()
    const origin = 'http://127.0.0.1:' + server.httpServer.address().port
    // Start with no game script or previously cached modules. The worker
    // must deliver real geometry even while the entire city entry is offline.
    await page.goto(origin + '/credits.txt')
    const blocked = []
    await page.route(origin + '/assets/' + city, route => {
      blocked.push(route.request().url())
      return route.abort()
    })
    const command = await page.evaluate(async ({ boot, entry }) => {
      Object.defineProperty(navigator, 'hardwareConcurrency', { value: 6 })
      const { prepareCity } = await import('/assets/' + boot)
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(Error('No early terminal drawing')), 15000)
        window.Worker = class extends Worker {
          constructor(url, options) {
            super(url, options)
            if (new URL(url, location).pathname !== '/assets/' + entry) return
            this.addEventListener('error', e => reject(Error(e.message)))
            this.addEventListener('message', ({ data }) => {
              clearTimeout(timer)
              this.terminate()
              resolve({ id: data.id, vertices: data.part?.data.position.length })
            }, { once: true })
          }
        }
        prepareCity('ice', true)
      })
    }, { boot, entry })
    assert.deepEqual(blocked, [])
    assert.equal(command.id, 0)
    assert.ok(command.vertices > 0)
    await page.unroute(origin + '/assets/' + city)
    await page.goto(origin + '/sandbox.html')
    // Compare unminified, isolated and shipped workers in one JS engine.
    // Node and Chromium differ in the last bit of some normals and lamp positions.
    async function independent(path) {
      const input = fileURLToPath(new URL('../src/sandbox/' + path, import.meta.url))
      const { output } = await build({ configFile: false, logLevel: 'error',
        build: { write: false, minify: false, rollupOptions: { input } } })
      return output.find(chunk => chunk.isEntry).code
    }
    const results = await page.evaluate(async ({ source, skyline }) => {
      function draw(url) {
        return new Promise((resolve, reject) => {
          const w = new Worker(url, { type: 'module' })
          let gate
          w.onerror = error => reject(Error(error.message))
          w.onmessage = ({ data }) => {
            if (data.gate) gate = data.gate
            else {
              w.terminate()
              resolve([gate, ...data])
            }
          }
          w.postMessage({ theme: 'ice', port: true, seed: 7 })
        })
      }
      const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }))
      try {
        const reference = await draw(url), current = await draw('/assets/' + skyline)
        if (!current[0] || current.length !== reference.length) throw Error('Incomplete skyline')
        for (const [i, block] of reference.entries())
          for (const key of Object.keys(block)) {
            const a = block[key], b = current[i][key]
            if (a.length !== b.length || !a.every((x,j) => Object.is(x,b[j])))
              throw Error('Changed ' + key + ' at skyline block ' + i)
          }
        return current.length
      } finally { URL.revokeObjectURL(url) }
    }, { source: await independent('port/skyline.worker.ts'), skyline })
    assert.ok(results > 50)

    const orders = [{ id: 0, design: { section: 'apron', theme: 'ice' } }, ...layouts]
    const [actual, expected] = await page.evaluate(async ({ source, entry, orders }) => {
      async function draw(url) {
        const w = new Worker(url, { type: 'module' })
        const replies = []
        try {
          for (const job of orders)
            replies.push(await new Promise((resolve, reject) => {
              w.onmessage = ({ data }) => resolve(data)
              w.onerror = error => reject(Error(error.message))
              w.postMessage(job)
            }))
          return replies
        } finally { w.terminate() }
      }
      const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }))
      try { return [await draw('/assets/' + entry), await draw(url)] }
      finally { URL.revokeObjectURL(url) }
    }, { source: await independent('view/streetModels.worker.ts'), entry, orders })
    for (const [i, data] of orders.entries()) {
      assert.ok(isDeepStrictEqual(actual[i], expected[i]), 'Different response for ' + JSON.stringify(data))
      if ('section' in data && data.level > 0) {
        assert.ok(actual[i].fixtures.rows.length > 0)
        assert.equal(actual[i].localBounds.length, 6)
        assert.ok(Array.isArray(actual[i].glazing.faces))
      } else {
        const part = actual[i].part ?? actual[i]
        assert.equal(part.fixtures, undefined)
        assert.equal(part.localBounds, undefined)
        assert.equal(part.glazing, undefined)
      }
    }
  })
}
