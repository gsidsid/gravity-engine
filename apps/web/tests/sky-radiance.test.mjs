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
