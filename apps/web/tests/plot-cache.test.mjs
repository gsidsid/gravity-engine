import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Scene } from '@babylonjs/core/scene.js'
import { parkedCraft, plotCache } from '../src/sandbox/renderer/plotCache.ts'
import { bladeBytes, span, steps, longest, vertexBytes } from '../src/sandbox/genesis/pasture.ts'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { lawn } = await import('../src/sandbox/genesis/lawn.ts')
hooks.deregister()

test('the ship must dwell in the survey, even if frames are slow or the view is locked', () => {
  const parked = parkedCraft()
  const pos = { x: 7, y: -120, z: 0 }
  for (let i = 0; i < 40; i++) {
    pos.z += 3
    assert.equal(parked(pos, 200), false)
  }
  assert.equal(parked(pos, 2000), false)
  for (let i = 0; i < 5; i++) parked(pos, 33)
  assert.ok(parked(pos, 33))
  pos.y -= 1
  assert.equal(parked(pos, 16), false)
})

test('returning a mesh transfers ownership, eviction is bounded by nodes and bytes', () => {
  const gone = []
  const cache = plotCache(2, 50, p => gone.push(p))
  cache.keep('p', 'a', 27)
  cache.keep('q', 'b', 29)
  assert.deepEqual(gone, ['a'])
  assert.equal(cache.bytes, 29)
  cache.keep('r', 'c', 9)
  cache.keep('s', 'd', 8)
  assert.equal(cache.take('q'), undefined)
  assert.equal(cache.take('s'), 'd')
  assert.equal(cache.bytes, 9)
  cache.keep('s', 'oversize', 60)
  cache.keep('q', 'new', 12)
  cache.trim(1)
  assert.equal(cache.size, 1)
  assert.equal(cache.bytes, 12)
  cache.trim()
  assert.deepEqual(gone, ['a', 'b', 'oversize', 'c', 'new'])
  assert.equal(cache.bytes, 0)
})

function meadow(t) {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  const root = new TransformNode('Survey', scene)
  const jobs = [], uploads = []
  let now = 0
  t.mock.method(performance, 'now', () => now)
  const Worker = globalThis.Worker
  globalThis.Worker = class {
    postMessage(task) { jobs.push({ task, worker: this }) }
    terminate() {}
  }
  engine.getDeltaTime = () => 40
  engine.updateTextureData = (_, data, x, y, side) => {
    if (side === steps + 1) uploads.push({ x, y, data: data.slice() })
  }
  const texture = RawTexture.CreateRGBATexture(new Uint8Array(16), 2, 2, scene, false)
  const data = {
    theme: 'meadow', seed: 26, axis: new Float64Array([-4096, 4096]),
    vertices: Float32Array.from(Array(4).fill([0, .47, .03, 288]).flat()),
  }
  const common = { defines: [], uniforms: [], samplers: [] }
  const grass = lawn(root, data, new Float32Array(16), common, texture, new Vector3(0, 0, 128), texture, true)
  let disposed = false
  const dispose = () => { if (!disposed) grass.dispose(); disposed = true }
  t.after(() => {
    dispose()
    scene.dispose()
    engine.dispose()
    if (Worker) globalThis.Worker = Worker
    else delete globalThis.Worker
  })
  const update = (x = 2, y = 4.5) => {
    now += 40
    grass.update(x, y, 2, .00085)
  }
  const finish = ({ worker, task }, draw = true) => {
    const order = task.sow ?? task.afar
    if (order) {
      const count = draw ? 1 : 0
      const blades = new Uint8Array(bladeBytes * count).fill(255)
      const plot = { id: order.id, level: order.level ?? order.ring, count, blades: blades.buffer,
        ranks: new Uint32Array(33).fill(count),
        sight: { minimum: .0003, counts: new Uint32Array(65).fill(count), tallest: longest, thin: 0 } }
      worker.onmessage({ data: { plot, ms: 1 } })
    } else {
      worker.onmessage({ data: { strewn: { id: task.strew.id, indices: new Uint16Array() }, ms: 1 } })
    }
  }
  const claim = match => {
    for (let i = 0; i < 1000 && jobs.length; i++) {
      const at = jobs.findIndex(({ task }) => match(task))
      if (at !== -1) return jobs.splice(at, 1)[0]
      finish(jobs.shift(), false)
    }
    assert.fail('no matching worker request')
  }
  const center = (level, i = 0) => claim(({ sow }) => sow?.i === i && sow.j === 0 && sow.level === level)
  return { scene, grass, uploads, jobs, root, update, finish, claim, center, dispose }
}

