import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { advance, finish } from '../src/sandbox/view/slices.ts'
import { grain, look } from '../src/sandbox/view/detail.ts'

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
const { Streets } = await import('../src/sandbox/urban/batches.ts')
const { command } = await import('../src/sandbox/urban/admiralty/mount.ts')
hook.deregister()

// Follow the western approach to Range 04. Keep the real drawing keys,
// placements and demand predicates, with small payloads for staged uploads.
function approach(t) {
  const engine = new NullEngine(), scene = new Scene(engine)
  const camera = scene.activeCamera = new FreeCamera('flight', Vector3.Zero(), scene)
  camera.setTarget(new Vector3(1, 0, 0))
  const root = new TransformNode('terminal', scene)
  const streets = new Streets(root, { material: new StandardMaterial('shared', scene) })
  const requests = [], previous = globalThis.Worker
  globalThis.Worker = class {
    postMessage(order) {
      // When the drawing worker is down, exercise the real local sky
      // bake too, without leaving a second mock worker waiting forever.
      if ('tri' in order) return this.onerror()
      requests.push({ order, worker: this, send: this.onmessage, fail: this.onerror })
    }
    terminate() { this.closed = true }
  }
  t.after(() => {
    if (previous === undefined) delete globalThis.Worker
    else globalThis.Worker = previous
    scene.dispose()
    engine.dispose()
  })
  look(.75, 720)
  const end = 1030 - 538 - 3 / grain()
  const terminal = command(root, [1030, 211, 646, 646, 0, -1, 0], 'alpine', streets)
  const g = new Works()
  g.box(0x778899, [1, 2, 3], [6, 5, 4])
  g.lamp([5, 7, 9])
  const part = finish(prepareWorks(g, false, true))
  const reply = i => requests[i].send({ data: structuredClone(part) })
  const model = name => streets.models.get('Terminal ' + name)
  let lights
  streets.lights = { survey(models) { lights = [...models].filter(p => p.count && p.sources).map(p => p.key) } }
  for (const name of ['spine', 'apron']) finish(streets.load(model(name), undefined, structuredClone(part)))
  const visible = new Set([559, 636])
  const inView = streets.visible.bind(streets)
  streets.visible = (x, y, z, r) => x === 1030 && z === 211 && visible.has(y) && inView(x, y, z, r)
  let now = 0
  t.mock.method(performance, 'now', () => ++now)
  function visit(left, time, { arm = 0, sheltered = false, extra } = {}) {
    root.position.set(left - end, -580, -211)
    camera.position.x = arm
    scene.setTransformMatrix(camera.getViewMatrix(true), camera.getProjectionMatrix(true))
    const eye = { x: end - left + arm, y: 580, z: 211 }
    if (streets.begin(eye, true, sheltered, time, 580)) {
      terminal.draw(eye)
      extra?.(streets)
      streets.end()
    }
    streets.stream()
    return lights
  }
  function drain(limit = 25) {
    for (let i = 0; i < limit && streets.pending; i++) streets.stream()
    assert.equal(streets.pending, undefined)
  }
  return { scene, root, camera, streets, requests, model, visit, reply, drain, visible }
}

test('a single approaching section is ready before its boundary without moving a placement or a light', t => {
  const { streets, model, requests, visit, reply, drain } = approach(t)
  const initial = ['Terminal apron', 'Terminal spine']
  assert.deepEqual(visit(105, 0), initial)
  assert.equal(requests.length, 0)
  const placed = model('spine').data.slice(0, 16)
  // At 100 m/s, a 0.5 second draw has another 0.35 seconds of slack.
  assert.deepEqual(visit(85, .2), initial)
  assert.deepEqual(requests.map(x => x.order.section), ['spine'])
  assert.equal(requests[0].order.level, 1)
  assert.deepEqual(visit(35, .7), initial)
  reply(0)
  drain()
  const prepared = streets.spare.mesh
  assert.ok(!prepared.isEnabled() && !prepared.isVisible)
  assert.equal(model('spine/1'), undefined)
  assert.deepEqual(visit(10, .95), initial)
  assert.deepEqual(model('spine').data.slice(0, 16), placed)
  assert.equal(requests.length, 1)
  assert.deepEqual(visit(-10, 1.15), ['Terminal apron', 'Terminal spine/1'])
  assert.equal(streets.spare, undefined)
  assert.equal(model('spine/1').mesh, prepared)
  assert.ok(!model('spine').mesh.isEnabled() && prepared.isEnabled())
  assert.deepEqual(model('spine/1').data.slice(0, 16), placed)
  assert.equal(requests[1].order.section, 'apron')
})

test('a real request promotes an unfinished drawing and retains the profile until the next survey', t => {
  const { visit, requests, model, visible, reply, drain } = approach(t)
  visible.delete(636)
  visit(40, 0)
  visit(20, .2)
  assert.deepEqual(visit(-10, .5), ['Terminal spine'])
  assert.equal(requests.length, 1)
  reply(0)
  drain()
  assert.ok(model('spine').mesh.isEnabled())
  assert.ok(!model('spine/1').mesh.isEnabled())
  assert.deepEqual(visit(-10, .5), ['Terminal spine/1'])
  assert.equal(requests.length, 1)
})

