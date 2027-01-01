import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { finish } from '../src/sandbox/view/slices.ts'

const hook = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (name.endsWith('.json')) return { ...next(name, context), importAttributes: { type: 'json' } }
      if (/^\.\.?\//.test(name) && !/[.](ts|json|js)$/.test(name))
        name += existsSync(new URL(name + '.ts', context.parentURL)) ? '.ts' : '/index.ts'
    }
    return next(name, context)
  },
})
const { Works } = await import('../src/sandbox/port/kit.ts')
const { prepareWorks } = await import('../src/sandbox/port/prepared.ts')
const { installInStages, installWorks } = await import('../src/sandbox/port/upload.ts')
const { surveyFixtures } = await import('../src/sandbox/urban/fixtures.ts')
const { facesOf } = await import('../src/sandbox/light/rooms.ts')
const { glaze } = await import('../src/sandbox/light/glass.ts')
const { Streets } = await import('../src/sandbox/urban/batches.ts')
hook.deregister()

function terminal(t) {
  const engine = new NullEngine(), scene = new Scene(engine)
  scene.activeCamera = new FreeCamera('flight', Vector3.Zero(), scene)
  const root = new TransformNode('terminal', scene)
  const material = new StandardMaterial('shared surface', scene)
  const streets = new Streets(root, { material })
  // NullEngine has no lighting pipeline. Request the same fixture data
  // and observe the array delivered to the survey.
  streets.lights = { survey() {} }
  const previous = globalThis.Worker, requests = []
  globalThis.Worker = class {
    postMessage(order) { requests.push({ order, send: this.onmessage }) }
    terminate() {}
  }
  t.after(() => {
    if (previous === undefined) delete globalThis.Worker
    else globalThis.Worker = previous
    scene.dispose()
    engine.dispose()
  })

  const shape = g => { g.box(0x334455, [-3.4, 8, -5], [4, 23, 14]) }
  const coarse = streets.part('Terminal apron', shape)
  finish(streets.load(coarse))
  const fine = streets.part('Terminal apron/1', () => assert.fail('unexpected foreground drawing'))
  fine.drawing = { section: 'apron', theme: 'ice', level: 1, rise: 172 }
  const g = new Works()
  g.heatedFloor(() => shape(g))
  g.face(3, 0, 8, -3, 4, 7, 1)
  g.lamp([2, 3, 4])
  const part = finish(prepareWorks(g, false, true))
  assert.ok(part.panel)
  const p = part.data.position
  const xyz = [0, 1, 2].map(axis => p.filter((_, i) => i % 3 === axis))
  part.localBounds = [...xyz.map(a => Math.min(...a)), ...xyz.map(a => Math.max(...a))]
  part.fixtures = surveyFixtures(part.data, part.panel, part.lamps)
  part.glazing = facesOf(part.data.position, part.data.uv)
  assert(part.glazing.faces.length)
  function visit(x, visible = true) {
    assert(streets.begin({ x, y: 0, z: 0 }))
    const chosen = visible && streets.request(fine, 50) ? fine : coarse
    streets.stand(chosen, 0, 0, 100, 1, 0)
    streets.end()
    streets.stream()
  }
  // One stream consumes the spare time. This also catches accidental
  // synchronous draining of the install generator.
  let now = 0
  t.mock.method(performance, 'now', () => ++now)
  return { root, scene, material, streets, coarse, fine, part, requests, visit }
}

