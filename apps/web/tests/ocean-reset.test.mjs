import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { Scene } from '@babylonjs/core/scene.js'
import { createCascade } from '../src/sandbox/ocean/cascades.ts'
import { seas } from '../src/sandbox/ocean/liquids.ts'

// The lighting pipeline needs a real GPU. Supply only its weather while
// exercising production transforms, spectrum evaluation and texture uploads.
const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/[.](ts|js|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
  load(url, context, next) {
    if (url.endsWith('/sandbox/light/pipeline.ts'))
      return { format: 'module', shortCircuit: true, source: 'export const pipelineOf = s => s.metadata?.light' }
    if (url.endsWith('/sandbox/ocean/index.ts'))
      return { format: 'module-typescript', shortCircuit: true, source: 'import.meta.env = {DEV:false}\n' + readFileSync(new URL(url), 'utf8') }
    return next(url, context)
  },
})
const { createOcean } = await import('../src/sandbox/ocean/index.ts').finally(() => hooks.deregister())
const { WaveMaps } = await import('../src/sandbox/ocean/mipmaps.ts')

const frame = (time, wind, power = 0) => ({
  time, wind, power, offset: [0, 0], clearance: 5, waves: [[1, 0, 1.4, 74, .3]], sun: Vector3.Up(),
})
const cold = { ...frame(0, [5, 0, -1]), air_k: 245 }
const storm = { ...frame(0, [-7, 0, 29]), clearance: 11000 }
const bytesChanged = (a, b) => a.reduce((n, v, i) => n + (v !== b[i]), 0)

for (const key of ['ocean', 'estuary']) test('a weather change at the same second restores fresh seas in the ' + key, t => {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  scene.metadata = { light: { frame: { weather: { rain: 0 } } } }
  const pixels = new Map()
  let uploads = 0
  // Capture the three CPU payloads at the dispatch boundary. The GPU
  // test in ocean/mipmaps.test.mjs checks every byte of the mip chains.
  t.mock.method(WaveMaps.prototype, 'upload', function () {
    for (const { texture, cascade } of this.layers) texture.update(cascade.pixels)
  })
  const put = RawTexture.prototype.update
  t.mock.method(RawTexture.prototype, 'update', function (data) {
    uploads++
    pixels.set(this, data.slice())
    return put.call(this, data)
  })
  const ocean = createOcean(scene, seas[key])
  const water = scene.getMaterialByName('Swell and whitecaps')
  const open = () => water.options.defines.includes('OPEN_WATER true')
  const wake = () => water.options.defines.includes('ACTIVE_WAKE true')
  assert.ok(!water.options.samplers.includes('mirrorMap'))
  assert.ok(!water.options.samplers.includes('early') && !water.options.samplers.includes('late'))
  const names = ['long_', 'middle_', 'fine_']
  const images = m => names.map(n => pixels.get(m._textures[n]))
  const spray = scene.getMeshByName('Entrained water')
  t.after(() => { ocean.dispose(); scene.dispose(); engine.dispose() })
  ocean.update(cold)
  const before = images(water), count = uploads
  const meshes = [...scene.meshes], textures = [...scene.textures]
  ocean.update(cold)
  assert.equal(uploads, count, 'an ordinary pause repeats no uploads')
  assert.ok(water._vectors4.ice.x > .5)
  assert.equal(open(), false)
  assert.equal(wake(), false)
  ocean.restart()
  ocean.update(storm)
  const after = images(water)
  assert.deepEqual(scene.meshes, meshes)
  assert.deepEqual(scene.textures, textures)
  const fresh = createOcean(scene, seas[key])
  fresh.update(storm)
  const reference = images(fresh.root.getChildMeshes().find(m => m.name === 'Open water').material)
  for (let i = 0; i < names.length; i++) {
    const changed = bytesChanged(before[i], reference[i]), wrong = bytesChanged(after[i], reference[i])
    t.diagnostic(names[i] + ' altered bytes ' + changed + ', still stale ' + wrong)
    assert.ok(changed > 5000)
    assert.equal(wrong, 0, names[i])
  }
  fresh.dispose()
  assert.equal(water._vectors4.ice.x, 0, 'no residual frozen water on a high arrival')
  assert.equal(open(), true)
  assert.equal(wake(), false)
  // A held frame must keep its propulsion marks, even if thrust has stopped.
  ocean.update(frame(.25, cold.wind, .95))
  assert.ok(spray.isEnabled())
  ocean.update(frame(.25, cold.wind))
  assert.ok(spray.isEnabled())
  assert.equal(open(), false)
  assert.equal(wake(), true)
  ocean.restart()
  ocean.update(frame(.25, cold.wind))
  assert.ok(!spray.isEnabled())
  assert.equal(water._vectors4.seaState.w, 0)
  assert.equal(open(), true)
  // Every nonzero disturbance restores the wake. Any ice gradient can
  // cross the camera with a warm origin and needs the complete shader.
  for (const [name, components] of [['ice', 'xyz'], ['impact', 'y'], ['seaState', 'w'], ['stir', 'w']]) {
    const saved = water._vectors4[name]
    for (const component of components) {
      const changed = saved.clone()
      changed[component] = .000001
      water.setVector4(name, changed)
      assert.equal(open(), false, name + '.' + component)
      assert.equal(wake(), name !== 'ice')
      water.setVector4(name, saved)
      assert.equal(open(), true)
      assert.equal(wake(), false)
    }
  }
  const lakes = water._vectors4Arrays.lake.slice()
  lakes.splice(-4, 4, 17, -43, 132, 1)
  water.setArray4('lake', lakes)
  assert.equal(open(), false)
  assert.equal(wake(), false)
  lakes[lakes.length - 1] = 0
  water.setArray4('lake', lakes)
  assert.equal(open(), true)
  const impact = { ...cold, contact: { time: 0, speed: 2 } }
  ocean.update(impact)
  ocean.restart()
  ocean.update({ ...impact, offset: [345, -255] })
  assert.deepEqual(water._vectors2.contactPoint.asArray(), [0, 0])
})

test('a new flight can revisit a hidden FFT tick without inheriting its foam', () => {
  for (let i = 0; i < 3; i++) {
    const running = createCascade(seas.ocean, i), fresh = createCascade(seas.ocean, i)
    for (let n = 0; n <= 8; n++) running.step(12 + n / 16, -14, 18, false)
    running.reset()
    running.step(12.5, 7, 2, false)
    running.step(12.5, 7, 2)
    fresh.step(12.5, 7, 2)
    assert.equal(bytesChanged(running.pixels, fresh.pixels), 0)
    assert.equal(running.variance, fresh.variance)
  }
})
