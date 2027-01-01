import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage.js'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Scene } from '@babylonjs/core/scene.js'
import { initSync, ground_rocks, landscape } from '../src/pkg/gravity.js'
import { groundOf } from '../src/sandbox/land/groundwork.ts'
import { bindBlades, bladesOf } from '../src/sandbox/genesis/bladeBatch.ts'
import { landingPending, prepareRockFace, prepareSeedHeads } from '../src/sandbox/renderer/landing.ts'
import { approachingLand, branchTriangle, canopyTriangle, fieldTriangle, limbTriangle } from '../src/sandbox/renderer/shore.ts'
import { unpack } from '../src/sandbox/simulation/survey.ts'

function rig(t) {
  const engine = new NullEngine(), scene = new Scene(engine)
  scene.activeCamera = new FreeCamera('Chase', Vector3.Zero(), scene)
  engine.currentRenderPassId = scene.activeCamera.renderPassId
  const flags = { launch: 'preparing', scenery: 'whole', shadows: 'ready' }
  const root = new TransformNode('Basin', scene)
  const canvas = { dataset: flags }
  t.mock.method(engine, 'getRenderingCanvas', () => canvas)
  t.after(() => { scene.dispose(); engine.dispose() })
  return { engine, scene, root, flags }
}

test('the island lies across the water from a low launch, with no rehearsal inland, high or far offshore', t => {
  const { root, flags } = rig(t)
  initSync({ module: readFileSync(new URL('../src/pkg/gravity_bg.wasm', import.meta.url)) })
  const site = { theme: 'meadow', seed: 2026, port: false, place: [-800000, 1880000], globe: true }
  const key = JSON.stringify(site)
  assert.equal(JSON.parse(ground_rocks(key)).names[1], 'sandstone')
  const coast = groundOf(site, unpack(landscape(key, false, 0, 0)), [0, 0])
  root.position.y = -58 - coast.sea
  assert.ok(approachingLand(root, coast))
  assert.ok(!approachingLand(root, { ...coast, port: true }))
  assert.ok(!approachingLand(root, { ...coast, sea: undefined }))
  const plain = new Float32Array(coast.vertices.length)
  assert.ok(!approachingLand(root, { ...coast, vertices: plain }))
  plain[4 * ((plain.length / 4) >> 1)] = 100
  assert.ok(!approachingLand(root, { ...coast, vertices: plain }))
  root.position.y = -800 - coast.sea
  assert.ok(!approachingLand(root, coast))
  root.position.y = -58 - coast.sea
  delete flags.launch
  assert.ok(!approachingLand(root, coast))
})

function plants(scene, root) {
  const make = (name, attributes) => new ShaderMaterial(name, scene, {
    vertexSource: '@vertex fn main(input: VertexInputs) -> FragmentInputs { vertexOutputs.position = vec4f(0.); }',
    fragmentSource: '@fragment fn main(input: FragmentInputs) -> FragmentOutputs { fragmentOutputs.color = vec4f(1.); }',
  }, { attributes, shaderLanguage: ShaderLanguage.WGSL, defines: ['#define ' + name] })
  const source = new Mesh('stock', scene)
  source.material = make('stock', ['origin', 'detail'])
  source.parent = root
  source.setEnabled(false)
  const layouts = [
    { material: make('fields', []), triangle: fieldTriangle },
    { material: make('limbs', ['corner', 'plot']), triangle: limbTriangle },
    { material: make('cards', ['position', 'origin', 'detail']), triangle: branchTriangle },
    { material: make('canopy', ['position', 'pick']), triangle: canopyTriangle },
  ]
  prepareSeedHeads(root, source, branchTriangle, layouts)
  return { source, layouts }
}

test('launch binds storage and instanced layouts in turn, drawing repeated indices before the rock bake', t => {
  const { scene, root, flags, engine } = rig(t)
  const { layouts } = plants(scene, root)
  let baked = false
  prepareRockFace(root, () => baked = true)
  const draws = [], bindings = []
  engine._currentDrawContext = { setBuffer: (name, data) => bindings.push([name, data]) }
  bindBlades(layouts[0].material)
  t.mock.method(engine, 'drawElementsType', (...args) => draws.push(args.slice(1, 4)))
  const end = () => scene.onAfterRenderObservable.notifyObservers(scene)
  flags.shadows = 'pending'
  end()
  assert.equal(scene.meshes.length, 1)
  flags.shadows = 'ready'
  end()
  const layout = [
    [],
    [['corner', 16, 0, 5126, false, 0], ['plot', 4, 0, 5126, false, 1]],
    [['origin', 32, 0, 5126, false, 1], ['detail', 32, 16, 5126, false, 1]],
    [['pick', 4, 0, 5126, false, 1]],
    [],
  ]
  const retained = []
  for (let i = 0; i < layout.length; i++) {
    assert.ok(landingPending(root))
    const live = scene.meshes.filter(m => m.isEnabled())
    assert.equal(live.length, 1)
    const mesh = live[0]
    if (i < layouts.length) assert.equal(mesh.material, layouts[i].material)
    assert.deepEqual(mesh.getIndices(), new Uint16Array(3))
    assert.ok(mesh.metadata.skipRadiance)
    const batch = bladesOf(mesh)
    const binding = batch?.buffer.getBuffer()
    if (i === 0) {
      assert.equal(batch.count, 1)
      assert.equal(batch.bytes, 16)
      assert.ok(binding)
    } else assert.equal(batch, undefined)
    for (const [name, ...fields] of layout[i]) {
      const v = mesh.getVertexBuffer(name)
      assert.deepEqual([v.byteStride, v.byteOffset, v.type, v.normalized, v.instanceDivisor], fields, name)
      if (i === 2) assert.equal(v.getData().byteLength, 8192)
    }
    mesh.onBeforeDrawObservable.add(() => retained.push(mesh.subMeshes[0].effect))
    scene.render()
    assert.equal(draws.length, i + 1)
    assert.deepEqual(draws[i], [0, 3, i === 0 ? undefined : 1])
    if (i === 0) {
      assert.deepEqual(bindings, [['bladeRecords', binding]])
      assert.ok(batch.buffer.isDisposed)
    }
    assert.ok(mesh.isDisposed())
    assert.ok(!baked)
  }
  scene.render()
  assert.ok(baked)
  assert.ok(!landingPending(root))
  delete flags.launch
  scene.render()
  assert.equal(draws.length, layout.length)
  assert.equal(retained.length, layout.length)
  assert.ok(retained.every(effect => effect && !effect.isDisposed))
})

test('cancellation and retirement release both storage and instanced trials', t => {
  for (const retire of [false, true]) for (const stage of ['fields','limbs']) {
    const { scene, root, flags } = rig(t)
    plants(scene, root)
    scene.render()
    if (stage === 'limbs') scene.render()
    assert.ok(landingPending(root))
    const mesh = scene.getMeshByName(stage+' shader trial')
    const batch = bladesOf(mesh)
    if (retire) root.dispose()
    else delete flags.launch
    scene.onAfterRenderObservable.notifyObservers(scene)
    assert.ok(mesh.isDisposed())
    if (stage === 'fields') assert.ok(batch.buffer.isDisposed)
    assert.ok(!landingPending(root))
    assert.ok(!scene.meshes.some(m => m.name.endsWith('shader trial')))
  }
})
