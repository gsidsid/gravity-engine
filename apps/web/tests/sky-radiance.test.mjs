import test from 'node:test'
import assert from 'node:assert/strict'
import { flightRadiance } from './probe-light.mjs'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Scene } from '@babylonjs/core/scene.js'
import { capture } from '../src/sandbox/illumination/probe.ts'

test('all six reflected horizons follow the anchored eye and live sky without moving the main dome', t => {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  scene.activeCamera = new FreeCamera('pilot', Vector3.Zero(), scene)
  const sky = CreateSphere('sky', { diameter: 1200, segments: 24 }, scene)
  const camera = scene.activeCamera.position.set(2, 3, 4)
  sky.position.copyFrom(camera)
  sky.material = new StandardMaterial('Horizon', scene)
  const port = new TransformNode('port', scene)
  const reflection = flightRadiance(scene, port)
  // The cube is centred on the followed craft at the end of the sight
  // line. The main dome stays at the pilot camera.
  const eye = new Vector3(17, 23, 4)
  reflection.update(0, true, 'follow', port, { eye: camera, nose: new Vector3(.6, .8, 0), range: 25 })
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
