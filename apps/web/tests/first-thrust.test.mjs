import assert from 'node:assert/strict'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { Scene } from '@babylonjs/core/scene.js'
import { prepareIgnition } from '../src/sandbox/particles/ignition.ts'

function flight(t) {
  const engine = new NullEngine(), scene = new Scene(engine)
  t.after(() => { scene.dispose(); engine.dispose() })
  function jet() {
    const mesh = new Mesh('jet', scene)
    const material = new ShaderMaterial('gas', scene, {
      vertexSource: 'attribute vec3 position; void main(){gl_Position=vec4(position,1.);}',
      fragmentSource: 'void main(){gl_FragColor=vec4(1.);}',
    }, { attributes: ['position'], uniforms: [], needAlphaBlending: true })
    mesh.setVerticesData('position', [-1, -1, 0, 1, -1, 0, 0, 1, 0])
    mesh.setIndices([0, 1, 2])
    mesh.material = material
    mesh.setEnabled(false)
    let calls = 0
    const check = material.isReadyForSubMesh.bind(material)
    material.isReadyForSubMesh = (...args) => { calls++; return check(...args) }
    material.onBindObservable.add(() => assert.fail('prepared a draw instead of the program'))
    prepareIgnition(mesh, material)
    return { mesh, material, part: mesh.subMeshes[0], calls: () => calls }
  }
  return { engine, scene, jet, frame: () => scene.onBeforeRenderObservable.notifyObservers(scene) }
}

test('disabled jets share the live fog program from preparation through first thrust', t => {
  const { scene, jet, frame } = flight(t)
  const a = jet(), b = jet()
  assert.equal(a.calls(), 0)
  scene.fogMode = Scene.FOGMODE_EXP2
  frame()
  frame()
  const effect = a.part.effect
  assert.ok(effect)
  assert.match(effect.defines, /#define FOG\b/)
  assert.doesNotMatch(effect.defines, /#define INSTANCES\b/)
  for (const { mesh, part, calls, material } of [a, b]) {
    assert.equal(calls(), 1)
    assert.equal(mesh.isEnabled(), false)
    assert.equal(part.effect, effect)
    mesh.setEnabled(true)
    material.isReadyForSubMesh(mesh, part, false)
    assert.equal(part.effect, effect)
  }
})

test('abandoned effects never ask the driver for a program', t => {
  const { jet, frame } = flight(t)
  const disposed = jet(), replaced = jet(), empty = jet()
  disposed.mesh.dispose()
  replaced.mesh.material = null
  empty.mesh.releaseSubMeshes()
  frame()
  for (const jet of [disposed, replaced, empty]) assert.equal(jet.calls(), 0)
})

test('ordinary readiness still handles a rebuilt submesh after preparation', t => {
  const { jet, frame } = flight(t)
  const { mesh, material, calls } = jet()
  frame()
  mesh.releaseSubMeshes()
  mesh.setIndices([2, 1, 0])
  const part = mesh.subMeshes[0]
  assert.ok(!part.effect)
  frame()
  assert.equal(calls(), 1)
  mesh.setEnabled(true)
  material.isReadyForSubMesh(mesh, part, false)
  assert.ok(part.effect)
  assert.equal(calls(), 2)
})
