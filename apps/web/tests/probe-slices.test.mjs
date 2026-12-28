import test from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { Scene } from '@babylonjs/core/scene.js'
import { installIllumination } from '../src/sandbox/illumination/index.ts'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { createRadiance } = await import('../src/sandbox/view/radiance.ts')
hooks.deregister()

test('a shortened tile rehearsal never qualifies as a published fast-flight cube', t => {
  const engine = new NullEngine()
  Object.defineProperty(engine, 'version', { value: 2 })
  const scene = new Scene(engine)
  scene.activeCamera = new FreeCamera('pilot', Vector3.Zero(), scene)
  const port = new TransformNode('port', scene)
  const root = new TransformNode('ground', scene)
  const sky = new Mesh('sky', scene)
  sky.isReady = () => true
  let shortened = false
  const tiles = { capture: () => () => shortened }
  const radiance = createRadiance(scene, port, 'fast', tiles)
  t.after(() => { radiance.dispose(); scene.dispose(); engine.dispose() })
  function draw(step, x, expected) {
    root.position.x = -535 * x / 8
    const before = scene.metadata.gravityRadiance
    radiance.update(step / 8, true, 'chase', root, undefined, 150, true)
    const [target] = scene.customRenderTargets
    assert.equal(target._shouldRender(), expected)
    if (!expected) {
      assert.equal(target, before)
      return
    }
    assert.notEqual(target, before)
    assert.equal(target.metadata.observation.instant, true)
    target.onBeforeBindObservable.notifyObservers(target)
    target.onAfterUnbindObservable.notifyObservers(target)
    assert.equal(scene.metadata.gravityRadiance, shortened ? before : target)
  }
  draw(0, 0, true)
  shortened = true
  draw(1, 1, true)
  shortened = false
  draw(2, 1, true) // Brake inside the usual period. The retry alone forces this.
  draw(3, 2, true)
  draw(4, 3, false)
  draw(5, 4, true)
})

test('survey handoffs keep a complete front cube and cannot starve the next publication', t => {
  const engine = new NullEngine()
  Object.defineProperty(engine, 'version', { value: 2 })
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  const camera = scene.activeCamera = new FreeCamera('pilot', Vector3.Zero(), scene)
  const port = new TransformNode('terminal', scene)
  const sky = new Mesh('sky', scene)
  sky.material = new StandardMaterial('sky light', scene)
  sky.isReady = () => true
  const illumination = installIllumination(scene, camera)
  const radiance = createRadiance(scene, port)
  t.after(() => {
    illumination.dispose()
    radiance.dispose()
    assert.equal(scene.customRenderTargets.length, 0)
    scene.dispose()
    engine.dispose()
  })

  const material = new StandardMaterial('hill', scene)
  const tiles = Array.from({length: 48}, () => {
    const mesh = new Mesh('tile', scene)
    mesh.material = material
    mesh.alwaysSelectAsActiveMesh = true
    return mesh
  })
  let root, lamp
  function survey(shared = false) {
    const old = root
    root = new TransformNode('Basin', scene)
    const surface = new Mesh('Geological surface', scene)
    surface.parent = root
    surface.setEnabled(false)
    lamp = new Mesh('beacon', scene)
    lamp.parent = root
    lamp.material = material
    lamp.alwaysSelectAsActiveMesh = true
    for (const tile of tiles) tile.parent = root
    if (shared) root.metadata = { inheritedTileRoot: old.uniqueId }
    old?.dispose()
  }
  let time = 0
  function frame(x, expected, anchor = x, key = 'meadow') {
    root.position.x = -x
    root.computeWorldMatrix(true)
    time += 1/30
    const before = scene.metadata.gravityRadiance
    radiance.update(time, true, key, root, undefined, 48)
    const target = scene.customRenderTargets[0]
    // NullEngine has no cube texture backing for Babylon to inspect.
    if (!target.isCube) Object.defineProperty(target, 'isCube', { value: true })
    scene.onBeforeRenderObservable.notifyObservers(scene)
    const field = target.metadata.observation
    assert.equal(target._shouldRender(), !!expected)
    if (expected) {
      assert.notEqual(target, before)
      target.onBeforeBindObservable.notifyObservers(target)
      assert.equal(field.origin.x + x, anchor)
      for (let face = 0; face < 6; ++face) {
        const list = target.getCustomRenderList(face, target.renderList, target.renderList.length)
        const active = !!(expected & (1 << face))
        assert.equal(target.skipInitialClear, !active)
        assert.equal(list.length, active ? tiles.length + 2 : 0)
        assert.equal(list.includes(lamp), active)
        assert.ok(list.every(m => !m.isDisposed()))
        target.onAfterRenderObservable.notifyObservers(face)
      }
      target.onAfterUnbindObservable.notifyObservers(target)
      assert.equal(field.origin.x, 0)
      assert.equal(field.pending, expected === 3 || expected === 48)
      assert.equal(scene.metadata.gravityRadiance, field.pending ? before : target)
      if (!field.pending) assert.equal(scene.metadata.gravityRadianceOrigin.x + x, anchor)
    } else assert.equal(scene.metadata.gravityRadiance, before)
    scene.onAfterRenderObservable.notifyObservers(scene)
  }
  survey()
  frame(0, 63)
  for (let i = 0; i < 3; ++i) {
    const start = 18 + i * 54
    for (const [step,mask] of [3,48,12].entries()) {
      if (i < 2 || !step) survey(true)
      else {
        // A late terrain reply retires an enabled mesh during a pair.
        // The next two faces must see the replacement, even on the same root.
        lamp.setEnabled(false)
        lamp = new Mesh('newly active', scene)
        lamp.parent = root
        lamp.material = material
        lamp.alwaysSelectAsActiveMesh = true
      }
      frame(start + step * 18, mask, start)
    }
  }
  frame(180, 0)
  survey(true)
  frame(198, 3)
  survey()
  frame(216, 63)
  survey(true)
  frame(300, 63)
  survey(true)
  frame(318, 63, 318, 'snow')
  survey(true)
  frame(336, 3, 336, 'snow')
  engine.onContextRestoredObservable.notifyObservers(engine)
  frame(354, 63, 354, 'snow')
})

