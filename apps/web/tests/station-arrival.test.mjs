import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { Worker as Thread } from 'node:worker_threads'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js'
import { Scene } from '@babylonjs/core/scene.js'

function resolve(name, context, next) {
  if (context.parentURL?.includes('/src/sandbox/')) {
    // The atlas needs a browser canvas. The real transform nodes, lamps,
    // mesh uploads and assembly work without one.
    if (context.parentURL.endsWith('/station/index.ts') && name === './surfaces')
      return { shortCircuit: true, url: 'data:text/javascript,export const surfaces=s=>s.metadata.finish' }
    if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
    if (/^\.\.?\//.test(name) && !name.endsWith('.ts')) name += '.ts'
  }
  return next(name, context)
}
const hooks = registerHooks({ resolve })
const { prepareStation, createStation } = await import('../src/sandbox/station/index.ts')
hooks.deregister()

const bridge = new URL('data:text/javascript,' + encodeURIComponent(`
  import { registerHooks } from 'node:module'
  import { parentPort, workerData } from 'node:worker_threads'
  registerHooks({ resolve: ${resolve.toString()} })
  globalThis.self = { postMessage(data, options) { parentPort.postMessage(data, options.transfer) } }
  await import(workerData)
`))

function rig(t, Worker) {
  const old = globalThis.Worker
  globalThis.Worker = Worker
  t.mock.getter(navigator, 'hardwareConcurrency', () => 8)
  const engine = new NullEngine(), scene = new Scene(engine)
  const material = new ShaderMaterial('porcelain', scene, { vertex: '', fragment: '' }, {})
  scene.metadata = { finish: { material, update() {}, dispose() {} } }
  const order = prepareStation(), station = createStation(scene, order)
  const casters = station.root.getChildMeshes().filter(m => m.name.endsWith('.hull'))
  t.after(() => {
    if (old === undefined) delete globalThis.Worker
    else globalThis.Worker = old
    station.dispose()
    scene.dispose()
    engine.dispose()
  })
  return { scene, material, station, casters, order }
}

test('a saved rendezvous and repeated approaches use the original two shadow casters with every channel intact',
  { timeout: 30_000 }, async t => {
    t.mock.timers.enable({ apis: ['setTimeout'] })
    const posted = Promise.withResolvers()
    let active = 0
    const { station, scene, material, casters } = rig(t, class {
      constructor(url) {
        active++
        this.thread = new Thread(bridge, { workerData: url.href })
        this.thread.on('message', data => { this.onmessage({ data }); posted.resolve() })
        this.thread.on('error', posted.reject)
      }
      terminate() { active--; void this.thread.terminate() }
    })
    assert.equal(active, 1)
    assert.equal(station.prepare(), false)
    assert.equal(casters.length, 2)
    await posted.promise
    assert.equal(active, 0)
    assert.equal(station.prepare(), true)
    const direct = createStation(scene)
    const reference = direct.root.getChildMeshes().filter(m => m.name.endsWith('.hull'))
    for (const [i, mesh] of casters.entries()) {
      assert.equal(mesh.material, material)
      assert.equal(mesh.receiveShadows, true)
      assert.equal(mesh.name, reference[i].name)
      assert.ok(mesh.getTotalVertices() > 40_000)
      assert.deepEqual(mesh.getIndices(), reference[i].getIndices())
      for (const kind of ['position', 'normal', 'uv', 'uv2', 'color'])
        assert.deepEqual(mesh.getVerticesData(kind), reference[i].getVerticesData(kind))
      for (const kind of ['bent', 'transfer']) assert.equal(mesh.isVerticesDataPresent(kind), false)
    }
    const buffers = casters.map(mesh => mesh.geometry)
    const rotor = station.root.getChildTransformNodes().find(node => node.name === 'station.habitat')
    for (const [seconds, range, lens] of [[0, 42, 120], [1, 22_100, 240], [1.2, 21_672, 340],
      [2, 15, 1e6], [2.1, 15, 60], [350, 1e6, 1e6], [4, 1200, 120]]) {
      station.root.setEnabled(range < 22000 && lens < 300000)
      assert.equal(station.prepare(), true)
      station.update(seconds)
      assert.equal(rotor.rotation.z, .18 + seconds * (2 * Math.PI) / 52)
      casters.forEach((mesh, i) => {
        assert.equal(mesh.geometry, buffers[i])
        assert.equal(mesh.isEnabled(), station.root.isEnabled())
      })
    }
    assert.equal(active, 0)
    direct.dispose()
  })

test('a stalled worker falls back only after the renderer can receive the order', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  let worker
  const { station, casters } = rig(t, class {
    constructor() { worker = this }
    terminate() { this.stopped = true }
  })
  t.mock.timers.tick(3000)
  assert.equal(station.prepare(), false)
  t.mock.timers.tick(2000)
  assert.equal(worker.stopped, true)
  worker.onmessage({ data: {} })
  assert.equal(station.prepare(), true)
  assert.ok(casters.every(mesh => mesh.getTotalVertices() > 40_000))
})

test('losing the scene closes the order and ignores late station buffers', t => {
  let worker
  const { station, order } = rig(t, class {
    constructor() { worker = this }
    terminate() { this.stopped = true }
  })
  station.dispose()
  assert.equal(worker.stopped, true)
  worker.onmessage({ data: {} })
  assert.equal(order.take(), undefined)
})
