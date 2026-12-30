import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { Matrix } from '@babylonjs/core/Maths/math.vector.js'
import { liquids } from '../src/sandbox/light/matter.ts'
import { TerrainAir, airUniforms } from '../src/sandbox/renderer/terrainAir.ts'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (name.startsWith('.') && !/\.[a-z]+$/.test(name)) name += '.ts'
    }
    if (name.endsWith('.json')) return { ...next(name, context), importAttributes: { type: 'json' } }
    return next(name, context)
  },
})
const { Pipeline } = await import('../src/sandbox/light/pipeline.ts')
const { calmWeather } = await import('../src/sandbox/light/rain.ts')
hooks.deregister()

function fixture() {
  const terrainAir = new TerrainAir(), main = {}, w = 1504, h = 846
  const observer = Matrix.Translation(-3, 36.5, 27)
  const viewport = { x: 0, y: 0, width: 1, height: 1 }
  const camera = { viewport, minZ: .28, maxZ: 300000, getWorldMatrix: () => observer }
  const projection = Matrix.PerspectiveFovRH(.8, w / h, camera.minZ, camera.maxZ)
  const lens = [1 / projection.m[0], 1 / projection.m[5], .65 / w, -.74 / h]
  const weather = { ...calmWeather(), yard: -1, pack: [.08, 461, 981], tide: [-2045, 3] }
  const frame = { haze: [1, .917, .217, -2045], sunward: { y: .89 }, weather, cabin: 0 }
  const scene = { metadata: {}, activeCamera: camera }
  const pipeline = Object.assign(Object.create(Pipeline.prototype), {
    drawing: true, scene, terrainAir, images: { current: { main, w, h } }, engine: { _currentRenderTarget: main },
  })
  function bind() {
    const uniforms = {}
    pipeline.bindTerrainAir({
      setFloat4(name, ...v) { uniforms[name] = v },
      setMatrix(name, matrix) { uniforms[name] = Array.from(matrix.m) },
    })
    return uniforms
  }
  function prepare(view = 0, radius = 6371000) {
    terrainAir.prepare(camera, projection, lens, w, h, frame, view, radius)
    return bind()
  }
  return { frame, camera, lens, scene, projection, observer, weather, pipeline, bind, prepare }
}

const off = { airScreen: [0, 0, 0, 0] }

test('only the prepared eye in the main opaque pass can see this air', () => {
  const { scene, pipeline, prepare, bind } = fixture()
  assert.deepEqual(bind(), off)
  const primary = prepare()
  assert.deepEqual(Object.keys(primary).sort(), [...airUniforms].sort())
  assert.deepEqual(primary.airScreen, [1504, 846, .28, 300000])
  assert.deepEqual(primary.airLimits.slice(0, 3), [461, .5 / 6371000, -2040.8])
  for (const [obj, key, value] of [
    [scene, 'activeCamera', { ...scene.activeCamera }],
    [scene.metadata, 'reflectionGrain', .25], [scene.metadata, 'portCapture', true],
    [pipeline.engine, '_currentRenderTarget', {}], [pipeline, 'drawing', false],
  ]) {
    const before = obj[key]
    obj[key] = value
    assert.deepEqual(bind(), off, key)
    obj[key] = before
    assert.deepEqual(bind(), primary, key)
  }
  assert.deepEqual(prepare(1), off)
  assert.deepEqual(prepare(), primary)
})

test('leaving a storm, cockpit, snow, twilight, malformed projection and nearby ports reset the gate', () => {
  const { frame, camera, lens, projection, weather, observer, prepare } = fixture()
  const primary = prepare()
  assert.equal(primary.airColumn[3], 1)
  for (const [obj, key, value] of [
    [frame, 'site', {}], [frame, 'raySite', {}], [frame, 'cabin', 6], [frame.sunward, 'y', .08],
    [frame.haze, 0, 0], [frame.haze, 0, .99], [frame.haze, 1, NaN], [frame.haze, 2, 4],
    [frame.haze, 2, .08], [frame.haze, 3, Infinity], [weather, 'yard', 0],
    [weather, 'snowDepth', .005], [weather, 'lying', .002], [weather, 'hoar', .05],
    [weather, 'pack', [.45, 100, 100]], [weather, 'tide', [-200, NaN]], [weather, 'liquid', liquids.methane],
    [camera, 'minZ', .035], [camera, 'maxZ', 1e8], [camera.viewport, 'width', .9], [camera.viewport, 'x', NaN],
    [projection.m, 11, 0], [lens, 1, -1], [lens, 3, Infinity], [observer.m, 10, .99999], [observer.m, 9, NaN],
  ]) {
    const before = obj[key]
    obj[key] = value
    assert.deepEqual(prepare(), off, String(key))
    obj[key] = before
    assert.deepEqual(prepare(), primary)
  }
  assert.deepEqual(prepare(0, NaN), off)
  assert.deepEqual(prepare(NaN), off)
  frame.haze[2] = 3.75
  assert.equal(prepare().airColumn[3], .5)
  frame.sunward.y = .09
  assert.ok(Math.abs(prepare().airColumn[3] - .1) < 1e-12)
})