test('covered assembly leaves the first complete reflection for the finished terrain', t => {
  const engine = new NullEngine()
  Object.defineProperty(engine, 'version', { value: 2 })
  const scene = new Scene(engine)
  const canvas = { dataset: { launch: 'preparing', scenery: 'loading' } }
  t.mock.method(engine, 'getRenderingCanvas', () => canvas)
  scene.activeCamera = new FreeCamera('pilot', Vector3.Zero(), scene)
  const port = new TransformNode('terminal', scene)
  const ground = new TransformNode('basin', scene)
  const sky = new Mesh('sky', scene)
  sky.material = new StandardMaterial('sky light', scene)
  sky.isReady = () => true
  const wall = new Mesh('bay', scene)
  wall.parent = ground
  wall.material = new StandardMaterial('steel', scene)
  const radiance = createRadiance(scene, port)
  t.after(() => {
    radiance.dispose()
    scene.dispose()
    engine.dispose()
  })
  const targets = scene.customRenderTargets
  // An orbital sky with no survey is independent of the ground.
  radiance.update(0, true, 'polar')
  assert.equal(targets.length, 1)
  for (let i = 1; i <= 8; i++) {
    radiance.update(i / 60, true, 'polar', ground)
    assert.equal(targets.length, 0)
    assert.equal(scene.metadata.gravityRadianceTarget, 'vessel')
  }
  canvas.dataset.scenery = 'whole'
  radiance.update(9 / 60, true, 'polar', ground)
  assert.equal(targets.length, 1)
  assert.ok(targets[0].metadata.observation.instant)
  assert.ok(targets[0].renderList.includes(wall))
  // Later survey changes cannot take the reflection away.
  delete canvas.dataset.launch
  canvas.dataset.scenery = 'loading'
  radiance.update(10 / 60, true, 'polar', ground)
  assert.equal(targets.length, 1)
})

test('each reflected terrain program gets a separate turn before the first complete cube', t => {
  const engine = new NullEngine()
  Object.defineProperty(engine, 'version', { value: 2 })
  const scene = new Scene(engine)
  const canvas = { dataset: { launch: 'preparing', scenery: 'whole' } }
  t.mock.method(engine, 'getRenderingCanvas', () => canvas)
  scene.activeCamera = new FreeCamera('pilot', Vector3.Zero(), scene)
  const port = new TransformNode('terminal', scene)
  const ground = new TransformNode('basin', scene)
  const sky = new Mesh('sky', scene)
  sky.material = new StandardMaterial('sky light', scene)
  sky.isReady = () => true
  const radiance = createRadiance(scene, port)
  t.after(() => {
    radiance.dispose()
    scene.dispose()
    engine.dispose()
  })
  const layers = ['TILED', 'TILED', 'CONTACT_GROUND'].map((kind, i) => {
    const mesh = new Mesh('surface '+i, scene)
    mesh.parent = ground
    mesh.material = new ShaderMaterial('terrain '+i, scene, 'ground', { defines: ['#define '+kind] })
    return mesh
  })
  const lamp = new Mesh('beacon', scene)
  lamp.parent = ground
  lamp.material = new StandardMaterial('beacon', scene)
  function step() {
    radiance.update(0, true, 'fixed', ground)
    const [target] = scene.customRenderTargets
    assert.ok(target.metadata.observation.instant)
    target.onBeforeBindObservable.notifyObservers(target)
    target.onAfterUnbindObservable.notifyObservers(target)
    return target
  }
  for (const mesh of layers.slice(0,2)) {
    const target = step()
    assert.deepEqual(target.renderList.map(m => m.name), [mesh.name])
    assert.equal(radiance.staging, true)
    assert.equal(typeof scene.metadata.gravityRadiance, 'undefined')
  }
  const complete = step()
  assert.equal(radiance.staging, false)
  assert.ok(scene.metadata.gravityRadiance === complete)
  for (const m of [...layers, lamp]) assert.ok(complete.renderList.includes(m))
  // No stages survive an interruption. After release, even a new chart
  // or device recovery uses the normal complete, immediate observation.
  engine.onContextRestoredObservable.notifyObservers(engine)
  assert.deepEqual(step().renderList.map(m => m.name), [layers[0].name])
  radiance.update(0, false, 'fixed', ground)
  assert.equal(radiance.staging, false)
  delete canvas.dataset.launch
  const back = step()
  assert.ok(scene.metadata.gravityRadiance === back)
  for (const m of [...layers, lamp]) assert.ok(back.renderList.includes(m))
})
