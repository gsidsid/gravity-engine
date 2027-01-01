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
import { address, building, dimensions } from '../src/sandbox/urban/chart.ts'
import { addressBook, bases } from '../src/sandbox/urban/addressBook.ts'
import { sharedWall, wallApproach, wallCourse, wallDistance, wallLevel, wallReach } from '../src/sandbox/urban/wallDemand.ts'
import { Placements, place } from '../src/sandbox/urban/placements.ts'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name === '../light/pipeline' && context.parentURL.endsWith('/urban/illuminance.ts'))
        return { shortCircuit: true, url: 'data:text/javascript,export const pipelineOf=s=>s.avenue' }
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (name.endsWith('.json')) return { ...next(name, context), importAttributes: { type: 'json' } }
      if (/^\.\.?\//.test(name) && !/[.](ts|json|js)$/.test(name))
        name += existsSync(new URL(name + '.ts', context.parentURL)) ? '.ts' : '/index.ts'
    }
    return next(name, context)
  },
})
const { Streets } = await import('../src/sandbox/urban/batches.ts')
hooks.deregister()

test('quarter turns, raised sites and encoded frontages reproduce the full placement bit for bit', () => {
  const city = { houses: [], frontage: [] }, wards = []
  for (const yaw of [0, 0.74, -1.75, Math.PI]) {
    const start = city.houses.length
    wards.push([17316.762, -487.12, 75, 50, 172.3, 17, Math.cos(yaw), Math.sin(yaw), start, 4])
    for (let turn = 0; turn < 4; turn++) {
      city.houses.push([10.1, -16, 26, 45, 62, turn & 1 ? 12 : 22, 0, turn])
      city.frontage.push((16 << 21) | (turn << 19) | (499 << 9) | 282)
    }
  }
  const count = city.houses.length * 2, book = addressBook(count)
  const datum = bases(wards), projected = new Float32Array(16)
  const out = new Float32Array(16), porch = [], scratch = []
  assert.equal(book.rows.byteLength, count * 20)
  const slots = new Uint32Array(count), model = { count: 0, data: new Float32Array() }
  const far = new Placements(model, book.matrix, slots)
  for (let i = 0; i < count; i++) {
    const j = (i >> 2) % wards.length, w = wards[j]
    const [x,z,u,v,y,d,c,s] = w
    datum(out, 0, j)
    place(projected, 0, x, y, z, c, s, u/168, d/100, v/102)
    assert.deepEqual(out, projected)
    const a = address(city, i, porch)
    if (i >= city.houses.length) {
      assert.equal(a, porch)
      assert.deepEqual(a, [-13, 26, ...dimensions(16, 0), 16, 0, i % 4])
    } else assert.equal(a, city.houses[i])
    const [east,south,halfX,halfZ,h,family,k,turn] = a
    const [co,si] = [[c,s],[-s,c],[-c,-s],[s,-c]][turn]
    const lot = [x+east*c+south*s,z-east*s+south*c,halfX,halfZ,y+(family === 12 ? 22 : 0),h,co,si,family,k,0,0,y,0]
    assert.deepEqual(building(w, a, scratch), lot)
    assert.deepEqual(building(w, a), lot)
    book.record(i, scratch)
    place(projected, 0, lot[0],lot[4],lot[1],co,si)
    book.matrix(out, 0, i)
    assert.deepEqual(out, projected)
    far.set(i, true)
    assert.deepEqual(model.data.subarray(16*i,16*i+16), projected)
  }
})

test('an approaching camera reserves a shared wall without moving its presentation boundary', () => {
  const book = addressBook(1), approach = wallApproach()
  book.record(0, [100, 20, 35, 15, 10, 80, 0, 1])
  const distance = eye => wallDistance(book.rows, 0, eye, 35, 15, 80)
  const at = x => ({ x, y: 50, z: 20 })
  assert.equal(distance(at(115)), 0)
  assert.equal(distance({ x: 118, y: 94, z: 55 }), 5)
  assert.equal(distance({ x: 100, y: -2, z: 60 }), 13)
  assert(sharedWall(16, 0))
  for (const [family, variant] of [[15, 0], [16, 1], [46, 0], [51, 0], [76, 0]]) assert(!sharedWall(family, variant))
  const eye = at(900)
  assert.equal(approach(at(953.5), 1), undefined)
  const future = approach(eye, 1.1)
  assert(distance(future) < wallReach(80))
  assert(distance(eye) > wallReach(80), 'requested ahead, still drawing its profile')
  assert.equal(approach(eye, 1.2), undefined, 'stopped')
  assert(distance(approach(at(930), 1.3)) > distance(eye), 'turned away')
  assert.equal(approach(at(920), 1.4, true), undefined, 'camera cut')
  assert.equal(approach(at(2), 1.5), undefined, 'teleport')
  assert.equal(approach(at(4), 1), undefined, 'rewind')
})

