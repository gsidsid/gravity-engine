import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Scene } from '@babylonjs/core/scene.js'
import { initSync, landscape } from '../src/pkg/gravity.js'
import { groundOf } from '../src/sandbox/land/groundwork.ts'
import { prepareGroves } from '../src/sandbox/renderer/groveLaunch.ts'
import { landingPending } from '../src/sandbox/renderer/landing.ts'
import { unpack } from '../src/sandbox/simulation/survey.ts'
import { worldFor } from '../src/sandbox/simulation/worlds.ts'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|js|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { seedHeadTriangle } = await import('../src/sandbox/genesis/stock.ts')
hooks.deregister()

function rig(t) {
  const engine = new NullEngine(), scene = new Scene(engine)
  scene.activeCamera = new FreeCamera('active', Vector3.Zero(), scene)
  engine.currentRenderPassId = scene.activeCamera.renderPassId
  const dataset = { launch: 'preparing', scenery: 'whole', shadows: 'ready' }
  t.mock.method(engine, 'getRenderingCanvas', () => ({ dataset }))
  const root = new TransformNode('Basin', scene)
  const mesh = name => {
    const m = new Mesh(name, scene)
    m.parent = root
    m.setEnabled(false)
    m.material = new ShaderMaterial(name, scene, {
      vertexSource: 'precision highp float;void main(){gl_Position=vec4(0.);}',
      fragmentSource: 'precision highp float;void main(){gl_FragColor=vec4(1.);}',
    }, { attributes: ['position'], defines: ['#define ' + name] })
    return m
  }
  const heads = { source: mesh('stock'), triangle: seedHeadTriangle }
  t.after(() => { scene.dispose(); engine.dispose() })
  return { scene, root, heads, trees: mesh('tree'), dataset }
}

test('the public 84 m meadow departure warms the stock layout after nearby grove geometry', t => {
  initSync({ module: readFileSync(new URL('../src/pkg/gravity_bg.wasm', import.meta.url)) })
  const world = worldFor({ mission: 'meadow', globe: true, place: [-10588300, -99859700] })
  const data = groundOf(world, unpack(landscape(JSON.stringify(world), false, 0, 0)), [0, 0])
  const floor = data.vertices[4 * ((data.south.length >> 1) * data.axis.length + (data.axis.length >> 1))]
  const { scene, root, heads, trees } = rig(t)
  root.position.y = -floor - 84
  // Add a planted tree to the actual survey so both launch paths must coexist.
  const grove = [{ x: 0, z: 0, yMin: floor, yMax: floor, trees: Float32Array.of(0, floor, 0, 6, 0, 0, .5, 0) }]
  prepareGroves(root, data, grove, { trees, heads })
  scene.render()
  assert.ok(scene.meshes.find(m => m.isEnabled())?.material === trees.material, 'the grove still draws first')
  scene.render()
  const trial = scene.meshes.find(m => m.isEnabled())
  assert.ok(trial?.material === heads.source.material, 'the next covered draw reuses the live seed-head material')
  assert.equal(trial.forcedInstanceCount, 1)
  assert.deepEqual(trial.getIndices(), new Uint16Array(3))
  for (const [i, name] of ['origin', 'detail', 'plot'].entries()) {
    const v = trial.getVertexBuffer(name)
    assert.deepEqual([v.getSize(), v.byteStride, v.byteOffset, v.instanceDivisor], [4, 48, i * 16, 1])
  }
  scene.render()
  assert.ok(trial.isDisposed())
  assert.ok(!landingPending(root))
  assert.ok(!heads.source.isEnabled())
})

test('only a low inland launch over living cover needs the extra stage, even without trees', t => {
  const { scene, root, heads, dataset } = rig(t)
  const data = { globe: true, axis: [0], vertices: [150, .6, 0, 285], biomes: [1,0,0,0,0,0,0,0] }
  root.position.y = -234
  dataset.launch = 'ready'
  prepareGroves(root, data, [], { heads })
  assert.ok(!landingPending(root))
  dataset.launch = 'preparing'
  for (const site of [{ globe: false }, { port: true }, { town: {} }, { sea: 151 }, { biomes: [0,0,0,0,0,1,0,0] }]) {
    prepareGroves(root, { ...data, ...site }, [], { heads })
    assert.ok(!landingPending(root))
  }
  for (const height of [0, 45, 130]) {
    root.position.y = -150 - height
    prepareGroves(root, data, [], { heads })
    assert.ok(!landingPending(root))
  }
  root.position.y = -234
  prepareGroves(root, data, [], { heads })
  assert.ok(landingPending(root))
  heads.source.onBeforeDrawObservable.notifyObservers(heads.source)
  scene.render()
  assert.ok(!landingPending(root), 'a natural draw takes the place of the rehearsal')
  assert.equal(scene.meshes.length, 2)
})
