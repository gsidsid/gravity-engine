import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { Scene } from '@babylonjs/core/scene.js'
import { ahead, frameEdges, groups, inFrame, order, passage, shrubSpan } from '../src/sandbox/genesis/order.ts'
import { canopy, shootMap } from '../src/sandbox/land/canopy.ts'
import { opacity } from '../src/sandbox/land/crownLight.ts'
import { grid } from '../src/sandbox/land/field.ts'
import { combine, prepare, sow } from '../src/sandbox/land/sowing.ts'
import { advance, finish } from '../src/sandbox/view/slices.ts'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { woods, studyWoods } = await import('../src/sandbox/genesis/woods.ts')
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

test('a measured silhouette survives survey changes in the same world, never a cancelled or different world', (t) => {
  const original = globalThis.Worker
  globalThis.Worker = class {
    closed = 0
    postMessage(job) { this.request = job }
    terminate() { this.closed++ }
  }
  t.after(() => {
    if (original === undefined) delete globalThis.Worker
    else globalThis.Worker = original
  })
  const first = studyWoods(40)
  const data = { habits: Uint8Array.of(12, 34), ids: [], grown: [], ms: 0 }
  assert.equal(first.worker.request.measured, false)
  first.worker.onmessage({ data })
  assert.equal(first.habits, data.habits)
  first.stop()
  first.stop()
  assert.equal(first.worker.closed, 1)
  const other = studyWoods(41)
  assert.equal(other.habits, undefined)
  other.stop()
  other.worker.onmessage({ data })
  const next = studyWoods(40)
  assert.equal(next.habits, data.habits)
  assert.equal(next.worker.request.measured, true)
  next.stop()
})

test('the two sowing lanes deliver exact shared colours and silhouette opacity', () => {
  const axis = Float64Array.from({ length: 11 }, (_, i) => (i - 5) * 160)
  const vertices = new Float32Array(121 * 4), biomes = new Float32Array(121 * 8)
  for (let i = 0; i < 121; i++) {
    vertices.set([120, 0.71, 0.1, 285], i * 4)
    biomes.set([0.12, 0.79, 0.09, 0, 0, 0, 0, 0], i * 8)
  }
  const seat = { step: 16, heights: new Float32Array(81 ** 2).fill(120) }
  const data = { theme: 'meadow', seed: 444, axis, vertices, biomes, seat, at: [73, -28] }
  const input = { data, climate: grid(data).climate, lanes: 2 }
  const a = finish(prepare({ ...input, lane: 0, shoots: 64 }))
  const b = finish(prepare({ ...input, lane: 1, atlas: 256 }))
  const crop = finish(combine([a, b]))
  const pixels = finish(canopy(256))
  assert.ok(crop.patches.length)
  assert.deepEqual(crop.atlas, pixels)
  assert.deepEqual(crop.alpha, opacity({ size: 256, pixels }))
  assert.deepEqual(crop.shoots, finish(shootMap(64)))
})

test('the first actual stand starts the sheets once, and only a live wait can wake the scheduler', (t) => {
  const original = globalThis.Worker
  globalThis.Worker = class {}
  t.after(() => {
    if (original === undefined) delete globalThis.Worker
    else globalThis.Worker = original
  })
  const site = { seat: { cover: Uint8Array.of(0, 0, 150) } }
  let starts = 0, wakes = 0, cancel
  const wake = () => wakes++
  const begin = () => {
    const jobs = []
    const create = () => {
      const job = { postMessage(request) { this.request = request }, terminate() { this.closed = true } }
      jobs.push(job)
      return job
    }
    const task = sow(site, new Float32Array(), undefined, 1536, create,
      stop => { cancel = stop; return () => {} }, 512, () => starts++)
    assert.equal(advance(task, 1000, undefined, wake), false)
    assert.equal(jobs.filter(job => job.request.shoots).length, 1)
    assert.equal(jobs.filter(job => job.request.atlas).length, 1)
    return { jobs, task }
  }
  const stale = begin()
  cancel()
  const tree = { data: { patches: [{}] } }
  for (const job of stale.jobs) job.onmessage(tree)
  stale.task.return()
  assert.deepEqual([starts, wakes], [0, 0])
  const current = begin()
  for (const job of current.jobs) {
    assert.equal(wakes, 0)
    job.onmessage(tree)
    assert.equal(job.closed, true)
    assert.equal(starts, 1)
  }
  assert.equal(wakes, 1)
  current.task.return()
  const failed = begin()
  failed.jobs[0].onerror()
  for (const job of failed.jobs) job.onmessage(tree)
  assert.deepEqual([starts, wakes], [1, 2])
  failed.task.return()
})

test('sowing yields while copying a large survey, transfers only owned bytes and leaves the live arrays attached', (t) => {
  const original = globalThis.Worker
  globalThis.Worker = class {}
  t.after(() => {
    if (original === undefined) delete globalThis.Worker
    else globalThis.Worker = original
  })
  const shared = new ArrayBuffer(4096)
  const data = {
    axis: new Float64Array(shared, 8, 3).fill(3),
    south: new Float64Array(shared, 32, 3).fill(9),
    vertices: new Float32Array(shared, 128, 36).fill(17),
    biomes: new Float32Array(shared, 384, 72).fill(0.3),
    soils: new Uint8Array(shared, 768, 108).fill(72),
    seat: { step: 16, heights: new Float32Array(300 ** 2).fill(12), cover: new Uint8Array(300 ** 2 * 27).fill(151) },
  }
  const climate = new Float32Array(shared, 1024, 36).fill(20)
  const jobs = []
  const create = () => ({
    postMessage(request, transfer) {
      const packet = structuredClone(request, { transfer })
      const buffers = transfer.filter(x => x instanceof ArrayBuffer)
      assert.equal(buffers.length, 6)
      assert.ok(buffers.every(buffer => buffer.byteLength === 0))
      assert.equal(transfer.length, 6 + (packet.inputs?.length ?? Number(!!packet.output)))
      jobs.push(packet)
    },
    terminate() {},
  })
  const task = sow(data, climate, undefined, 0, create, () => () => {})
  assert.equal(advance(task, 0), false)
  assert.equal(jobs.length, 0, 'the first slice cannot copy the entire survey')
  assert.equal(advance(task, 1000), false)
  assert.ok(jobs.length)
  for (const job of jobs) {
    assert.deepEqual(job.data, data)
    assert.deepEqual(job.climate, climate)
    assert.equal(job.data.axis.buffer.byteLength, data.axis.byteLength)
  }
  assert.equal(data.seat.cover.byteLength, 300 ** 2 * 27)
  assert.equal(shared.byteLength, 4096)
  task.return()
})
