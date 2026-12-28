import assert from 'node:assert/strict'
import test from 'node:test'
import { setTimeout as wait } from 'node:timers/promises'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { Plane } from '@babylonjs/core/Maths/math.plane.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import '@babylonjs/core/Meshes/thinInstanceMesh.js'
import { Scene } from '@babylonjs/core/scene.js'
import { TerminalMaterial } from '../src/sandbox/renderer/terminal.ts'

async function assembly(t) {
  const engine = new NullEngine(), scene = new Scene(engine)
  t.after(() => { scene.dispose(); engine.dispose() })
  const camera = new FreeCamera('flight', new Vector3(3, 1, -3), scene)
  camera.setTarget(Vector3.Zero())
  scene.activeCamera = camera
  engine.currentRenderPassId = camera.renderPassId
  const material = new TerminalMaterial('shell', scene)
  const mesh = new Mesh('building', scene)
  mesh.material = material
  material.disableLighting = true
  material.fogEnabled = false
  mesh.setVerticesData('position', [-1, -1, 0, 1, -1, 0, 0, 1, 0])
  mesh.setIndices([0, 1, 2])
  const instance = () => mesh.thinInstanceSetBuffer('matrix', Float32Array.from(Matrix.Identity().m), 16)
  instance()
  const part = mesh.subMeshes[0]
  const full = t.mock.method(StandardMaterial.prototype, 'isReadyForSubMesh').mock
  const checks = () => full.callCount()
  const check = (instances = true) => material.isReadyForSubMesh(mesh, part, instances)
  for (let i = 0; i < 100; i++) {
    scene.render()
    if (part.effect?.isReady() && !part._drawWrapper._forceRebindOnNextCall) break
    await wait(10)
  }
  assert.ok(part.effect?.isReady() && checks() > 0)
  const expectFull = (draw = check) => {
    const before = checks()
    draw()
    assert.ok(checks() > before, 'expected Babylon to prepare the program')
  }
  return { camera, mesh, material, scene, engine, instance, part, checks, check, expectFull }
}

test('consecutive clean draws reuse the shell program and still bind live inputs', async t => {
  const { camera, mesh, material, scene, checks, expectFull } = await assembly(t)
  const before = checks(), positions = []
  material.onBindObservable.add(() => positions.push(camera.position.x))
  for (let i = 0; i < 5; i++) {
    camera.position.x = 3 + .01 * i
    scene.render()
  }
  assert.equal(checks(), before)
  assert.deepEqual(positions, [3, 3.01, 3.02, 3.03, 3.04])
  assert.equal(material.isFrozen, false)
  material.markDirty(true)
  expectFull(() => scene.render())
  mesh.setEnabled(false)
  scene.render()
  mesh.setEnabled(true)
  expectFull(() => scene.render())
  scene.clipPlane = new Plane(0, 1, 0, 0)
  expectFull(() => scene.render())
  scene.clipPlane = null
  expectFull(() => scene.render())
})

test('capture, pass, camera and visibility changes require fresh readiness', async t => {
  const { scene, camera, engine, expectFull, mesh } = await assembly(t)
  scene.metadata = { portCapture: true }
  expectFull()
  scene.metadata.portCapture = false
  expectFull()
  const id = engine.createRenderPassId('reflection')
  engine.currentRenderPassId = id
  expectFull()
  engine.currentRenderPassId = camera.renderPassId
  expectFull()
  engine.releaseRenderPassId(id)
  scene.activeCameras = [camera]
  expectFull()
  scene.activeCameras = null
  expectFull()
  camera.mode = 1
  expectFull()
  mesh.isVisible = false
  expectFull()
  mesh.isVisible = true
  expectFull()
})

test('new instances, replaced metadata, program loss and rebuilt contexts bypass a warm entry', async t => {
  const { material, mesh, part, check, expectFull, scene, instance } = await assembly(t)
  mesh.metadata = { streetInstances: true }
  expectFull()
  const linked = part.effect
  const changed = t.mock.method(linked, 'getPipelineContext', () => ({}))
  expectFull()
  changed.mock.restore()
  expectFull()
  const lost = t.mock.method(linked, 'isReady', () => false)
  scene.incrementRenderId()
  expectFull(() => assert.equal(check(), false))
  lost.mock.restore()
  expectFull()
  mesh.thinInstanceSetBuffer('matrix', null)
  expectFull(() => check(false))
  instance()
  expectFull()
  mesh.material = null
  scene.render()
  mesh.material = material
  expectFull(() => scene.render())
})
