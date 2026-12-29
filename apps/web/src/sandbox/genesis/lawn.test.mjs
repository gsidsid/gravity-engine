import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture.js'
import { bladeBytes, span, thinning } from './pasture.ts'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { lawn, nearbyTrees, feet, crowns, shedders } = await import('./lawn.ts')
const { lawned } = await import('../land/stands.ts')
hooks.deregister()

function meadow(t, cores = 4) {
  const original = globalThis.Worker
  const descriptor = Object.getOwnPropertyDescriptor(navigator, 'hardwareConcurrency')
  const workers = [], jobs = []
  let now = 0
  t.mock.method(performance, 'now', () => now)
  Object.defineProperty(navigator, 'hardwareConcurrency', { configurable: true, value: cores })
  globalThis.Worker = class {
    constructor() { workers.push(this) }
    postMessage(task) { jobs.push({ worker: this, task }) }
    terminate() { this.stopped = true }
  }
  const engine = new NullEngine()
  engine.getDeltaTime = () => 30
  engine.updateTextureData = () => {}
  const scene = new Scene(engine)
  const root = new TransformNode('Turf', scene)
  const texture = RawTexture.CreateRGBATexture(new Uint8Array(16), 2, 2, scene, false)
  const data = {
    theme: 'meadow',
    seed: 26,
    axis: new Float64Array([-4096, 4096]),
    vertices: Float32Array.from(Array(4).fill([0, 0.47, 0.03, 288]).flat()),
  }
  const common = { defines: [], uniforms: [], samplers: [] }
  const grass = lawn(root, data, new Float32Array(16), common, texture, 128, texture, true)
  t.after(() => {
    grass.dispose()
    scene.dispose()
    engine.dispose()
    if (descriptor) Object.defineProperty(navigator, 'hardwareConcurrency', descriptor)
    else delete navigator.hardwareConcurrency
    if (original) globalThis.Worker = original
    else delete globalThis.Worker
  })
  const deliver = (job, count = 1) => {
    assert.ok(jobs.includes(job))
    jobs.splice(jobs.indexOf(job), 1)
    const { worker, task: { sow, afar, strew } } = job
    if (strew) {
      const strewn = { id: strew.id, mesh: new ArrayBuffer(0), indices: new Uint16Array() }
      worker.onmessage({ data: { strewn, ms: 5 } })
      return
    }
    const { id, level = 0 } = sow ?? afar
    const plot = { id, level, count, blades: new ArrayBuffer(count * bladeBytes), ranks: new Uint32Array(33).fill(count) }
    worker.onmessage({ data: { plot, ms: 5 } })
  }
  const answer = (worker, keep) =>
    deliver(jobs.find((job) => job !== keep && (!worker || job.worker === worker)), 0)
  return { scene, workers, jobs, deliver, answer, update(x = 0, y = 8, ms = 30) {
    now += ms
    grass.update(x, y, x, 0.00085)
  } }
}

test('the lawn only queues geometry and rejects plots from the previous view', (t) => {
  const { scene, jobs, answer, deliver, update } = meadow(t)
  update(2, 1)
  const stale = jobs.find(({ task }) => task.sow)
  assert.ok(stale)
  assert.ok(!scene.textures.some((texture) => texture.name === 'Lawn • chart'))
  update(1800, 1)
  deliver(stale)
  assert.equal(scene.getMeshByName('Lawn plot'), null)
  for (let n = 0; n < 40 && jobs.length; n++) {
    assert.ok(jobs.every(({ task }) => task.sow || task.afar || task.strew))
    answer()
  }
})

test('an extra hand starts only on a sustained backlog with eight cores, then retires', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { workers, jobs, answer, update } = meadow(t, 8)
  update()
  update(0, 8, 380)
  answer()
  assert.equal(workers.length, 1)
  update()
  answer()
  assert.equal(workers.length, 2)
  assert.equal(jobs.length, 6, 'the second worker shares the existing in-flight limit')
  update(0, 2000)
  answer(workers[1])
  t.mock.timers.tick(800)
  assert.equal(workers[1].stopped, true)
  assert.ok(!workers[0].stopped)
})

test('a smaller machine keeps one worker even on a sustained backlog', (t) => {
  const { workers, update, answer } = meadow(t, 6)
  update()
  update(0, 8, 500)
  answer()
  assert.equal(workers.length, 1)
})

