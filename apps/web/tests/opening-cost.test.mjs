import assert from 'node:assert/strict'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js'
import { Scene } from '@babylonjs/core/scene.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { landingPending, prepareLanding } from '../src/sandbox/renderer/landing.ts'

function setup(t) {
  const engine = new NullEngine(), scene = new Scene(engine)
  t.after(() => { scene.dispose(); engine.dispose() })
  const dataset = { launch: 'preparing', scenery: 'whole', shadows: 'ready' }
  t.mock.method(engine, 'getRenderingCanvas', () => ({ dataset }))
  const root = new TransformNode('active region', scene)
  prepareLanding(root, new ShaderMaterial('contact terrain', scene, 'unused'))
  const [mesh] = root.getChildMeshes()
  return { root, dataset, mesh, finish: () => scene.onAfterRenderObservable.notifyObservers(scene) }
}

test('terrain cannot release flight while its first lit submission drains', t => {
  const { root, dataset, mesh, finish } = setup(t)
  for (const interrupt of ['shadows', 'scenery', 'region']) {
    finish()
    assert.equal(landingPending(root), true)
    assert.equal(mesh.isEnabled(false), false)
    if (interrupt === 'region') root.setEnabled(false)
    else dataset[interrupt] = 'loading'
    finish()
    assert.equal(mesh.isEnabled(false), false)
    assert.equal(landingPending(root), false)
    root.setEnabled(true)
    Object.assign(dataset, { shadows: 'ready', scenery: 'whole' })
  }
  finish()
  assert.equal(mesh.isEnabled(false), false)
  assert.equal(landingPending(root), true)
  finish()
  assert.equal(mesh.isEnabled(), true)
  assert.equal(landingPending(root), true)
  assert.equal(mesh.metadata.skipRadiance, true)
})

test('cancelling the launch or disposing the region during the intervening draw releases the trial', t => {
  for (const dispose of [false, true]) {
    const { root, dataset, mesh, finish } = setup(t)
    finish()
    assert.equal(landingPending(root), true)
    if (dispose) root.dispose()
    else delete dataset.launch
    finish()
    assert.equal(mesh.isDisposed(), true)
    assert.equal(landingPending(root), false)
  }
})
