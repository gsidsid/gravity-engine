import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { Scene } from '@babylonjs/core/scene.js'
import { ahead, frameEdges, groups, inFrame, order, passage, shrubSpan } from '../src/sandbox/genesis/order.ts'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { woods } = await import('../src/sandbox/genesis/woods.ts')
hooks.deregister()

const pixel = 2 * Math.tan(0.4) / (1080 * (2 / 3))
function eye(x, roll = 0) {
  const gaze = new Vector3(0, 0, -1)
  const up = new Vector3(Math.sin(roll), Math.cos(roll), 0)
  const view = Matrix.LookAtRH(Vector3.Zero(), gaze, up)
  const screen = view.multiply(Matrix.PerspectiveFovRH(0.8, 16 / 9, 0.1, 6000))
  return { x, y: 0, z: 0, gaze, pixel, cone: 1.2, edges: frameEdges(screen.m) }
}

test('a 535 m/s crossing keeps the current and next crowns, including the far edge and small plants', () => {
  const now = eye(0)
  for (const speed of [535, 1605, 2140]) {
    const step = speed / 25
    const target = passage(now, eye(-step))
    assert.ok(target.x > 0 && target.x < step)
    assert.ok(target.travel >= ahead)
    const roots = [], spans = []
    for (const camera of [now, eye(step, 0.032)]) {
      assert.ok(inFrame(camera, target, target.swing))
      // Both edges of the view, including a shrub almost at two pixels.
      for (const dir of [-1, 1]) {
        for (const d of [40, 225, 389, 1800, 3859]) {
          const edge = Math.atan(Math.tan(0.4) * 16 / 9) * 0.999
          const shrub = d === 389
          roots.push(camera.x + dir * Math.sin(edge) * d, 0, -Math.cos(edge) * d, shrub ? 1 : 12)
          spans.push(shrub ? shrubSpan(1, 0.34) : 0)
        }
      }
    }
    const trees = Float32Array.from(roots)
    const list = order(trees, target, 3900, Uint8Array.from(spans), groups(trees))
    assert.deepEqual(Array.from(list).sort((a, b) => a - b), spans.map((_, i) => i))
  }
})

test('a camera cut, bank or missing lens cannot steer the next forest order', () => {
  const now = eye(25)
  for (const before of [undefined, eye(-700), eye(0, 2), { ...eye(0), edges: undefined }])
    assert.equal(passage(now, before), now)
  const target = passage(now, eye(0))
  assert.ok(!inFrame(target, eye(50, 0.2), target.swing))
  assert.deepEqual([now.x, now.y, now.z], [25, 0, 0])
})

test('a worker result covers the following frame without a second upload or a stationary retry loop', (t) => {
  const engine = new NullEngine(), scene = new Scene(engine)
  engine.createRawTexture2DArray = (data, w, h, layers, ...options) =>
    engine.createRawTexture(data, w, h, ...options)
  const workers = new Map(), original = globalThis.Worker
  globalThis.Worker = class {
    sent = []
    constructor(url) { workers.set(url.pathname.split('/').at(-1), this) }
    postMessage(job) { this.sent.push(job) }
    terminate() {}
  }
  const stand = { x: 0, yMin: 0, yMax: 12, z: 1200, trees: Float32Array.of(0, 0, 1200, 12, 0, 0, 0.2, 0) }
  const material = { setTexture() { return this } }
  const forest = woods(scene, [stand], new Mesh('Canopy', scene), material, () => material, 4101)
  t.after(() => {
    forest.dispose()
    scene.dispose()
    engine.dispose()
    if (original === undefined) delete globalThis.Worker
    else globalThis.Worker = original
  })
  scene.activeCamera = new FreeCamera('Eye', Vector3.Zero(), scene)
  const worker = workers.get('order.worker.ts')
  const { trees, spans, far } = worker.sent.shift()
  const reply = () => worker.onmessage({ data: order(trees, worker.sent.shift().eye, far, spans) })
  const draw = x => forest.update(x, 0, 0, { x: 0, y: 0, z: 1 }, 0.8)
  let writes = 0
  engine.updateDynamicVertexBuffer = () => writes++
  draw(0)
  reply()
  draw(56)
  reply()
  assert.equal(worker.sent.length, 0)
  const before = writes
  draw(112)
  assert.equal(writes, before)
  assert.equal(worker.sent.length, 1)
  reply()
  draw(112)
  assert.equal(worker.sent.length, 0)
  draw(-230)
  assert.ok(writes > before + 1, 'the cut triggers a fresh synchronous cover')
})