for (const fineFirst of [true, false]) test('two lawn workers retain the best plot when ' +
  (fineFirst ? 'fine' : 'coarse') + ' blades arrive first', (t) => {
  const { jobs, answer, deliver, update, scene } = meadow(t, 8)
  const center = level => jobs.find(({task}) => task.sow?.i === 0 && task.sow.j === 0 && task.sow.level === level)
  // Descend at the centre of the same square, keeping its first answer
  // in flight as a second worker picks up the finer request.
  update(2, 4.5)
  for(let i=0; i<80 && !center(1); i++) answer()
  const coarse = center(1)
  assert.ok(coarse)
  update(2, 1, 500)
  answer(undefined, coarse)
  const fine = center(0)
  assert.ok(fine)
  assert.notEqual(coarse.worker,fine.worker)
  deliver(fineFirst ? fine : coarse)
  const first = scene.getMeshByName('Lawn plot')
  assert.equal(first.material.name,fineFirst ? 'Lawn 0' : 'Lawn 1')
  deliver(fineFirst ? coarse : fine)
  const shown = scene.getMeshByName('Lawn plot')
  assert.equal(shown.material.name,'Lawn 0')
  assert.equal(first.isDisposed(),!fineFirst)
  if(fineFirst) assert.equal(first,shown)
  update(2, 1)
  assert.equal(center(0),undefined)
  assert.ok(shown.isEnabled())
})

test('lawn and litter use the drawn tile in site coordinates in both renderers', (t) => {
  const requests = []
  let worker
  let stopped = false
  globalThis.Worker = class {
    postMessage(task) {
      worker = this
      requests.push(task)
    }
    terminate() {
      stopped = true
    }
  }
  t.after(() => {
    delete globalThis.Worker
  })
  const engine = new NullEngine()
  engine.updateTextureData = () => {}
  const scene = new Scene(engine)
  const root = new TransformNode('Basin', scene)
  const texture = () => RawTexture.CreateRGBATexture(new Uint8Array(4), 1, 1, scene, false)
  const cover = texture(),
    terrain = texture()
  const data = {
    theme: 'alpine',
    seed: 7,
    port: true,
    axis: new Float64Array([-4096, 4096]),
    vertices: new Float32Array(16),
  }
  const common = { defines: [], uniforms: [], samplers: [] }
  try {
    for (const traced of [false, true]) {
      const grass = lawn(root, data, new Float32Array(16), common, cover, 128, terrain, traced)
      for (const mat of grass.materials) {
        assert.ok(mat.options.samplers.includes('terrain'))
        assert.ok(mat.getActiveTextures().includes(terrain))
        const { vertexSource, fragmentSource } = mat.shaderPath
        assert.match(vertexSource, /rooted\(point,point\+site\)/)
        assert.match(vertexSource, /drawnGround\(p.xz,p.y\)/)
        assert.equal(fragmentSource.includes('lumenSurface('), traced)
        assert.equal(fragmentSource.includes('gl_FragColor=grassLight('), !traced)
        if (!traced) assert.doesNotMatch(fragmentSource, /prevailing\.z/)
      }
      if (!traced) {
        // No sowing on the apron or in orbit. Start again beyond the port.
        grass.update(0, 1, 0)
        grass.update(-2600, 3100, 0)
        assert.equal(grass.stats.plots, 0)
        assert.equal(requests.length, 0)
        grass.drawn.height = () => 875
        grass.update(-2600, 876, 0)
        const first = requests.find((task) => task.sow)
        assert.equal(first.sow.ground[0], 875)
        const { id, level, i, j } = first.sow
        const plot = {
          id,
          level,
          count: 1,
          blades: new ArrayBuffer(bladeBytes),
          ranks: new Uint32Array(33).fill(1),
        }
        worker.onmessage({ data: { plot, ms: 1 } })
        const mesh = scene.getMeshByName('Lawn plot')
        grass.update((i + 0.5) * span, 876, (j + 2.5) * span + thinning.reach)
        assert.ok(!mesh.isEnabled() && !mesh.isDisposed())
        grass.update(-2600, 876, 0)
        assert.ok(mesh.isEnabled())
      }
      grass.dispose()
      if (!traced) assert.ok(stopped)
    }
  } finally {
    scene.dispose()
    engine.dispose()
  }
})

