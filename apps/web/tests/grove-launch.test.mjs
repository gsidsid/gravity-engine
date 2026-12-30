import assert from 'node:assert/strict'
import test from 'node:test'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Scene } from '@babylonjs/core/scene.js'
import { grown, natives } from '../src/sandbox/genesis/natives.ts'
import { prepareGroves } from '../src/sandbox/renderer/groveLaunch.ts'
import { landingPending, prepareRockFace } from '../src/sandbox/renderer/landing.ts'

const herb = natives.findIndex((n, i) => i >= grown && !n.tree)
const sites = { globe: true, theme: 'meadow' }
const rootX = 700, rootZ = -420, altitude = 220

// Survey coordinates, deliberately offset from both the origin and sea level.
function stand(...roots) {
  const trees = roots.flatMap(([kind, x = 0, z = 0, height = 6]) =>
    [rootX + x, altitude, rootZ + z, height, 0, 0, .5, kind])
  return [{ x: 576, z: -576, yMin: altitude, yMax: altitude, trees: Float32Array.from(trees) }]
}

function setup(t) {
  const engine = new NullEngine(), scene = new Scene(engine)
  scene.activeCamera = new FreeCamera('Chase', Vector3.Zero(), scene)
  engine.currentRenderPassId = scene.activeCamera.renderPassId
  const root = new TransformNode('Grove', scene)
  root.position.set(-rootX, -altitude, -rootZ)
  const flags = { launch: 'preparing', scenery: 'whole', shadows: 'ready' }
  t.mock.method(engine, 'getRenderingCanvas', () => ({ dataset: flags }))
  const draws = []
  t.mock.method(engine, 'drawElementsType', (...args) => draws.push(args.slice(1, 4)))
  function tree(name) {
    const mesh = new Mesh(name, scene)
    mesh.parent = root
    mesh.setEnabled(false)
    mesh.material = new ShaderMaterial(name, scene, {
      vertexSource: 'precision highp float;void main(){gl_Position=vec4(0.);}',
      fragmentSource: 'precision highp float;void main(){gl_FragColor=vec4(1.);}',
    }, { attributes: ['position'], defines: ['#define ' + name] })
    return mesh
  }
  const sources = { timber: tree('timber'), trees: tree('trees'), herbs: tree('herbs') }
  t.after(() => { scene.dispose(); engine.dispose() })
  return { scene, root, flags, sources, draws }
}

test('only nearby grove forms on a low, active world launch require a draw', t => {
  const { scene, root, flags, sources } = setup(t)
  const grove = stand([0], [herb], [0, 0, 0, 3])
  for (const data of [{}, { ...sites, port: true }, { ...sites, town: true }]) {
    prepareGroves(root, data, grove, sources)
    assert.equal(landingPending(root), false)
  }
  prepareGroves(root, sites, [], sources)
  prepareGroves(root, sites, stand([7], [0, 80, 80], [herb, 111]), sources)
  root.position.y -= 120
  prepareGroves(root, sites, grove, sources)
  root.position.y += 120
  flags.launch = 'ready'
  prepareGroves(root, sites, grove, sources)
  flags.launch = 'preparing'
  assert.equal(landingPending(root), false)
  prepareGroves(root, sites, stand([0, 182], [herb, 17]), sources)
  scene.render()
  assert.equal(scene.meshes.find(m => m.isEnabled()).material, sources.herbs.material)
  scene.render()
  assert.equal(landingPending(root), false)
})

test('the three grove trials keep exact buffer formats, no triangle area and precede the rock bake', t => {
  const { scene, root, flags, sources, draws } = setup(t)
  const grove = stand([0], [0, 0, 0, 4], [herb], [herb])
  prepareGroves(root, sites, grove, sources)
  prepareGroves(root, sites, grove, sources)
  let baked = false
  prepareRockFace(root, () => baked = true)
  flags.shadows = 'pending'
  scene.render()
  assert.equal(scene.meshes.length, 3)
  flags.shadows = 'ready'
  scene.render()
  for (const [name, source] of Object.entries(sources)) {
    const shared = name === 'timber'
    assert.ok(landingPending(root))
    const [mesh, extra] = scene.meshes.filter(m => m.isEnabled())
    assert.equal(extra, undefined)
    assert.equal(mesh.material, source.material)
    assert.equal(mesh.isPickable, false)
    assert.equal(mesh.metadata.skipRadiance, true)
    assert.deepEqual(mesh.getIndices(), shared ? new Uint16Array(3) : new Uint32Array(3))
    const layout = shared ? {
      position: [3, 12, 0, 5126, false, 0], treeNormal: [3, 12, 0, 5126, false, 0],
      profile: [4, 16, 0, 5126, false, 0], origin: [4, 32, 0, 5126, false, 1], detail: [4, 32, 16, 5126, false, 1],
    } : {
      position: [3, 28, 0, 5126, false, 0], treeNormal: [3, 28, 16, 5120, true, 0],
      profile: [4, 28, 12, 5121, true, 0], own: [4, 28, 20, 5123, true, 0],
    }
    for (const [field, expected] of Object.entries(layout)) {
      const v = mesh.getVertexBuffer(field)
      assert.deepEqual([v.getSize(), v.byteStride, v.byteOffset, v.type, v.normalized, v.instanceDivisor], expected, field)
    }
    scene.render()
    assert.ok(mesh.isDisposed())
    assert.equal(source.isEnabled(), false)
    assert.equal(baked, false)
  }
  assert.deepEqual(draws.map(([first, count, copies]) => [first, count, copies || 1]), [[0, 3, 1], [0, 3, 1], [0, 3, 1]])
  scene.render()
  assert.ok(baked)
  assert.equal(landingPending(root), false)
})

test('a cancelled departure releases its current and waiting grove draws', t => {
  const { scene, root, flags, sources, draws } = setup(t)
  prepareGroves(root, sites, stand([0], [herb]), sources)
  scene.render()
  assert.ok(landingPending(root))
  delete flags.launch
  scene.onAfterRenderObservable.notifyObservers(scene)
  assert.equal(landingPending(root), false)
  scene.render()
  assert.equal(scene.meshes.length, 3)
  assert.equal(draws.length, 0)
})
