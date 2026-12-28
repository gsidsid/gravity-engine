import test from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Scene } from '@babylonjs/core/scene.js'
import { capture } from '../src/sandbox/illumination/probe.ts'

const loader = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { createRadiance } = await import('../src/sandbox/view/radiance.ts')
loader.deregister()

test('a held flight draw retains the published target and the next draw captures into the other cube', t => {
  for (const mode of ['fast', 'classic']) {
    const engine = new NullEngine()
    Object.defineProperty(engine, 'version', { value: 2 })
    const scene = new Scene(engine)
    scene.activeCamera = new FreeCamera('pilot', Vector3.Zero(), scene)
    const sky = CreateSphere('sky', { diameter: 1200 }, scene)
    t.mock.method(sky, 'isReady', () => true)
    const port = new TransformNode('port', scene)
    let ground = new TransformNode('ground', scene)
    const reflection = createRadiance(scene, port, mode)
    t.after(() => { reflection.dispose(); scene.dispose(); engine.dispose() })
    const step = (i, view = 'chase', safe = true) => {
      ground.position.x = -535 * i / 8
      const previous = scene.metadata.gravityRadiance
      reflection.update(i / 8, true, view, ground, undefined, 150, safe)
      const [target] = scene.customRenderTargets
      assert.equal(scene.customRenderTargets.length, 1)
      assert.ok(scene.metadata.gravityRadiance === previous)
      if (!target._shouldRender()) return 'held'
      assert.ok(target !== previous)
      assert.equal(target.metadata.observation.instant, true)
      target.onBeforeBindObservable.notifyObservers(target)
      target.onAfterUnbindObservable.notifyObservers(target)
      assert.ok(scene.metadata.gravityRadiance === target)
      return 'captured'
    }
    assert.equal(step(0), 'captured')
    assert.equal(step(1), 'captured')
    assert.equal(step(2), mode === 'fast' ? 'held' : 'captured')
    assert.equal(step(3), 'captured')
    assert.equal(step(4, 'pilot'), 'captured')
    assert.equal(step(5, 'pilot'), 'captured')
    assert.equal(step(6, 'pilot', false), 'captured')
    assert.equal(step(7, 'pilot'), 'captured')
    assert.equal(step(8, 'pilot'), mode === 'fast' ? 'held' : 'captured')
    reflection.update(1, false, 'map')
    assert.equal(scene.customRenderTargets.length, 0)
    assert.equal(step(9, 'pilot'), 'captured')
    assert.equal(step(10, 'pilot'), 'captured')
    // A not-yet-ready material re-arms the published target. Even a
    // predictable stride must capture the current eye in the other cube.
    scene.metadata.gravityRadiance.resetRefreshCounter()
    assert.equal(step(11, 'pilot'), 'captured')
    assert.equal(step(12, 'pilot'), 'captured')
    assert.equal(step(13, 'pilot'), mode === 'fast' ? 'held' : 'captured')
    assert.equal(step(14, 'pilot'), 'captured')
    // This stride would normally qualify for reuse. A replacement survey
    // can inherit the tile grid while bringing new meshes into the cube.
    const previous = ground
    ground = new TransformNode('next survey', scene)
    ground.metadata = { inheritedTileRoot: previous.uniqueId }
    previous.dispose()
    const beacon = CreateSphere('beacon', { diameter: 1 }, scene)
    beacon.parent = ground
    beacon.material = new StandardMaterial('lamp', scene)
    assert.equal(step(15, 'pilot'), 'captured')
    assert.ok(scene.metadata.gravityRadiance.renderList.includes(beacon))
  }
})

test('all six reflected horizons follow the anchored eye and live sky without moving the main dome', t => {
  const engine = new NullEngine()
  Object.defineProperty(engine, 'version', { value: 2 })
  const scene = new Scene(engine)
  scene.activeCamera = new FreeCamera('pilot', Vector3.Zero(), scene)
  const sky = CreateSphere('sky', { diameter: 1200, segments: 24 }, scene)
  const camera = new Vector3(2, 3, 4)
  sky.position.copyFrom(camera)
  sky.material = new StandardMaterial('Horizon', scene)
  const port = new TransformNode('port', scene)
  const reflection = createRadiance(scene, port)
  const eye = new Vector3(18, 47, -31)
  reflection.update(0, true, 'chase', port, eye)
  const target = scene.customRenderTargets[0]
  const horizon = target.renderList[0]
  const detach = capture(scene, target, () => true, { draw: () => true, restore() {} })
  t.after(() => {
    detach()
    reflection.dispose()
    assert.ok(horizon.isDisposed())
    assert.ok(!sky.isDisposed())
    scene.dispose()
    engine.dispose()
  })
  assert.notEqual(horizon, sky)
  assert.equal(horizon.getTotalIndices(), 36)
  assert.equal(horizon.isVisible, false)
  assert.equal(horizon.layerMask, 0)
  function frame(visible) {
    target.onBeforeBindObservable.notifyObservers(target)
    assert.equal(horizon.material, sky.material)
    assert.deepEqual(horizon.position.asArray(), eye.asArray())
    assert.deepEqual(sky.position.asArray(), camera.asArray())
    for (let face = 0; face < 6; face++) {
      const list = target.getCustomRenderList(face, target.renderList, target.renderList.length)
      assert.equal(list.includes(horizon), visible)
      assert.ok(!list.includes(sky))
    }
    target.onAfterUnbindObservable.notifyObservers(target)
    assert.equal(horizon.isVisible, false)
    assert.deepEqual(sky.position.asArray(), camera.asArray())
  }
  frame(true)
  sky.material = new StandardMaterial('Rings', scene)
  frame(true)
  sky.setEnabled(false)
  frame(false)
})