test('grass follows climate and sampler support, ignoring the old mode switch', (t) => {
  globalThis.location = { search: '' }
  globalThis.Worker = class {}
  t.after(() => {
    delete globalThis.location
    delete globalThis.Worker
  })
  const caps = {
    textureFloat: true,
    maxTexturesImageUnits: 8,
    maxVertexTextureImageUnits: 7,
    maxCombinedTexturesImageUnits: 10,
  }
  const scene = { getEngine: () => ({ version: 2, getCaps: () => caps }) }
  // Four numbers for a place. The third is its warmth.
  const warm = new Float32Array([0, 0, 290, 0]), frozen = new Float32Array([0, 0, 230, 0])
  for (const biome of ['meadow', 'alpine', 'marsh']) assert.ok(lawned(scene, warm, biome))
  assert.ok(!lawned(scene, frozen, 'ice'))
  for (const biome of ['badlands', 'dune']) assert.ok(!lawned(scene, warm, biome))
  globalThis.location.search = '?lawn=old'
  assert.ok(lawned(scene, warm, 'meadow'))
  globalThis.location.search = ''
  caps.maxVertexTextureImageUnits--
  assert.ok(!lawned(scene, warm, 'meadow'))
})

test('lazy roots, crown cover and litter match the full survey across patch edges and revisits', () => {
  const patch = (x, z, trees) => ({ x, z, trees: Float32Array.from(trees.flatMap(
    ([a, b, h, kind]) => [a, 30, b, h, 0, 0, 0, kind])) })
  const woods = [
    patch(-192, -192, [[-1, -0.25, 22, 0], [-10, -7, 18, 1]]),
    patch(192, 192, [[2, 3, 23, 1], [383.999999, 2, 18, 2]]),
    patch(576, 192, [[384.5, 1, 28, 0]]),
  ]
  const local = nearbyTrees(woods), all = [feet(woods), crowns(woods), shedders(woods)]
  assert.ok(local.feet(2, 3) > 0)
  assert.ok(local.crowns(2, 3) > 0)
  for (const x of [-0.1, 0, 1, 383, 384.25, ...Array.from({ length: 22 }, (_, i) => i * 193), -0.1, 384])
    for (const z of [-1, 0.1, 4, 12]) {
      assert.equal(local.feet(x, z), all[0](x, z))
      assert.equal(local.crowns(x, z), all[1](x, z))
      assert.deepEqual(local.shedders(x, z), all[2](x, z))
    }
})

test('a stem too short to affect grass is inspected once across chart evictions', () => {
  const records = Float32Array.of(128, 0, 128, 20, 0, 0, 0, 1, 128, 0, 128, 1, 0, 0, 0, 1)
  let inspected = 0
  const trees = new Proxy(records, {
    get(array, key) {
      if (key === '11') inspected++
      return Reflect.get(array, key, array)
    },
  })
  const local = nearbyTrees([{ x: 192, z: 192, trees }])
  local.feet(-2048, -2048)
  assert.equal(inspected, 0)
  for (let pass = 0; pass < 2; pass++) {
    for (const x of [127.9, 128]) for (const z of [127.9, 128]) {
      assert.ok(local.feet(x, z) > 0)
      assert.ok(local.crowns(x, z) > 0)
      assert.deepEqual(local.shedders(x, z), [1, 1])
    }
    for (let i = 0; i < 150; i++) local.feet(128 * (5 + i), -1)
  }
  assert.equal(inspected, 1)
})

test('roots and shed leaves reach across every local square edge up to their own limits', () => {
  for (const axis of [0, 2]) for (const sign of [-1, 1]) for (const edge of [-128, 0, 128]) {
    const at = off => {
      const row = [12, 0, 12, 60, 0, 0, 0, 1]
      row[axis] = edge + sign * off
      return row
    }
    const inside = at(-.001), point = [inside[0], inside[2]]
    const centre = at(0)
    for (const bounds of [{}, { x: centre[0], z: centre[2] }]) {
      const woods = [{ ...bounds, trees: Float32Array.from([7.99, 15.99, 16, 30, 190].flatMap(at)) }]
      const local = nearbyTrees(woods)
      assert.ok(local.feet(...point) > 0)
      assert.equal(local.feet(...point), feet(woods)(...point))
      assert.equal(local.crowns(...point), crowns(woods)(...point))
      assert.deepEqual(local.shedders(...point), shedders(woods)(...point))
      const outer = nearbyTrees([{ ...bounds, trees: Float32Array.from(at(15.99)) }])
      assert.ok(outer.crowns(...point) > 0)
      assert.equal(outer.feet(...point), 0)
    }
  }
})
