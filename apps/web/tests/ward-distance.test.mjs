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
import { instanceUploads } from './instance-uploads.mjs'
import { Placements, residency } from '../src/sandbox/urban/placements.ts'
import { finish } from '../src/sandbox/view/slices.ts'
import { adopt, look, seen } from '../src/sandbox/view/detail.ts'
import { pavementLens, skylineLens, street } from '../src/sandbox/urban/pavement/level.ts'

const hooks = registerHooks({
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
const { Streets, place } = await import('../src/sandbox/urban/batches.ts')
const { galleries } = await import('../src/sandbox/urban/galleries.ts')
const { districts } = await import('../src/sandbox/urban/horizon.ts')
hooks.deregister()

function survey(t) {
  const engine = new NullEngine(), scene = new Scene(engine)
  const root = new TransformNode('capital', scene)
  scene.activeCamera = new FreeCamera('approach', Vector3.Zero(), scene)
  scene.activeCamera.maxZ = 52000
  const streets = new Streets(root, { material: new StandardMaterial('port', scene) })
  t.after(() => { scene.dispose(); engine.dispose() })
  return { engine, root, streets }
}

test('pavement follows the lens but keeps the open sides of a street and every walking court', t => {
  const prior = seen()
  t.after(() => adopt(prior))
  adopt({ pixel: 1 / 800, sharpness: 1 })
  const place = pavementLens()
  assert.equal(place(0, 0, 2000), street.quarter)
  assert.equal(place(0, 0, 6200), street.quarter)
  assert.equal(place(0, street.quarter, 1630), street.quarter)
  assert.equal(place(0, street.pieces, 1630), street.pieces)
  const band = new Set(Array.from({ length: 32 }, (_, i) => place(i, 0, 1800)))
  assert.equal(band.size, 2)
  look(.32, 1080)
  assert.equal(pavementLens()(0, street.quarter, 2000), street.pieces)
  assert.equal(pavementLens()(0, street.skyline, 6200), street.quarter)
  look(1.3, 480)
  assert.equal(pavementLens()(0, street.skyline, 965), street.pieces)
  assert.equal(pavementLens()(0, street.skyline, 7300), street.quarter)
})

test('only wards which actually leave the view relinquish their slots', () => {
  const { previous, seen, finish } = residency(12)
  const gone = [], arrivals = []
  const record = (i, level) => gone.push([i, level])
  const enter = (i, level) => arrivals.push([i, level])
  seen[0] = seen[1] = 2
  seen[11] = 1
  finish(record, enter)
  assert.equal(previous[0], 2)
  assert.equal(seen[0], 0)
  seen[0] = 1
  seen[11] = 2
  finish(record, enter)
  assert.deepEqual(gone, [[1, 2]])
  finish(record, enter)
  finish(record, enter)
  assert.deepEqual(gone, [[1, 2], [0, 1], [11, 2]])
  assert.deepEqual(arrivals, [[0, 2], [1, 2], [11, 1], [0, 1], [11, 2]])
})

test('retained houses survive unordered eviction, growth, resize and context restoration', t => {
  const { engine, streets } = survey(t)
  const lens = seen()
  t.after(() => adopt(lens))
  const count = 1400, slots = new Uint32Array(count), source = new Float32Array(count * 16)
  for (let i = 0; i < count; i++) place(source, i * 16, i, i % 17, -i, 0, 1, 3, 2, 4)
  let rows = 0, created = 0
  const designs = [0, 1].map(id => {
    const model = streets.part('house ' + id, g => g.box(0x476a51, [0, 0, 0], [1, 2, 1]))
    const houses = new Placements(model, source, slots, i => i % 7)
    finish(streets.load(model))
    const { mesh } = model
    const install = mesh.thinInstanceSetBuffer.bind(mesh)
    t.mock.method(mesh, 'thinInstanceSetBuffer', (kind, data, ...args) => {
      if (kind === 'matrix') created++
      install(kind, data, ...args)
    })
    return { model, houses, check() {
      if (!model.count) return assert(!mesh.isVisible && !mesh.isEnabled())
      assert(mesh.isVisible && mesh.isEnabled())
      assert.equal(model.count, mesh.thinInstanceCount * 16)
      const memory = new Float32Array(live.get(mesh.getVertexBuffer('world0').getBuffer()).buffer)
      const drawing = new Float32Array(live.get(mesh.getVertexBuffer('cityDrawing').getBuffer()).buffer)
      assert.deepEqual(memory.subarray(0, model.count), model.data.subarray(0, model.count))
      for (let i = 0; i < model.count; i += 16) {
        const address = memory[i + 12]
        assert.equal(address % 2, id)
        assert.equal(slots[address], i / 16 + 1)
        assert.equal(drawing[i / 16], address % 7)
      }
    } }
  })
  const live = instanceUploads(engine, (buffer, _offset, length) => {
    if (designs.some(({ model }) => model.mesh.getVertexBuffer('world0')?.getBuffer() === buffer)) rows += length / 64
  })
  const eye = { x: 0, y: 0, z: 0 }
  function frame(keep) {
    if (keep) eye.x += 12
    assert(streets.begin(eye))
    if (keep) {
      let visible = 0
      for (let i = 0; i < count; i++) {
        const show = keep(i)
        designs[i % 2].houses.set(i, show)
        assert.equal(!!slots[i], show)
        visible += +show
      }
      assert.equal(designs[0].model.count + designs[1].model.count, 16 * visible)
    }
    streets.end()
    for (const design of designs) design.check()
  }
  frame(i => i < 1000)
  frame(i => i < 1000)
  assert.equal(rows, 0)
  frame(i => i < 1000 && i !== 300 && i !== 501)
  assert(rows > 0 && rows < 200)
  for (const { model, check } of designs) {
    // A middle page must survive a rebuild without another change of view.
    model.mesh.getVertexBuffer('world0')._rebuild()
    model.mesh.getVertexBuffer('cityDrawing')._rebuild()
    check()
  }
  frame(i => i > 1 && i < 1000 && i !== 300 && i !== 501)
  for (const { model, check } of designs) {
    // A first-page write must leave room to repopulate the whole skyline.
    const matrix = model.mesh.getVertexBuffer('world0')
    const drawing = model.mesh.getVertexBuffer('cityDrawing')
    matrix._rebuild()
    drawing._rebuild()
    assert.ok(matrix.getData() === model.data)
    assert.ok(drawing.getData() === model.mesh._userThinInstanceBuffersStorage.data.cityDrawing)
    check()
  }
  frame(i => i % 3 === 0)
  frame(() => false)
  frame(() => true)
  frame(i => i % 11 !== 0)
  for (const { houses } of designs) houses.clear()
  assert(slots.every(row => !row))
  frame(i => i >= 900)
  assert.equal(streets.begin(eye), false)
  look(.8, 2160)
  frame()
  assert.equal(streets.begin(eye), false)
  const before = created
  engine.onContextRestoredObservable.notifyObservers(engine)
  frame()
  assert.equal(created, before + 2)
})

test('changing a nearby row uploads only the suffix after retained instances, including after growth', t => {
  const { engine, root, streets } = survey(t)
  const model = streets.part('composite', g => g.box(0x476a51, [0, 0, 0], [1, 2, 1]))
  finish(streets.load(model))
  const writes = []
  const mesh = model.mesh
  const live = instanceUploads(engine, (buffer, offset, length) => {
    if (buffer === mesh.getVertexBuffer('world0').getBuffer()) writes.push([offset / 64, length / 64])
  })
  function frame(x, ...current) {
    root.position.x = -x
    assert(streets.begin({ x, y: 0, z: 0 }))
    if (streets.beginDistant()) {
      for (let i = 0; i < 3; i++) streets.stand(model, 80 * i, 0, 8200, 1, 0)
      streets.endDistant()
    } else assert(streets.reusing)
    for (const p of current) streets.stand(model, p, 0, 100, 1, 0)
    streets.end()
    assert.equal(mesh.thinInstanceCount, 3 + current.length)
    const device = new Float32Array(live.get(mesh.getVertexBuffer('world0').getBuffer()).buffer)
    assert.deepEqual(device.subarray(0, model.count), model.data.subarray(0, model.count))
  }
  frame(0, 7)
  frame(12, 8)
  mesh.getVertexBuffer('world0')._rebuild()
  frame(24, 8)
  frame(36, 8, 12, 13)
  frame(48, 8, 18)
  frame(60)
  frame(72, 9, 10, 11)
  assert.deepEqual(writes, [[3, 1], [4, 1], [3, 3]])
})

test('a collector stays under both passages and returns at the correct seam', t => {
  const { streets, root } = survey(t)
  const city = {
    wards: [[0, 0, 150, 50, 400, 160, 1, 0, 0, 0, 6, 42],
      [0, 145, 150, 50, 450, 260, 1, 0, 0, 0, 6, 17]],
    galleries: [[0, 1]],
  }
  const lower = finish(galleries(streets, districts(), city, 'ice', { line() {} }, () => {}))
  const floor = streets.part('collector slab', () => assert.fail('missing collector'))
  finish(streets.load(floor))
  function frame(z, seam) {
    const eye = { x: 0, y: 382, z }
    root.position.set(0, -eye.y, -z)
    assert(streets.begin(eye))
    if (seam) lower.draw([0], eye)
    lower.finish()
    streets.end()
    assert.equal(floor.count, seam ? 16 : 0)
    if (seam) {
      assert.equal(floor.data[13], Math.fround(382 - seam))
      assert.equal(floor.data[5], Math.fround(382 - 190 - seam))
    }
  }
  frame(-8000, 3)
  frame(-70, 7.8)
  frame(-9000, 3)
  frame(-18000, 0)
  frame(-100, 7.8)
})

test('distant blocks retain the surveyed model through a brake, with a stable margin on a return zoom', t => {
  const prior = seen()
  t.after(() => adopt(prior))
  adopt({ pixel: 2*Math.tan(.73/2)/720, sharpness: 2/3 })
  const lens = skylineLens()
  assert.ok(lens.far < 3100, 'keep the full distant Dustport view in the skyline')
  const limits = new Set()
  for (let i=0; i<96; i++) {
    const arrive = lens.range(i,street.skyline), leave = lens.range(i,street.quarter)
    assert.equal(arrive,lens.range(i,0))
    assert.ok(1640 <= arrive && arrive < leave && leave <= lens.far)
    limits.add(arrive)
  }
  assert.equal(limits.size,96)
  look(1.3,480)
  assert.equal(skylineLens().range(0,0),1640)
  look(.12,2160)
  assert.equal(skylineLens().far,7300)
  assert.equal(skylineLens().range(51,street.pieces),7300)
})