test('a round trip across a wrapped height slot reuses blades, rejects stale work and follows the ground', t => {
  const { update, center, finish, scene, grass, uploads, root } = meadow(t)
  update()
  finish(center(1))
  for (let i = 0; i < 6; i++) update()
  const original = scene.getMeshByName('Lawn plot')
  assert.ok(original.isEnabled())
  update(2, 1)
  const abandoned = center(0)
  update(2 + 32 * span)
  assert.ok(!original.isEnabled() && !original.isDisposed())
  assert.ok(grass.stats.dormantBytes > 0 && grass.stats.bytes >= grass.stats.dormantBytes)
  finish(center(1, 32))
  const zero = () => uploads.filter(u => u.x === 0 && u.y === 0)
  const before = zero()
  assert.ok(before.length >= 2)
  assert.notEqual(before[0].data[1], before.at(-1).data[1])
  update()
  assert.equal(zero().length, before.length + 1, 'same heights still require restoring the wrapped slot')
  assert.deepEqual(zero().at(-1).data, before[0].data)
  assert.equal(grass.stats.resumed, 1)
  assert.ok(original.isEnabled())
  finish(abandoned)
  assert.ok(original.isEnabled() && !original.isDisposed(), 'the old finer request has no owner')
  update(2, 1200)
  grass.drawn.height = () => 27
  update(2, 31.5)
  assert.ok(original.isEnabled())
  assert.ok(original.getBoundingInfo().boundingBox.minimum.y > 25)
  update(2, 1200)
  root.position.x -= 100
  update(102, 1200)
  assert.ok(original.isDisposed())
  assert.equal(grass.stats.dormantBytes, 0)
})

test('a distant ring is disabled in orbit, returns at once and releases with the survey', t => {
  const { update, claim, finish, scene, grass, dispose } = meadow(t)
  update(2, 55)
  finish(claim(t => !!t.afar))
  for (let i = 0; i < 7; i++) update(2, 55)
  const field = scene.getMeshByName('Lawn field')
  assert.ok(field.isEnabled())
  update(2, 1600)
  assert.ok(!field.isDisposed() && !field.isEnabled())
  assert.ok(grass.stats.dormantBytes > 0)
  update(2, 55)
  assert.equal(grass.stats.dormantBytes, 0)
  assert.ok(field.isEnabled())
  update(2, 1600)
  dispose()
  assert.ok(field.isDisposed())
})

test('fallen leaves return even if they left sight before the surrounding blades', t => {
  const { update, claim, center, finish, scene, grass } = meadow(t)
  update()
  finish(center(1))
  const { worker, task } = claim(({ strew }) => strew?.i === 0 && strew.j === 0)
  const strewn = { id: task.strew.id, mesh: new ArrayBuffer(3 * vertexBytes), indices: Uint16Array.of(0, 1, 2) }
  worker.onmessage({ data: { strewn, ms: 1 } })
  for (let i = 0; i < 7; i++) update()
  const leaf = scene.getMeshByName('Litter plot')
  assert.ok(leaf.isEnabled())
  update(25)
  assert.ok(!leaf.isEnabled() && !leaf.isDisposed())
  assert.equal(grass.stats.dormantBytes, strewn.mesh.byteLength + strewn.indices.byteLength)
  update(202, 900)
  update()
  assert.ok(leaf.isEnabled())
  assert.equal(grass.stats.dormantBytes, 0)
})

test('a fast crossing retires the old plot without retaining an orbital copy', t => {
  const { update, center, finish, scene, grass, root } = meadow(t)
  update()
  finish(center(1))
  const original = scene.getMeshByName('Lawn plot')
  root.position.x -= 200
  update(202)
  assert.ok(original.isDisposed())
  assert.equal(grass.stats.dormantBytes, 0)
})
