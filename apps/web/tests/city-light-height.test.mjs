import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Scene } from '@babylonjs/core/scene.js'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/[.](ts|json|js)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { openWeb } = await import('../src/sandbox/light/web.ts')
const { Pipeline } = await import('../src/sandbox/light/pipeline.ts').finally(() => hooks.deregister())

test('Copper railway doors and road traffic cast at the visible height of a shifted city', t => {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  const web = openWeb(scene)
  t.after(() => { web.dispose(); scene.dispose(); engine.dispose() })
  function node(name, parent) {
    const n = new TransformNode(name, scene)
    if (parent) n.parent = parent
    return n
  }
  const town = node('town')
  town.rotation.y = .43
  town.position.set(1640, -209.5, -68)
  const site = node('hub', town)
  const streets = node('streets', town)
  const rail = node('rail', town)
  web.aboveSeaLevel(rail, 180)
  web.aboveSeaLevel(streets, 180)
  const pipeline = Object.assign(Object.create(Pipeline.prototype), { frame: { raySite: site }, toSolids: Matrix.Identity() })
  const actors = []
  function follow(parent, x, y, z) {
    const mesh = node('actor', parent)
    mesh.getVerticesData = () => [0, 0, 0, 12, 0, 0, 0, 2, 18]
    mesh.getIndices = () => [0, 1, 2]
    const draw = Matrix.Translation(x, y, z).m.slice()
    const actor = { mesh, draw, count: 1 }
    actors.push(actor)
    web.follow(mesh, draw, () => actor.count, () => {})
    return actor
  }
  // Copper P1 places intercity doors at about 190 m ASL on a 180 m site.
  const door = follow(node('train', rail), 2695.9, 189.61, 1680.2)
  const car = follow(streets, 39, 185, -2)
  follow(node('air traffic', site), 0, 70, 2)
  const update = () => {
    web.deckHeight = pipeline.placeSolids().position.y
    const original = actors.map(a => a.draw.slice())
    assert.ok(web.update(Infinity))
    const active = actors.filter(a => a.count)
    assert.equal(web.moving, active.length)
    for (const [i, actor] of active.entries()) {
      const visible = Vector3.TransformCoordinates(Vector3.FromArray(actor.draw, 12), actor.mesh.computeWorldMatrix(true))
      const local = Vector3.TransformCoordinates(visible, pipeline.toSolids)
      const slot = web.actors.order.indexOf(i)
      // Recover a pure translation from the inverse rows sent to the ray shader.
      const offset = (2048 + slot) * 16
      const actual = Vector3.FromArray([3, 7, 11].map(k => -web.data[offset + k]))
      assert.ok(Vector3.Distance(actual, local) < .002, [actual, local].join(' vs '))
      assert.equal(web.liveBox[6 * i + 1], actual.y)
      assert.equal(web.liveBox[6 * i + 4], actual.y + 2)
      assert.deepEqual(actor.draw, original[actors.indexOf(actor)])
    }
  }
  site.position.y = 180
  update()
  const writes = t.mock.method(engine, 'updateTextureData')
  update()
  assert.equal(writes.mock.callCount(), 0)
  site.position.y -= 4.5
  update()
  assert.equal(writes.mock.callCount(), 2)
  car.count = 0
  door.draw[13] += 3
  update()
  car.count = 1
  site.position.y = 180
  update()
})

test('a snow query sees current street poses beyond both a clipped row and a full tree', t => {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  const web = openWeb(scene)
  t.after(() => { web.dispose(); scene.dispose(); engine.dispose() })
  const district = new TransformNode('district', scene)
  web.aboveSeaLevel(district, 180)
  function track(draw, count) {
    const mesh = new TransformNode('fleet', scene)
    mesh.parent = district
    mesh.getVerticesData = () => [0, 0, 0, 12, 0, 0, 0, 2, 18]
    mesh.getIndices = () => [0, 1, 2]
    web.follow(mesh, draw, count, () => {})
  }
  let n = 2049
  const cars = new Float32Array(n * 16)
  for (let i = 0; i < n; ++i) Matrix.Translation(50 * i, 207, 0).copyToArray(cars, i * 16)
  const train = Matrix.Translation(-81, 194, 10).m.slice()
  track(cars, () => n)
  track(train, () => 1)
  web.deckHeight = 180
  assert.ok(web.update(Infinity))
  assert.equal(web.moving, 2048)
  function check(draw, at) {
    const x = draw[at + 12], z = draw[at + 14]
    const expected = Math.fround(draw[at + 13] - web.deckHeight)
    const query = web.nearestMover(x, expected, z, 1, 1)
    assert.equal(query?.matrix[13], expected)
    assert.equal(web.nearestMover(x, draw[at + 13], z, 1, 1), undefined)
  }
  check(cars, 2048 * 16)
  check(train, 0)
  web.deckHeight = 175.123
  train[13] += 33
  cars[13] += 25
  check(cars, 0)
  check(train, 0)
  n = 1
  assert.ok(web.update())
  assert.equal(web.moving, 2)
  check(train, 0)
  assert.equal(web.liveBox[7], Math.fround(train[13] - web.deckHeight))
})
