import test from 'node:test'
import assert from 'node:assert/strict'
import { flightRadiance } from './probe-light.mjs'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { Scene } from '@babylonjs/core/scene.js'
import { installIllumination } from '../src/sandbox/illumination/index.ts'

test('a fast dolly or orbit does not teleport the probe, but changing the tracked subject does', t => {
  const engine = new NullEngine(), scene = new Scene(engine)
  const camera = scene.activeCamera = new FreeCamera('pilot', Vector3.Zero(), scene)
  const ground = new TransformNode('terrain', scene)
  const sky = new Mesh('sky', scene)
  sky.isReady = () => true
  const radiance = flightRadiance(scene, new TransformNode('terminal', scene))
  t.after(() => { radiance.dispose(); scene.dispose(); engine.dispose() })
  const x = new Vector3(1, 0, 0), z = new Vector3(0, 0, 1)
  let tick = 0
  function frame(range, nose, expected, subject) {
    const point = subject ?? Vector3.Zero()
    const eye = camera.position = point.subtract(nose.scale(range))
    const followed = subject && { eye, nose, range }
    radiance.update(tick++ / 60, true, subject ? 'follow' : 'chase', ground, followed, 90)
    const [target] = scene.customRenderTargets
    assert.equal(target._shouldRender(), expected)
    if (expected) {
      assert.equal(target.metadata.observation.instant, true)
      target.onBeforeBindObservable.notifyObservers(target)
      target.onAfterUnbindObservable.notifyObservers(target)
    }
    assert.ok(scene.metadata.gravityRadianceOrigin.equals(point))
    assert.ok(eye.equals(point.subtract(nose.scale(range))))
  }
  frame(50, x, true)
  for (const distance of [96, 196, 379, 599, 196, 18]) frame(distance, z, false)
  const bus = new Vector3(141, 2, 17)
  frame(12, x, true, bus)
  frame(180, z, false, bus)
  frame(26, x, true, bus.add(z.scale(170)))
  frame(300, x, true)
})

test('survey handoffs keep a complete front cube and cannot starve the next publication', t => {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  const camera = scene.activeCamera = new FreeCamera('pilot', Vector3.Zero(), scene)
  const port = new TransformNode('terminal', scene)
  const sky = new Mesh('sky', scene)
  sky.material = new StandardMaterial('sky light', scene)
  sky.isReady = () => true
  const illumination = installIllumination(scene, camera)
  const radiance = flightRadiance(scene, port)
  t.after(() => {
    illumination.dispose()
    radiance.dispose()
    assert.equal(scene.customRenderTargets.length, 0)
    assert.equal(scene.metadata.light.frame.sky, undefined)
    scene.dispose()
    engine.dispose()
  })

  const material = new ShaderMaterial('hill', scene, 'ground', { uniforms: ['glimpse'] })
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
      assert.equal(material._vectors4.glimpse.w, .25)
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
      assert.equal(material._vectors4.glimpse.w, 0)
      assert.equal(field.origin.x, 0)
      assert.equal(field.pending, expected === 3 || expected === 48)
      assert.equal(scene.metadata.gravityRadiance, field.pending ? before : target)
      assert.equal(scene.metadata.light.frame.sky, scene.metadata.gravityRadiance)
      if (!field.pending) assert.equal(scene.metadata.gravityRadianceOrigin.x + x, anchor)
      if (field.pending) {
        // Babylon may inspect this cube again before the scene's end-of-frame
        // observer. The readiness visit must not spend another pair of faces.
        scene._viewHistoryIsReadOnly = true
        try {
          target.onBeforeBindObservable.notifyObservers(target)
          assert.equal(target.getCustomRenderList(0, target.renderList, target.renderList.length), null)
          target.onAfterRenderObservable.notifyObservers(5)
          target.onAfterUnbindObservable.notifyObservers(target)
          assert.equal(field.pending, true)
          assert.equal(scene.metadata.gravityRadiance, before)
        } finally {
          scene._viewHistoryIsReadOnly = false
        }
      }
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
  assert.equal(scene.metadata.light.frame.sky, undefined)
  frame(354, 63, 354, 'snow')
})

test('covered assembly leaves the first complete reflection for the finished terrain', t => {
  const engine = new NullEngine()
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
  wall.material = new ShaderMaterial('steel', scene, 'wall')
  const reader = new Mesh('reads the cube', scene)
  reader.parent = ground
  reader.material = new StandardMaterial('glazing', scene)
  const radiance = flightRadiance(scene, port)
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
  assert.ok(!targets[0].renderList.includes(reader))
  // Later survey changes cannot take the reflection away.
  delete canvas.dataset.launch
  canvas.dataset.scenery = 'loading'
  radiance.update(10 / 60, true, 'polar', ground)
  assert.equal(targets.length, 1)
})

test('each reflected terrain program gets a separate turn before the first complete cube', t => {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  const canvas = { dataset: { launch: 'preparing', scenery: 'whole' } }
  t.mock.method(engine, 'getRenderingCanvas', () => canvas)
  scene.activeCamera = new FreeCamera('pilot', Vector3.Zero(), scene)
  const port = new TransformNode('terminal', scene)
  const ground = new TransformNode('basin', scene)
  const sky = new Mesh('sky', scene)
  sky.material = new StandardMaterial('sky light', scene)
  sky.isReady = () => true
  const radiance = flightRadiance(scene, port)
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
  lamp.material = new ShaderMaterial('beacon', scene, 'lamp')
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
  assert.ok(!lamp.material.options.uniforms.includes('glimpse'))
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