test('the live terminal stays on its old drawing until one full replacement can be placed', t => {
  const { root, streets, coarse, fine, part, requests, visit, material } = terminal(t)
  visit(0)
  assert.equal(requests[0].order, fine.drawing)
  requests[0].send({ data: part })
  streets.stream()
  const partial = streets.workshop.getChildMeshes()[0]
  assert(partial)
  assert.deepEqual(partial.getVerticesDataKinds(), ['position'])
  let pieces = 0
  while (!fine.mesh && pieces++ < 20) {
    assert(!partial.isEnabled())
    assert(!partial.isVisible)
    assert(coarse.mesh.isEnabled())
    assert.equal(coarse.mesh.thinInstanceCount, 1)
    assert.equal(fine.sources, undefined)
    visit(10 * pieces)
  }
  assert(pieces >= 5 && pieces < 20)
  assert.equal(requests.length, 1)
  assert.equal(fine.mesh, partial)
  assert.equal(fine.mesh.parent, root)
  assert(!fine.mesh.isEnabled())
  assert(coarse.mesh.isEnabled())
  assert.equal(fine.sources, part.fixtures.rows)
  const baseline = installWorks({ ...part, localBounds: undefined, glazing: undefined }, material, root, 'reference')
  const mesh = fine.mesh
  assert.equal(glaze(mesh), part.glazing.faces)
  assert.deepEqual(glaze(mesh), glaze(baseline))
  for (const kind of ['position', 'normal', 'color', 'uv', 'uv2', 'portFace', 'pane', 'paneRise'])
    assert.deepEqual(mesh.getVerticesData(kind), baseline.getVerticesData(kind), kind)
  assert.deepEqual(mesh.getIndices(), baseline.getIndices())
  assert.equal(mesh.material, material)
  assert.equal(mesh.geometry.useBoundingInfoFromGeometry, false)
  assert.deepEqual(mesh.geometry.extend, baseline.geometry.extend)
  assert.deepEqual(mesh.getBoundingInfo().minimum, baseline.getBoundingInfo().minimum)
  assert.deepEqual(mesh.getBoundingInfo().maximum, baseline.getBoundingInfo().maximum)
  visit(180)
  assert(!coarse.mesh.isEnabled())
  assert(mesh.isEnabled())
  assert.equal(mesh.thinInstanceCount, 1)
})

test('a turn cancels a staged drawing and a later request starts with fresh buffers', t => {
  const { root, scene, material, streets, coarse, fine, part, requests, visit } = terminal(t)
  const before = scene.geometries.length
  visit(0)
  requests[0].send({ data: part })
  streets.stream()
  const partial = streets.workshop.getChildMeshes()[0]
  assert.equal(scene.geometries.length, before + 1)
  visit(3400, false)
  assert(partial.isDisposed())
  assert.equal(scene.geometries.length, before)
  assert.equal(streets.pending, undefined)
  assert.equal(fine.mesh, undefined)
  assert.equal(fine.sources, undefined)
  assert(coarse.mesh.isEnabled())
  assert(scene.materials.includes(material))
  visit(0)
  assert.equal(requests.length, 2)
  requests[1].send({ data: part })
  streets.stream()
  const next = streets.workshop.getChildMeshes()[0]
  assert(next && next !== partial)
  root.dispose()
  assert(next.isDisposed())
  assert.equal(streets.pending, undefined)
  assert.equal(scene.geometries.length, 0)
  assert(scene.materials.includes(material))
})

test('cancellation at each buffer boundary releases indices, attributes and the unfinished mesh', t => {
  const { scene, material, streets, part } = terminal(t)
  const before = scene.geometries.length
  for (let pause = 1; pause <= 8; pause++) {
    const work = installInStages(part, material, streets.workshop, 'cancel')
    for (let step = 0; step < pause; step++) assert(!work.next().done)
    const [mesh] = streets.workshop.getChildMeshes()
    assert(!mesh.isEnabled())
    if (pause === 6) assert(mesh.getTotalIndices() > 0 && !mesh.isVerticesDataPresent('portFace'))
    if (pause === 7) assert(mesh.isVerticesDataPresent('portFace') && !mesh.isVerticesDataPresent('pane'))
    if (pause === 8) assert(mesh.isVerticesDataPresent('pane') && !mesh.isVerticesDataPresent('paneRise'))
    work.return()
    assert(mesh.isDisposed())
    assert.equal(scene.geometries.length, before)
    assert(scene.materials.includes(material))
  }
})

test('native terminal shaders retain their primary streams and recover after an upload error', t => {
  const { scene, material, streets, part } = terminal(t)
  Object.assign(material, { terminalSurface: true, series: {} })
  const before = scene.geometries.length
  const work = installInStages(part, material, streets.workshop, 'native')
  assert(!work.next().done)
  const [partial] = streets.workshop.getChildMeshes()
  t.mock.method(partial, 'setVerticesData', () => { throw Error('device error') })
  assert.throws(() => finish(work), /device error/)
  assert(partial.isDisposed())
  assert.equal(scene.geometries.length, before)
  const next = installWorks(part, material, streets.workshop, 'retry')
  assert(next.isVisible && !next.isEnabled())
  assert(!next.isVerticesDataPresent('uv2'))
  assert.deepEqual(next.getVerticesData('uv'), part.data.uv)
  assert.deepEqual(next.getVerticesData('portFace'), part.panel)
  const surveyed = installWorks(part, material, streets.workshop, 'survey', true)
  assert.deepEqual(surveyed.getVerticesData('uv2'), part.data.uv2)
})
