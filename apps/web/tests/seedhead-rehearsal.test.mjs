import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js'
import { Scene } from '@babylonjs/core/scene.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { landingPending, prepareLanding, prepareSeedHeads } from '../src/sandbox/renderer/landing.ts'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { seedHeadTriangle, stock } = await import('../src/sandbox/genesis/stock.ts')
hooks.deregister()

function rig(t) {
  const engine = new NullEngine(), scene = new Scene(engine)
  const root = new TransformNode('Basin', scene)
  scene.activeCamera = new FreeCamera('Chase', Vector3.Zero(), scene)
  scene.metadata = { gravityRadianceTarget: 'vessel' }
  engine.currentRenderPassId = scene.activeCamera.renderPassId
  const canvas = { dataset: { launch: 'preparing' } }
  t.mock.method(engine, 'getRenderingCanvas', () => canvas)
  const shelf = stock(scene, mesh => {
    mesh.parent = root
    return new ShaderMaterial('Meadow', scene, 'unused')
  }, 4101, { ask() { assert.fail('a rehearsal must not request a real plant') } })
  const source = shelf.meshes[3]
  t.after(() => { shelf.dispose(); scene.dispose(); engine.dispose() })
  return {
    root, scene, source, flags: canvas.dataset,
    prepare: () => prepareSeedHeads(root, source, seedHeadTriangle),
    end: () => scene.onAfterRenderObservable.notifyObservers(scene),
    trial: () => scene.getMeshByName('Seed head shader trial'),
  }
}

test('the real stock instance layout draws one degenerate triangle after terrain and landing', t => {
  const { root, scene, source, flags, prepare, end, trial } = rig(t)
  prepareLanding(root, new ShaderMaterial('Landing', scene, 'unused'))
  const landing = scene.getMeshByName('Landing shader trial')
  prepare()
  prepare()
  for (let i = 0; i < 100; i++) end()
  assert.equal(trial(), null)
  flags.scenery = 'whole'
  end()
  assert.equal(trial(), null)
  flags.shadows = 'ready'
  end()
  assert.ok(!landing.isEnabled())
  assert.equal(trial(), null)
  end()
  assert.ok(landing.isEnabled())
  landing.onBeforeDrawObservable.notifyObservers(landing)
  end()
  assert.equal(trial(), null)
  scene.metadata.portCapture = true
  landing.onBeforeDrawObservable.notifyObservers(landing)
  end()
  const mesh = trial()
  assert.ok(landing.isDisposed())
  assert.ok(landingPending(root))
  assert.equal(mesh.material, source.material)
  assert.ok(mesh.metadata.skipRadiance)
  assert.equal(mesh.forcedInstanceCount, 1)
  assert.deepEqual(mesh.getIndices(), new Uint16Array([0, 0, 0]))
  for (const name of ['position', 'origin', 'detail', 'plot']) {
    const a = source.getVertexBuffer(name), b = mesh.getVertexBuffer(name)
    assert.notEqual(a.getBuffer(), b.getBuffer())
    for (const key of ['byteStride', 'byteOffset', 'type', 'normalized', 'instanceDivisor']) assert.equal(a[key], b[key])
    assert.equal(a.getSize(), b.getSize())
    assert.equal(a.getIsInstanced(), b.getIsInstanced())
  }
  assert.ok(!source.isEnabled())
  mesh.onBeforeDrawObservable.notifyObservers(mesh)
  end()
  assert.equal(trial(), mesh, 'a reflected pass cannot complete the primary draw')
  scene.metadata.portCapture = false
  const engine = scene.getEngine()
  engine._lastPipelineWaitFrameId = engine.frameId
  for (let i = 0; i < 2; i++) {
    mesh.onBeforeDrawObservable.notifyObservers(mesh)
    end()
    assert.equal(trial(), mesh, 'hold this trial through a pipeline wait and the next grouped frame')
    assert.ok(landingPending(root))
    engine.endFrame()
  }
  mesh.onBeforeDrawObservable.notifyObservers(mesh)
  end()
  assert.ok(mesh.isDisposed())
  assert.ok(!landingPending(root))
  prepare()
  end()
  assert.equal(trial(), null)
  assert.ok(!source.isDisposed() && source.material)
})

test('real seed heads, a cancelled launch and a retired root clean up without blocking', t => {
  for (const reason of ['natural', 'cancelled', 'retired', 'flight']) {
    const { root, source, flags, prepare, end, trial } = rig(t)
    Object.assign(flags, { scenery: 'whole', shadows: 'ready' })
    if (reason === 'flight') delete flags.launch
    prepare()
    if (reason === 'natural') source.onBeforeDrawObservable.notifyObservers(source)
    end()
    if (reason === 'retired' || reason === 'cancelled') {
      assert.ok(landingPending(root))
      if (reason === 'retired') root.dispose()
      else delete flags.launch
    }
    end()
    assert.equal(trial(), null)
    assert.ok(!landingPending(root))
  }
})

test('Babylon issues one primary indexed trial draw and none during flight', t => {
  const { root, scene, source, flags, prepare, end, trial } = rig(t)
  source.material = new ShaderMaterial('Meadow', scene, {
    vertexSource: 'precision highp float;attribute vec4 origin,detail,plot;void main(){gl_Position=vec4(origin.xyz+detail.xyz+plot.xyz,1.);}',
    fragmentSource: 'precision highp float;void main(){gl_FragColor=vec4(1.);}',
  }, { attributes: ['origin', 'detail', 'plot'] })
  Object.assign(flags, { scenery: 'whole', shadows: 'ready' })
  prepare()
  end()
  assert.ok(landingPending(root))
  const draws = []
  t.mock.method(scene.getEngine(), 'drawElementsType', (...args) => draws.push(args.slice(1, 4)))
  scene.render()
  assert.deepEqual(draws, [[0, 3, 1]])
  assert.equal(trial(), null)
  assert.ok(!landingPending(root))
  delete flags.launch
  scene.render()
  assert.equal(draws.length, 1)
})
