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

const loader = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      // Supply the two destination sets without starting a GPU pipeline.
      if (name === '../light/pipeline' && /\/(urban\/illuminance|port\/raise)\.ts$/.test(context.parentURL))
        return { shortCircuit: true, url: 'data:text/javascript,export const pipelineOf=s=>s.avenue' }
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (name.endsWith('.json')) return { ...next(name, context), importAttributes: { type: 'json' } }
      if (/^\.\.?\//.test(name) && !/[.](ts|json|js)$/.test(name))
        name += existsSync(new URL(name + '.ts', context.parentURL)) ? '.ts' : '/index.ts'
    }
    return next(name, context)
  },
})
const { Streets, place } = await import('../src/sandbox/urban/batches.ts')
const { openWeb } = await import('../src/sandbox/light/web.ts')
const { Works } = await import('../src/sandbox/port/kit.ts')
const { Yard, pitch } = await import('../src/sandbox/port/fabrication.ts')
const { raiseAtOnce } = await import('../src/sandbox/port/raise.ts')
const { fall } = await import('../src/sandbox/land/curve.ts')
loader.deregister()

function district(t) {
  const engine = new NullEngine({ renderWidth: 1920, renderHeight: 1080 })
  const scene = new Scene(engine)
  scene.avenue = { haze: { local: new Set() }, lamps: new Set() }
  const camera = scene.activeCamera = new FreeCamera('approach', Vector3.Zero(), scene)
  camera.minZ = .2
  camera.maxZ = 52000
  const root = new TransformNode('chart', scene)
  const streets = new Streets(root, { material: new StandardMaterial('metal', scene) })
  const model = streets.part('wall', g => {
    g.box(0x654321, [0, 45, 0], [46, 90, 24])
    g.box(0x546370, [48, 91, 0], [63, 6, 12])
    g.lamp([0, 3, 0], 0xffffff, 20)
  })
  model.street = { theme: 'ice', family: 17, variant: 0, level: 1 }
  finish(streets.load(model))
  t.after(() => { scene.dispose(); engine.dispose() })
  return { root, scene, camera, streets, model, engine }
}

test('turning past a lit building drops geometry only and keeps lamp order through restoration', t => {
  const { scene, streets, model, camera, engine } = district(t)
  const [light] = scene.avenue.haze.local
  const stakes = new Float32Array(48)
  for (const [i, z] of [-210, 240, 600].entries()) place(stakes, i * 16, 0, 0, z, 1, 0)
  function visible() {
    assert(streets.begin({ x: 0, y: 0, z: 0 }))
    for (let i = 0; i < stakes.length; i += 16) streets.house(model, stakes, i)
    streets.end()
    streets.light(-1)
    assert.equal(light.count, 2)
    assert.equal(model.mesh.thinInstanceCount, model.count / 16)
    return Array.from({ length: model.count / 16 }, (_, i) => model.data[16 * i + 14])
  }
  assert.deepEqual(visible(), [240, 600])
  const lamps = light.data.slice()
  camera.rotation.y = Math.PI
  assert.deepEqual(visible(), [-210])
  assert.deepEqual(light.data, lamps)
  engine.onContextRestoredObservable.notifyObservers(engine)
  assert.deepEqual(visible(), [-210])
  assert.deepEqual(light.data, lamps)
  scene.activeCameras = [camera]
  assert.deepEqual(visible(), [-210, 240, 600])
  assert.deepEqual(light.data, lamps)
})

