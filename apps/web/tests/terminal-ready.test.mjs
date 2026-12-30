import assert from 'node:assert/strict'
import test from 'node:test'
import { Matrix } from '@babylonjs/core/Maths/math.vector.js'
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage.js'
import { surfaceOrder } from '../src/gpu/surfaces.ts'
import { terminal } from './terminal-fixture.mjs'

test('consecutive frames reuse their shell program and bind the current camera, weather and world', (t) => {
  const { camera, mesh, material, scene, programs, check, bind, field, view } = terminal(t)
  const seen = []
  material.onBindObservable.add((m) => seen.push(m))
  for (let frame = 0; frame < 12; frame++) {
    camera.position.x = frame * 0.03
    camera.fov = 0.62 + frame * 0.02
    scene.setTransformMatrix(camera.getViewMatrix(), camera.getProjectionMatrix())
    scene.incrementRenderId()
    field.time += 0.02
    field.climate = frame % 3
    view.frame.sunward.y -= 0.1
    assert.ok(check())
    const world = Matrix.Translation(8 + frame, 3, 1)
    const bound = bind(world)
    assert.equal(bound.get('world')[0], world)
    assert.equal(bound.get('cameraPosition')[0], camera.globalPosition)
    assert.ok(Math.abs(camera.globalPosition.x - camera.position.x) < 1e-6)
    assert.equal(bound.get('projection')[0], scene.getProjectionMatrix())
    assert.equal(bound.get('viewProjection')[0], scene.getTransformMatrix())
    assert.deepEqual(bound.get('portTime'), [field.time])
    assert.deepEqual(bound.get('portClimate'), [field.climate])
    assert.deepEqual(bound.get('sun'), [view.frame.sunward])
  }
  assert.equal(programs.length, 1)
  assert.equal(programs[0].shaderLanguage, ShaderLanguage.WGSL)
  assert.equal(seen.length, 12)
  assert.ok(seen.every((m) => m === mesh))
})

test('each pass acquires its own reference and must wait for the program and texture', (t) => {
  const { camera, engine, part, programs, check, sheets, mesh } = terminal(t)
  sheets.map.ready = false
  assert.equal(check(), false)
  assert.equal(part._drawWrapper._wasPreviouslyReady, false)
  sheets.map.ready = true
  assert.equal(check(), true)
  const original = part._drawWrapper
  const id = engine.createRenderPassId('survey')
  engine.currentRenderPassId = id
  assert.ok(check())
  assert.notEqual(part._drawWrapper, original)
  assert.equal(programs.length, 2)
  engine.currentRenderPassId = camera.renderPassId
  assert.equal(part._drawWrapper, original)
  mesh.setEnabled(false)
  mesh.setEnabled(true)
  part.effect.ready = false
  assert.equal(check(), false)
  part.effect.ready = true
  assert.ok(check())
  const previous = part.effect
  previous.isDisposed = true
  assert.ok(check())
  assert.notEqual(part.effect, previous)
  assert.equal(programs.length, 3)
  engine.releaseRenderPassId(id)
})

test('new instances, live surveys, arrivals and silhouettes select their own layout and draw phase', (t) => {
  const { mesh, part, check, instance, programs } = terminal(t)
  const phase = (expected, copies = true) => {
    assert.ok(check(copies))
    assert.equal(surfaceOrder(part), expected)
    return programs.at(-1)
  }
  assert.match(phase(1).defines, /THIN_INSTANCES/)
  mesh.thinInstanceSetBuffer('matrix', null)
  assert.doesNotMatch(phase(1, false).defines, /INSTANCES/)
  instance()
  mesh.metadata = { daylight: {}, streetInstances: true }
  assert.match(phase(0).defines, /CITY_OPAQUE/)
  mesh.metadata.cityEntry = { share: 0.3 }
  assert.doesNotMatch(phase(1).defines, /CITY_OPAQUE/)
  mesh.metadata = { daylight: {}, streetInstances: true, cityShapes: {} }
  assert.match(phase(2).defines, /CITY_SHAPES/)
  assert.doesNotMatch(phase(0, false).defines, /CITY_SHAPES/)
  mesh.metadata = null
  assert.doesNotMatch(phase(1).defines, /CITY_COVER/)
})