test('retreat, replacement and loss of view release in-flight, uploaded and partial models', t => {
  const { streets, visit, requests, visible, model, reply, drain } = approach(t)
  visit(80, 0)
  visit(60, .2)
  visit(70, .3)
  assert.ok(requests[0].worker.closed)
  visit(50, .5)
  reply(0)
  streets.stream()
  assert.equal(streets.workshop.getChildMeshes().length, 0, 'stale worker reply')
  reply(1)
  drain()
  const old = streets.spare.mesh
  visible.delete(559)
  visit(40, .6)
  assert.ok(old.isDisposed())
  assert.equal(requests[2].order.section, 'apron')
  reply(2)
  streets.stream()
  const [partial] = streets.workshop.getChildMeshes()
  assert.ok(partial)
  visible.clear()
  visit(30, .7)
  assert.ok(partial.isDisposed())
  assert.equal(streets.spare, undefined)
  assert.equal(model('apron/1'), undefined)
  assert.equal(model('spine/1'), undefined)
})

test('a current visible request and then a vehicle both interrupt a speculative drawing', t => {
  const { streets, requests, visit, reply, drain } = approach(t)
  visit(90, 0)
  visit(70, .2)
  const wall = streets.part('current wall', () => assert.fail('unexpected foreground drawing'))
  wall.street = { theme: 'ice', family: 16, variant: 0, level: 1 }
  visit(60, .3, { extra: s => s.request(wall, 1000) })
  assert.ok(requests[0].worker.closed)
  assert.equal(requests[1].order, wall.street)
  reply(1)
  drain()
  visit(50, .4)
  assert.equal(requests[2].order.section, 'spine')
  const vehicle = streets.requestVehicle({ theme: 'alpine', vehicle: 3, level: 2 })
  assert.ok(requests[2].worker.closed)
  assert.equal(advance(vehicle, 0), false)
  assert.equal(requests[3].order.vehicle, 3)
  visit(40, .5)
  assert.equal(streets.pending, undefined)
  assert.equal(requests.length, 4)
  reply(3)
  assert.equal(advance(vehicle, 0), true)
})

test('all six ordinary reserve places keep their rank ahead of the extra terminal slot', t => {
  const { streets, requests, visit, reply, drain } = approach(t)
  visit(90, 0)
  visit(70, .2, { extra: s => {
    for (let family = 22; family >= 16; family--) {
      const model = s.part('wall ' + family, () => assert.fail('foreground drawing'))
      model.street = { theme: 'ice', family, variant: 0, level: 1 }
      s.reserve(model, family * 1000)
    }
  } })
  for (let i = 0; i < 6; i++) {
    assert.equal(requests[i].order.family, 16 + i)
    reply(i)
    drain()
    streets.stream()
  }
  assert.equal(requests.length, 7)
  assert.equal(requests[6].order.section, 'spine')
})

test('a cut drops the spare, a view looking away makes no orders, and a fresh approach can restart', t => {
  const { camera, requests, visit, root } = approach(t)
  visit(110, 0)
  visit(90, .2)
  camera.setTarget(new Vector3(-1, 0, 0))
  visit(70, .4)
  assert.ok(requests[0].worker.closed)
  assert.deepEqual(visit(60, .5), [])
  camera.setTarget(new Vector3(1, 0, 0))
  visit(50, .6)
  assert.equal(requests.length, 1, 'no order on the cut back to the terminal')
  visit(40, .7)
  assert.equal(requests.length, 2)
  visit(30, 99)
  assert.ok(requests[1].worker.closed)
  visit(20, 99.1)
  assert.equal(requests.length, 3)
  root.dispose()
  assert.ok(requests[2].worker.closed)
})

test('only the actual lens and distance switch the profile, middle and full drawings', t => {
  const { visit, visible, requests, reply, drain } = approach(t)
  visible.delete(636)
  const coarse = ['Terminal spine'], medium = ['Terminal spine/1'], full = ['Terminal spine/2']
  const range = 3 / grain()
  assert.deepEqual(visit(110, 0), coarse)
  assert.deepEqual(visit(90, .2), coarse)
  reply(0)
  drain()
  assert.deepEqual(visit(40, .7), coarse)
  assert.deepEqual(visit(1, 1), coarse)
  assert.deepEqual(visit(-10, 1.1), medium)
  assert.deepEqual(visit(200, 2), medium)
  assert.deepEqual(visit(300, 3), coarse)
  assert.deepEqual(visit(390 - range, 4), medium)
  assert.equal(requests.length, 1)
  assert.deepEqual(visit(370 - range, 4.2), medium)
  assert.equal(requests[1].order.level, 2)
  reply(1)
  drain()
  assert.deepEqual(visit(370 - range, 4.2), full)
  assert.deepEqual(visit(410 - range, 4.6), full)
  assert.deepEqual(visit(436 - range, 4.8), medium)
})

test('a camera move, a clock jump, shelter and a second view never predict a crossing', t => {
  const { visit, requests, scene, camera } = approach(t)
  visit(95, 0)
  visit(95, .1, { arm: 18 })
  visit(80, 2)
  visit(68, 1)
  visit(50, 1.2, { sheltered: true })
  scene.activeCameras = [camera]
  visit(30, 1.4)
  assert.equal(requests.length, 0)
})

for (const mode of ['absent', 'failed']) {
  test('no speculative fallback with ' + mode + ' worker, but a current request can still draw', t => {
    const { streets, requests, visit, model, visible, drain } = approach(t)
    visible.delete(636)
    if (mode === 'absent') delete globalThis.Worker
    visit(70, 0)
    visit(50, .2)
    if (mode === 'failed') {
      requests[0].fail()
      drain()
    }
    assert.equal(model('spine/1'), undefined)
    assert.ok(!streets.spare?.mesh)
    assert.deepEqual(visit(-5, .5), ['Terminal spine'])
    drain(80) // Includes all 30 hemisphere samples in the foreground fallback.
    assert.ok(model('spine/1').mesh)
    assert.deepEqual(visit(-5, .5), ['Terminal spine/1'])
  })
}