test('an approach covers the crossed wall, even when both endpoints miss it',()=>{
  const book=addressBook(1)
  book.record(0,[0,0,12,22,0,20,0,1])
  const advance=wallApproach(2,1080)
  const start={ x:-520, y:120, z:0 }
  advance({ x:-580, y:132, z:0 },0)
  const end=advance(start,.1)
  const flight=wallCourse(start,end)
  assert.ok(Math.hypot(end.x-start.x,end.y-start.y)<=1080.001)
  assert.ok(flight.halfTravel<=540)
  for(const at of [start,end])assert.ok(wallDistance(book.rows,0,at,12,22,20)>wallReach(20))
  assert.equal(flight.distance(book.rows,0,12,22,20),0)
  const climb=wallCourse(start,{x:-530,y:300,z:0})
  assert.ok(climb.distance(book.rows,0,12,22,20)>wallReach(20))
  const stopped=wallCourse(start,start)
  assert.equal(stopped.distance(book.rows,0,12,22,20),wallDistance(book.rows,0,start,12,22,20))
})

test('walls and close fittings change by lease, with no chatter during six-metre reversals',()=>{
  for(const [level,distance,commission] of [[1,wallReach(48),false],[2,96,false],[2,260,true]]){
    let changed=0
    for(let address=0;address<100;address++){
      const prior=commission?0:level-1
      const levelAt=(range,last)=>wallLevel(address,range,48,last,commission)
      const entered=levelAt(distance,prior)
      if(entered===level){
        changed++
        assert.equal(levelAt(distance+6,entered),level)
      } else assert.equal(entered,prior)
      assert.equal(levelAt(distance*.9,prior),level)
      assert.equal(levelAt(distance*1.25,level),prior)
    }
    assert.ok(changed>25&&changed<75)
  }
})

test('a fresh skyline slot and a nearer street retain the same pose, even for lamps behind the camera', t => {
  const engine = new NullEngine(), scene = new Scene(engine)
  t.after(() => { scene.dispose(); engine.dispose() })
  scene.avenue = { haze: { local: new Set() }, lamps: new Set() }
  const camera = scene.activeCamera = new FreeCamera('approach', Vector3.Zero(), scene)
  camera.minZ = .2
  camera.maxZ = 52000
  const streets = new Streets(new TransformNode('chart', scene), { material: new StandardMaterial('metal', scene) })
  const model = streets.part('wall', g => {
    g.box(0x654321, [0, 45, 0], [46, 90, 24])
    g.lamp([0, 3, 0], 0xffffff, 20)
  })
  model.street = { theme: 'ice', family: 17, variant: 0, level: 1 }
  finish(streets.load(model))
  const [light] = scene.avenue.haze.local
  const book = addressBook(3), reference = new Float32Array(48)
  for (const [i,z] of [-210,240,610].entries()) {
    book.record(i, [0,z,20,20,0,100,1,0])
    place(reference, i*16, 0,0,z,1,0)
  }
  const frame = () => {
    assert(streets.begin({x:0,y:0,z:0}))
    for (let i = 0; i < 3; i++) streets.house(model, book.matrix, i)
    streets.end()
    streets.light(-1)
    assert.equal(light.count, 2)
    return model.data.subarray(0, model.count)
  }
  assert.deepEqual(frame(), reference.subarray(16))
  const lamps = light.data.slice()
  camera.rotation.y = Math.PI
  assert.deepEqual(frame(), reference.subarray(0,16))
  assert.deepEqual(light.data, lamps)
  engine.onContextRestoredObservable.notifyObservers(engine)
  assert.deepEqual(frame(), reference.subarray(0,16))
  assert.deepEqual(light.data, lamps)
})
