import assert from 'node:assert/strict'
import test from 'node:test'
import { Matrix } from '@babylonjs/core/Maths/math.vector.js'
import { shellLayout, shellProgram, terminal } from './terminal-fixture.mjs'

test('only requested surface streams are declared and the skyline omits all close material samplers', (t) => {
  const { mesh } = terminal(t)
  const program = () => shellProgram(shellLayout(mesh, true))
  const base = program()
  assert.equal(base, program())
  assert.deepEqual(base.samplers, ['sheet', 'grainMap', 'finishMap', 'inkMap', 'inkFar', 'portFlux'])
  for (const slot of [
    'portHeights',
    'portScene',
    'portStar',
    'portFocus',
    'partSpan',
    'lampBase0',
    'lockAngle',
  ])
    assert.ok(!base.uniformsNames.includes(slot) && !base.samplers.includes(slot), slot)
  for (const stream of [
    'uv2',
    'motorDemand',
    'motorPhase',
    'portFace',
    'cityDrawing',
    'pane',
    'profilePane',
  ])
    assert.ok(!base.attributes.includes(stream), stream)
  mesh.setVerticesData('portFace', new Float32Array(12), false, 4)
  mesh.setVerticesData('motorPhase', new Float32Array(12), false, 4)
  mesh.metadata = { daylight: {}, streetInstances: true }
  const city = program()
  assert.ok(city.attributes.includes('portFace') && city.attributes.includes('motorDemand'))
  assert.ok(city.samplers.includes('legendFar') && city.samplers.includes('cityPosters'))
  assert.ok(!city.uniformsNames.includes('portShare'))
  mesh.metadata.cityShapes = {}
  const distant = program()
  assert.deepEqual(distant.attributes, [
    'normal',
    'cityDrawing',
    'world0',
    'world1',
    'world2',
    'world3',
  ])
  assert.deepEqual(distant.samplers, ['cityShapes', 'citySurvey', 'cityRoofs'])
  assert.deepEqual(distant.phase, 'skyline')
})

test('interleaved layouts bind their own resources and release replaced references after submission', (t) => {
  const { mesh, part, check, bind, wall, calls, engine } = terminal(t)
  const other = wall()
  assert.ok(check() && other.check())
  const shared = part.effect
  assert.equal(shared, other.part.effect)
  mesh.metadata = { daylight: { bind: (e) => e.setTexture('citySurvey', 'west') } }
  assert.ok(check())
  assert.equal(shared.references, 2)
  engine.onEndFrameObservable.notifyObservers(engine)
  assert.equal(shared.references, 1)
  assert.notEqual(part.effect, shared)
  for (const draw of [bind, other.bind, bind, other.bind]) {
    const values = draw()
    assert.ok(values.has('sheet'))
    const city = draw === bind
    assert.equal(values.has('citySurvey'), city)
    assert.ok(calls.every((c) => c.effect === (city ? part.effect : shared)))
  }
})

test('the world and opening share always follow the active mesh, including draws with one shared survey', (t) => {
  const { mesh, check, bind, programs, view, field, scene, engine } = terminal(t)
  const survey = (id) => ({ bind: (e, skyline) => e.setTexture('citySurvey', id + Number(skyline)) })
  mesh.metadata = { daylight: survey(12), cityEntry: { share: 0.3 } }
  assert.ok(check())
  const first = bind()
  assert.deepEqual(first.get('citySurvey'), [12])
  assert.deepEqual(first.get('portShare'), [0.3])
  assert.deepEqual(first.get('portFlux'), [engine.emptyTexture3D])
  const world = Matrix.Translation(123, 0, 95)
  mesh.metadata.cityEntry.share = 0.95
  view.portShare = 0.5
  assert.ok(check())
  const next = bind(world)
  assert.deepEqual(next.get('portShare'), [0.5])
  assert.equal(next.get('world')[0], world)
  assert.ok(!next.has('citySurvey'))
  mesh.metadata.daylight = survey(55)
  assert.ok(check())
  assert.deepEqual(bind().get('citySurvey'), [55])
  field.texture = { name: 'irradiance' }
  scene.incrementRenderId()
  assert.deepEqual(bind().get('portFlux'), [field.texture])
  assert.equal(programs.length, 1)
  mesh.metadata.cityShapes = 'horizon'
  assert.ok(check())
  const skyline = bind()
  assert.deepEqual(skyline.get('citySurvey'), [56])
  assert.deepEqual(skyline.get('cityShapes'), ['horizon'])
  assert.ok(!skyline.has('sheet') && !skyline.has('portFlux'))
  mesh.metadata.cityShapes = 'next tile'
  assert.deepEqual(bind().get('cityShapes'), ['next tile'])
})

test('an in-pass camera change, draw context reset or visibility change reacquires the live bindings', (t) => {
  const { scene, camera, mesh, part, check, bind } = terminal(t)
  assert.ok(check())
  assert.ok(bind().has('projection'))
  assert.ok(!bind().has('projection'))
  camera.fov = 0.49
  scene.setTransformMatrix(camera.getViewMatrix(), camera.getProjectionMatrix())
  assert.equal(bind().get('projection')[0], camera.getProjectionMatrix())
  part._drawWrapper._forceRebindOnNextCall = true
  assert.ok(bind().has('sheet'))
  assert.equal(part._drawWrapper._forceRebindOnNextCall, false)
  mesh.visibility = 0.375
  assert.ok(bind().has('sheet'))
  scene.resetCachedMaterial()
  assert.ok(bind().has('sheet'))
})
