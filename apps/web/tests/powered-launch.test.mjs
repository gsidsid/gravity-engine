import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Scene } from '@babylonjs/core/scene.js'
import { vehicles } from '../src/sandbox/avionics/vehicle.ts'
import { portOpening } from '../src/sandbox/light/portOpening.ts'
import { airColumn } from '../src/sandbox/particles/airflow.ts'
import { warmingIgnition } from '../src/sandbox/particles/ignition.ts'
import { lay } from '../src/sandbox/particles/ground.ts'

// As in particle-clock, replace the unavailable light attachments and noise
// in NullEngine. Keep the production launch, simulation and drawing code.
const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name === '../light/pipeline')
        return { shortCircuit: true, url: 'data:text/javascript,export const pipelineOf=s=>s.metadata.light' }
      if (name === './noise')
        return { shortCircuit: true, url: 'data:text/javascript,export const turbulenceOf=()=>({isReady:()=>true})' }
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !name.endsWith('.ts')) name += '.ts'
    }
    return next(name, context)
  },
})
const { createEffects } = await import('../src/sandbox/particles/index.ts')
hooks.deregister()

function rig(t) {
  const engine = new NullEngine(), scene = new Scene(engine)
  const dataset = { launch: 'preparing' }
  t.mock.method(engine, 'getRenderingCanvas', () => ({ dataset }))
  const camera = scene.activeCamera = new FreeCamera('chase', new Vector3(0, 1, 35), scene)
  scene.metadata = { light: {
    frame: { sunward: Vector3.Up(), sun: { r: 1, g: 1, b: 1 } }, lamps: new Set(), soften: () => () => {},
  } }
  const targets = [], freed = [], draws = []
  const caps = engine.getCaps()
  caps.textureHalfFloatRender = caps.textureHalfFloatLinearFiltering = true
  const target = (size, options) => {
    const one = { size, options, textures: [{}, {}, {}], dispose() { freed.push(one) } }
    targets.push(one)
    return one
  }
  engine.createMultipleRenderTarget = target
  engine.createRenderTargetTexture = target
  engine.bindFramebuffer = engine.restoreDefaultFramebuffer = () => {}
  engine.enableScissor = engine.disableScissor = () => {}
  t.mock.method(engine, 'drawElementsType', (mode, start, count) => draws.push(count))
  const effects = createEffects(scene, new TransformNode('Kestrel', scene))
  const state = {
    ...airColumn(84), engines: vehicles.kestrel.engines, time_s: 0, near: true, ended: false,
    failed: false, temperature_k: 298, weight_n: 180000, throttle: 0, thrust_n: 0, origin_m: [0, 84, 0],
    velocity_m_s: [0, 0, 0], wind_m_s: [0, 0, 0], gust_m_s: 0,
    heightAt: () => assert.fail('sampled the ground'), groundAt: () => assert.fail('tore up soil'),
  }
  const draw = (overrides = {}, shown = true) => {
    effects.feed({ ...state, ...overrides })
    effects.draw(shown)
  }
  // The material links before the first camera pass becomes current.
  scene.onBeforeRenderObservable.notifyObservers(scene)
  engine.currentRenderPassId = camera.renderPassId
  scene.updateTransformMatrix(true)
  const open = portOpening(scene, engine)
  const tryOne = () => open((blended, render) => {
    assert.equal(blended, true)
    render()
  })
  t.after(() => { effects.dispose(); scene.dispose(); engine.dispose() })
  return { dataset, engine, scene, draw, draws, targets, freed, tryOne, effects }
}

test('near powered launch primes actual dust formats once without advancing the simulation', t => {
  const { engine, scene, draw, draws, targets, freed, tryOne, effects } = rig(t)
  const mesh = scene.getMeshByName('Dust layer')
  draw()
  assert.ok(warmingIgnition(mesh))
  assert.deepEqual(draws, [3, 3])
  assert.equal(targets.length, 2)
  assert.deepEqual(targets[0].size, { width: 1, height: 1 })
  assert.equal(targets[0].options.textureCount, 3)
  assert.equal(targets[1].size, 1)
  assert.ok(targets.every(t => freed.includes(t)))
  const n = mesh.subMeshes[0].indexCount
  tryOne()
  assert.deepEqual(draws, [3, 3, 3])
  engine.endFrame()
  assert.ok(!warmingIgnition(mesh))
  tryOne()
  assert.equal(draws.length, 3)
  draw()
  tryOne()
  tryOne()
  assert.deepEqual(draws, [3, 3, 3, 3])
  assert.equal(mesh.subMeshes[0].indexCount, n)
  assert.equal(mesh.isEnabled(), false)
  assert.equal(scene.getMeshByName('Swept ground').isEnabled(), false)
  assert.equal(effects.loose.puffs.length, 0)
  assert.equal(effects.loose.grains.length, 0)
})

test('no preparation while landed, outside the atmosphere or after launch', t => {
  const { draw, dataset, tryOne, draws, targets } = rig(t)
  draw({ ended: true })
  draw({ near: false })
  draw({ failed: true })
  draw({ density_kg_m3: 0 })
  draw({}, false)
  delete dataset.launch
  draw()
  tryOne()
  assert.deepEqual(draws, [])
  assert.deepEqual(targets, [])
})

test('a rehearsal changes neither the first live wash maps nor the spray and grit', t => {
  function launch(warm) {
    const { engine, draw, dataset, effects, targets, tryOne } = rig(t)
    if (warm) {
      draw()
      tryOne()
    }
    delete dataset.launch
    const textures = []
    engine.updateTextureWrappingMode = () => {}
    engine.updateRawTexture = (_, data) => {
      if (data?.length === 80 * 80 * 4) textures.push(data.slice())
    }
    const engines = vehicles.kestrel.engines
    const flight = {
      delivery: { main: 0, lift: .7, jets: [0, 0, 0], trim: [0, 0, 0], vanes: [0, 0] },
      lift: { thrust_n: .7 * engines.liftN, speed_m_s: engines.liftExhaust, vanes: [0, 0] },
      origin_m: [0, 10, 0], heightAt: () => 0, groundAt: () => lay('meadow', { wet: 1 }),
    }
    draw(flight)
    for (let i = 1; i <= 5; i++) draw({ ...flight, time_s: i / 20 })
    assert.equal(targets.filter(q => q.size.width === 160).length, 2)
    assert.equal(textures.length, 10)
    assert.ok(effects.loose.puffs.length && effects.loose.grains.length)
    return { textures, puffs: effects.loose.puffs, grains: effects.loose.grains }
  }
  assert.deepEqual(launch(true), launch(false))
})