test('port bodies leave the pilot draw while shadows, rays, doors, lifts and lamps stay live', t => {
  const { scene, camera, root } = district(t)
  const web = openWeb(scene)
  const material = new StandardMaterial('Terminal • shell and glazing', scene)
  const yard = new Yard(new Works())
  const body = g => {
    g.box(0x364253, [0, 10, 0], [36, 20, 34])
    g.lamp([0, 12, 0], 0xff5030, 5)
  }
  const poses = [[0,0,265], [0,0,-75], [0,0,-255], [22,0,-318,1,1.4,2,1,.04,.15], [0,0,-400]]
  yard.order('Main', body, ...poses)
  yard.motion('Approach • nested shutters', body, t => [0, t * 2, -355])
  yard.motion('Apron lift', body, t => [0, t * 3, -285])
  web.hide(root)
  const yardDraw = raiseAtOnce(yard, root, { material, apron: material, street: material })
  finish(web.prepare(root))
  web.show(root)
  const name = prefix => scene.meshes.find(m => m.name.startsWith(prefix))
  const solid = name('Main')
  assert.ok(scene.meshes.every(m => m.layerMask !== 0), 'the survey owns no duplicate hidden casters')
  const doors = name('Approach'), lift = name('Apron lift')
  const matrices = m => m._thinInstanceDataStorage.matrixData
  const offsets = () => Array.from({ length: solid.thinInstanceCount }, (_, i) => matrices(solid)[i*16+14])
  const snapshots = new Float32Array(poses.length * 16)
  poses.forEach((pose, index) => pitch(pose, snapshots, index * 16))
  const rays = [...web.still].find(p => p.count() === poses.length)
  assert.notEqual(rays.matrices.buffer, matrices(solid).buffer)
  const lights = yard.lights.lamps.map(l => [...l.at])
  const frame = (time, single = true) => {
    yardDraw.update(time, single)
    assert(doors.metadata.movingRoof && doors.isVisible && lift.isVisible)
    assert.equal(matrices(doors)[13], time * 2)
    assert.equal(matrices(lift)[13], time * 3)
    assert.deepEqual([...web.movers].map(p => p.matrices[13]).sort(), [time * 2, time * 3].sort())
    assert.deepEqual(yard.movingLights.lamps.map(l => l.at[1]).sort(), [12 + time * 2, 12 + time * 3].sort())
    assert.deepEqual(yard.lights.lamps.map(l => l.at), lights)
    assert.deepEqual(rays.matrices, snapshots)
    assert.equal(rays.count(), poses.length)
    return offsets()
  }
  assert.deepEqual(frame(1), [265, -75])
  camera.rotation.y = Math.PI
  assert.deepEqual(frame(2), [-75, -255, -318, -400])
  solid.getVertexBuffer('world0')._rebuild()
  assert.deepEqual(frame(2), [-75, -255, -318, -400])
  assert.deepEqual(frame(3, false), poses.map(p => p[2]))
  scene.activeCameras = [camera]
  assert.deepEqual(frame(4), poses.map(p => p[2]))
  scene.activeCameras = null
  scene.avenue = undefined
  assert.deepEqual(frame(5), poses.map(p => p[2]))
})

test('yawed charts keep overhangs visible through the largest turn between surveys', t => {
  const { root, camera, streets, model } = district(t)
  const stakes = new Float32Array(16), p = model.mesh.getVerticesData('position')
  let rejected = 0, shown = 0
  for (const yaw of [0, .79, 2.7]) for (const fov of [.45, .9, 1.2]) {
    root.rotation.y = yaw
    root.position.set(-500, -75, 230)
    const c = Math.cos(yaw), s = Math.sin(yaw)
    const eye = { x: 500 * c + 230 * s, y: 75, z: 500 * s - 230 * c }
    camera.rotation.y = .3
    camera.fov = fov
    assert(streets.begin(eye))
    eye.x += 10
    root.position.x -= c * 10
    root.position.z += s * 10
    assert(streets.begin(eye))
    const world = root.getWorldMatrix().m
    const missing = []
    for (const distance of [150, 420, 1200, 4500, 15000]) for (let i = 0; i < 84; i++) {
      const angle = i * .075, turn = angle * 2.4
      const x = eye.x + distance * Math.cos(angle), z = eye.z + distance * Math.sin(angle)
      place(stakes, 0, x, fall(distance), z, Math.cos(turn), Math.sin(turn))
      const n = model.count
      streets.house(model, stakes, 0)
      if (model.count === n) missing.push(stakes.slice())
      else shown++
    }
    streets.end()
    rejected += missing.length
    for (const turn of [-.0119, .0119]) {
      camera.rotation.y = .3 + turn
      assert.equal(streets.begin(eye), false)
      const m = camera.getTransformationMatrix().m
      for (const a of missing) for (let i = 0; i < p.length; i += 3) {
        const x = a[12] + a[0] * p[i] + a[8] * p[i+2]
        const z = a[14] + a[2] * p[i] + a[10] * p[i+2]
        const X = world[0] * x + world[8] * z + world[12]
        const Z = world[2] * x + world[10] * z + world[14]
        const Y = world[13] + a[13] + p[i+1] - fall(Math.hypot(X, Z))
        const clip = k => m[k] * X + m[k+4] * Y + m[k+8] * Z + m[k+12]
        assert(Math.max(Math.abs(clip(0)), Math.abs(clip(1)), Math.abs(clip(2))) > clip(3))
      }
    }
    camera.rotation.y = .314
    assert(streets.begin(eye))
  }
  assert(rejected > 1500 && shown > 400)
})
