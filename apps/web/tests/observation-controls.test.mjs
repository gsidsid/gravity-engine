import assert from 'node:assert/strict'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js'
import { probeControls } from '../scripts/observation-controls.mjs'
import { flightRadiance, observerFixture } from './probe-light.mjs'

test('a missing, duplicate or eliminated observation control stops the study', () => {
  assert.throws(() => probeControls('maybe'))
  const variant = probeControls('sky')
  assert.throws(() => variant.generateBundle({}, { chunk: { code: 'flight-probe-hold' } }))
  assert.throws(() => variant.transform('', '/src/sandbox/view/radiance.ts'))
  const hook = 'export function createRadiance(scene:Scene,station:TransformNode){'
  assert.throws(() => variant.transform(hook + hook, '/src/sandbox/view/radiance.ts'))
})

for (const mode of ['none','sky','hold']) test('actual observation list for '+mode, async t => {
  const create = await observerFixture(mode, probeControls(mode))
  const engine = new NullEngine(), scene = new Scene(engine)
  const canvas = { dataset: { launch: 'preparing', scenery: 'whole' } }
  t.mock.method(engine, 'getRenderingCanvas', () => canvas)
  scene.activeCamera = new FreeCamera('pilot', Vector3.Zero(), scene)
  const sky = new Mesh('sky', scene)
  sky.isReady = () => true
  const station = new TransformNode('station',scene)
  const ground = new TransformNode('ground',scene)
  const tile = new Mesh('ground tile',scene)
  tile.parent = ground
  tile.material = new ShaderMaterial('surface', scene, 'ground')
  const observer = flightRadiance(scene, station, create)
  t.after(() => {
    observer.dispose()
    assert.equal(scene.customRenderTargets.length, 0)
    scene.dispose()
    engine.dispose()
  })
  observer.update(1, true, 'lit', ground)
  assert.equal(canvas.dataset.probeControl, 'flight-probe-' + mode)
  const target = scene.customRenderTargets[0]
  if (mode === 'none') {
    assert.equal(target, undefined)
    assert.equal(scene.metadata.gravityRadianceTarget, 'none')
    assert.equal(scene.metadata.light.frame.sky, undefined)
    return
  }
  assert.deepEqual(target.renderList.map(m => m.name),
    mode === 'sky' ? ['Reflected horizon'] : ['Reflected horizon','ground tile'])
  target.onBeforeBindObservable.notifyObservers(target)
  target.onAfterUnbindObservable.notifyObservers(target)
  assert.equal(scene.metadata.light.frame.sky, target)
  target.isReady = () => true
  delete canvas.dataset.launch
  observer.update(2, true, 'new viewpoint', ground)
  assert.equal(scene.customRenderTargets.length, mode === 'sky' ? 1 : 0)
  assert.equal(scene.metadata.gravityRadiance, target)
})
