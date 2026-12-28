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
import { WallReserve, launchWalls } from '../src/sandbox/urban/wallReserve.ts'
import { addressBook } from '../src/sandbox/urban/addressBook.ts'

const loader = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name === '../light/pipeline' && context.parentURL.endsWith('/urban/illuminance.ts'))
        return { shortCircuit: true, url: 'data:text/javascript,export const pipelineOf=s=>s.lighting' }
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (name.endsWith('.json')) return { ...next(name, context), importAttributes: { type: 'json' } }
      if (/^\.\.?\//.test(name) && !/[.](ts|json|js)$/.test(name))
        name += existsSync(new URL(name + '.ts', context.parentURL)) ? '.ts' : '/index.ts'
    }
    return next(name, context)
  },
})
const { Streets } = await import('../src/sandbox/urban/batches.ts')
loader.deregister()
const wall = (family, level = 1, variant = 0) => ({ theme: 'ice', family, level, variant })
function record(reserve, family, x, z, angle = 0, u = 15, v = 21, h = 65) {
  const gap = reserve.ward(x, z)
  const row = Float32Array.of(x,0,z,Math.cos(angle),Math.sin(angle))
  if (gap !== undefined) reserve.record(gap, family, row, 0, u, v, h)
  return row
}

test('every heading, 640 m of travel and tracking offset retain all potentially selected walls', () => {
  const start = [37155.1, -19291.4]
  let selected = 0, held = 0
  for (let i = 0; i < 120; ++i) {
    const reserve = new WallReserve(...start)
    const distance = 400+i*14, h = 48+i, u = 50, v = 23
    const [x,,z,c,s] = record(reserve, 17, start[0]+Math.cos(i)*distance,
      start[1]+Math.sin(i)*distance, i*.7, u, v, h)
    if (reserve.later(wall(17))) ++held
    for (let turn = 0; turn < 20; ++turn) for (let step = 0; step <= 640; step += 32) {
      const dx = start[0]+Math.cos(turn)*step+180*Math.cos(i)-x
      const dz = start[1]+Math.sin(turn)*step+180*Math.sin(i)-z
      const range = Math.hypot(Math.max(0,Math.abs(dx*c-dz*s)-u),Math.max(0,Math.abs(dx*s+dz*c)-v))
      if (range < Math.min(954, 396+2.4*h)) {
        ++selected
        assert.equal(reserve.later(wall(17)), undefined)
      }
    }
  }
  assert(selected > 0 && held > 0)
})

test('the nearest address wins across repeated families, fixed stock alone can wait', () => {
  const reserve = new WallReserve(0, 0)
  record(reserve, 19, 1450, 0)
  assert(reserve.later(wall(19)) > 820)
  record(reserve, 19, 0, 1380)
  record(reserve, 19, 0, 2950)
  for (const design of [wall(19),wall(16),wall(14),wall(48),wall(76),wall(25,0),wall(25,2),wall(22,1,1)])
    assert.equal(reserve.later(design), undefined)
})

function fixture(t) {
  const engine = new NullEngine(), scene = new Scene(engine)
  const root = new TransformNode('street', scene)
  scene.lighting = { haze: { local: new Set() }, lamps: new Set() }
  const camera = scene.activeCamera = new FreeCamera('approach', Vector3.Zero(), scene)
  camera.maxZ = 52000
  const material = new StandardMaterial('metal', scene)
  const streets = new Streets(root, { material })
  let builds = 0
  const add = family => {
    const model = streets.part('street wall '+family+'/0/1', g => {
      ++builds
      g.heatedFloor(() => g.box(0x475869,[0,4,0],[4,8,5]))
      g.lamp([0,2,0],0xffffff,24)
    })
    model.street = wall(family)
    return model
  }
  t.after(() => { scene.dispose(); engine.dispose() })
  return { root, engine, scene, camera, streets, add, builds: () => builds }
}

test('only a single launch camera under a rigid chart activates the reserve', t => {
  const { engine, scene, camera, root } = fixture(t)
  assert.equal(launchWalls(root), undefined)
  engine.getRenderingCanvas = () => ({ dataset: { launch: 'preparing' } })
  root.rotation.y = Math.PI / 2
  root.position.set(140,4,-380)
  const reserve = launchWalls(root)
  assert(Math.abs(reserve.ward(-380,-140)+1640) < .001)
  scene.activeCameras = [camera]
  assert.equal(launchWalls(root), undefined)
  scene.activeCameras = null
  root.scaling.x = 2
  assert.equal(launchWalls(root), undefined)
  engine.getRenderingCanvas = () => null
})

test('a camera cut installs the exact wall and nearby lights before the first placement', t => {
  const { scene, streets, add, root, engine, builds } = fixture(t)
  const reference = add(16), far = add(17), last = add(20), other = add(21)
  last.record = () => {}
  finish(streets.prepare(new WallReserve(0,0)))
  const slot = scene.meshes.find(m => m.name.startsWith('Urban • street wall 17/'))
  const index = scene.meshes.indexOf(slot)
  assert(slot && !slot.geometry && !slot.isVisible && !slot.isEnabled())
  assert(!far.mesh && !other.mesh)
  assert(index > scene.meshes.indexOf(reference.mesh) && index < scene.meshes.indexOf(last.mesh))
  engine.onContextRestoredObservable.notifyObservers(engine)
  root.position.z = -8000
  const book = addressBook(2)
  for (let i=0; i<2; i++) book.record(i,[0,8000+(i ? -60 : 60),1,1,0,12,1,0])
  assert(streets.begin({x:0,y:0,z:8000}))
  assert(streets.request(far))
  for (let i=0; i<2; i++) streets.house(far,book.matrix,i)
  streets.end()
  assert.equal(scene.meshes[index],far.mesh)
  assert.equal(far.mesh.parent,root)
  assert.equal(far.mesh.thinInstanceCount,1)
  assert.deepEqual(far.sources,reference.sources)
  assert(far.sources?.length)
  assert.equal([...scene.lighting.haze.local][0].count,2)
  assert.deepEqual(far.mesh.getIndices(),reference.mesh.getIndices())
  for (const kind of reference.mesh.getVerticesDataKinds())
    assert.deepEqual(far.mesh.getVerticesData(kind),reference.mesh.getVerticesData(kind))
  assert.equal(builds(),4)
  root.dispose()
  assert(slot.isDisposed())
  assert.equal(streets.parked.size,0)
})

test('a stationary viewer does not upload distant walls and approach uploads one at a time', t => {
  const { streets, add, builds } = fixture(t)
  const reserve = new WallReserve(0,0)
  const a = add(18), b = add(19)
  record(reserve,18,1570,0)
  record(reserve,19,1560,0)
  finish(streets.prepare(reserve))
  streets.begin({x:0,y:0,z:0})
  streets.end()
  streets.stream()
  assert(!a.mesh && !b.mesh)
  streets.begin({x:500,y:0,z:0})
  streets.end()
  streets.stream()
  assert(b.mesh && !a.mesh)
  assert(!b.mesh.isEnabled() && !b.mesh.isVisible)
  streets.stream()
  assert(a.mesh && b.mesh)
  assert.equal(builds(),2)
})
