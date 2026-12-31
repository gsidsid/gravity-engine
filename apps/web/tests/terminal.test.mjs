import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Scene } from '@babylonjs/core/scene.js'
import { fall } from '../src/sandbox/land/curve.ts'
import { finish } from '../src/sandbox/view/slices.ts'
import { terminalLevel } from '../src/sandbox/urban/admiralty/detail.ts'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name === '../../gpu/fields' && context.parentURL.endsWith('/urban/daylight.ts'))
        return { shortCircuit: true, url: 'data:text/javascript,export class Field { constructor(scene, fields) { this.texture=fields.texture } dispose(){} }' }
      if (name.endsWith('/light/pipeline') && /\/(urban\/(illuminance|daylight)|citykit\/companies\/afterglow)\.ts$/.test(context.parentURL))
        return { shortCircuit: true, url: 'data:text/javascript,export const pipelineOf=s=>s.pipe' }
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (name.endsWith('.json')) return { ...next(name, context), importAttributes: { type: 'json' } }
      if (/^\.\.?\//.test(name) && !/[.](ts|json|js)$/.test(name))
        name += existsSync(new URL(name + '.ts', context.parentURL)) ? '.ts' : '/index.ts'
    }
    return next(name, context)
  },
})
const { daylight } = await import('../src/sandbox/urban/daylight.ts')
const { Streets, place } = await import('../src/sandbox/urban/batches.ts')
const { TerminalMaterial, shellLayout, shellProgram } = await import('../src/sandbox/port/exterior/material.ts')
const { terminal } = await import('./terminal-fixture.mjs')
const { reliefs } = await import('../src/sandbox/port/relief.ts')
const { Works } = await import('../src/sandbox/port/kit.ts')
const { legend } = await import('../src/sandbox/citykit/fabric/armour.ts')
const { uploadWorks } = await import('../src/sandbox/port/upload.ts')
hooks.deregister()

test('terminal levels use the live lens and hold the selected drawing through a shallow reversal', () => {
  const pixel = 0.0015
  assert.equal(terminalLevel(2500, pixel, 0), 0)
  assert.equal(terminalLevel(2500, pixel / 3, 0), 1, 'telephoto')
  assert.equal(terminalLevel(5000, pixel / 8, 0), 0, 'bounded streaming')
  assert.equal(terminalLevel(990, 0.006, 0), 1, 'wide view of the undercroft')
  let last = 0
  assert.deepEqual([2100, 1990, 2015, 2250, 2310, 1990, 375, 382, 429, 441]
    .map((d) => last = terminalLevel(d, pixel, last)), [0, 1, 1, 1, 0, 1, 2, 2, 2, 1])
})

test('large flight signs retain exactly their lit cap triangles in the approach drawing', () => {
  function sign(standard, mid, height) {
    const g = new Works()
    legend({ g, standard, mid }, 'RANGE', -988, 394, -600.98, 257, height)
    const { idx, pos } = g.g
    const top = Math.max(...pos.filter((_, i) => i % 3 === 2))
    const caps = []
    for (let i = 0; i < idx.length; i += 3) {
      const points = idx.slice(i, i + 3).map((j) => pos.slice(j * 3, j * 3 + 3))
      if (points.every((p) => p[2] === top)) caps.push(points)
    }
    return { caps, count: idx.length / 3 }
  }
  const far = sign('flight', false, 21)
  const near = sign('flight', true, 21)
  assert.ok(far.count > 0 && far.count < near.count)
  assert.equal(far.caps.length, far.count)
  assert.deepEqual(far.caps, near.caps)
  assert.equal(sign('flight', false, 7).count, 0)
  assert.equal(sign('alpine', false, 21).count, 0)
})

function district(t) {
  const engine = new NullEngine({ renderWidth: 1920, renderHeight: 1080 })
  const scene = new Scene(engine)
  scene.pipe = { haze: { local: new Set() }, lamps: new Set() }
  const camera = scene.activeCamera = new FreeCamera('approach', Vector3.Zero(), scene)
  camera.minZ = .2
  camera.maxZ = 52000
  const root = new TransformNode('chart', scene)
  const streets = new Streets(root, { material: new StandardMaterial('metal', scene) }, {})
  t.after(() => { scene.dispose(); engine.dispose() })
  return { engine, scene, camera, root, streets }
}

test('hidden city draws bind a neutral roof until the finished atlas is published', t => {
  const { root, scene, engine } = district(t)
  // The null engine has no storage view. Actual page writes and format
  // are covered in gpu-light-wells.test.mjs.
  scene.pipe.frame = { sunward: new Vector3(0,1,0), kindled: 4 }
  scene.pipe.fields = { texture: { name: 'Light wells' } }
  const sky = daylight(root, { wards: [[]], houses: [] }, [], new Uint16Array())
  t.after(() => sky.dispose())
  const textures = new Map()
  const bind = (name, value) => textures.set(name, value)
  const ubo = { setFloat: bind, setFloat4: (key,...values) => bind(key,values), setTexture: bind, _bindTexture: bind }
  root.rotation.y = 1.2
  const m = root.computeWorldMatrix(true).m
  sky.bind(ubo)
  assert.equal(textures.get('cityGain'), .25)
  assert.deepEqual(textures.get('cityFrame'), [m[0],m[2],m[8],m[10]])
  const survey = textures.get('citySurvey')
  assert.equal(survey, scene.pipe.fields.texture)
  assert.equal(textures.get('cityRoofs'), engine.emptyTexture)
  assert.notEqual(textures.get('cityRoofs'), survey)
  sky.publish()
  textures.clear()
  sky.bind(ubo)
  assert.equal(textures.get('citySurvey'), survey)
  const roofs = textures.get('cityRoofs')
  assert.equal(roofs.name, 'City • Roofs and elevations')
  assert.ok(roofs.getSize().width > 1)
  assert.ok(textures.has('cityPosters'))
  textures.clear()
  sky.bind(ubo,true)
  assert.equal(textures.get('cityRoofs'),roofs)
  assert.equal(textures.get('citySurvey'),survey)
  assert.ok(!textures.has('cityPosters'))
})

test('the bridge survey rejects only wholly unseen spans through yaw, grades, uneven scales and turns', t => {
  const { root, camera, streets } = district(t)
  const span = streets.part('bridge', g => g.box(0x404856, [26, 12, -13], [112, 32, 90]))
  finish(streets.load(span))
  let rejected = 0, shown = 0
  for (const yaw of [.5, 1.5, 3.2]) {
    const eye = { x: 0, y: 84, z: 0 }
    root.rotation.y = yaw
    root.position.y = -eye.y
    camera.rotation.y = 0
    assert(streets.begin(eye))
    const unseen = []
    for (const distance of [80, 680, 1250, 9600, 41000]) for (let step = 0; step < 120; step++) {
      const angle = step * Math.PI / 60, turn = step * .47
      const x = distance * Math.cos(angle), z = distance * Math.sin(angle)
      const stake = new Float32Array(16)
      place(stake, 0, x, fall(distance), z, Math.cos(turn), Math.sin(turn), .74, 1.31, 3.71, .34)
      const count = span.count
      streets.add(span, stake)
      if (span.count === count) unseen.push(stake)
      else shown++
    }
    streets.end()
    rejected += unseen.length
    for (const turn of [-.0479, .0479]) {
      camera.rotation.y = turn
      root.position.x = 5.9
      assert.equal(streets.begin({ x: -5.9 * Math.cos(yaw), y: 84, z: -5.9 * Math.sin(yaw) }), false)
      const world = root.getWorldMatrix().m, vp = camera.getTransformationMatrix().m
      const p = span.mesh.getVerticesData('position')
      for (const a of unseen) {
        let planes = 63
        for (let i = 0; i < p.length; i += 3) {
          const pos = k => a[k] * p[i] + a[k+4] * p[i+1] + a[k+8] * p[i+2] + a[k+12]
          const X = world[0] * pos(0) + world[8] * pos(2) + world[12]
          const Z = world[2] * pos(0) + world[10] * pos(2) + world[14]
          const Y = pos(1) + world[13] - fall(Math.hypot(X, Z))
          const clip = k => vp[k] * X + vp[k+4] * Y + vp[k+8] * Z + vp[k+12]
          const w = clip(3)
          planes &= (clip(0) < -w ? 1 : 0) | (clip(0) > w ? 2 : 0) |
            (clip(1) < -w ? 4 : 0) | (clip(1) > w ? 8 : 0) |
            (clip(2) < -w ? 16 : 0) | (clip(2) > w ? 32 : 0)
        }
        assert(planes, 'all corners must agree on an outside plane')
      }
    }
    root.position.x = 0
  }
  assert(rejected > 800 && shown > 280)
})

test('unseen utility lights retain their near placements through dusk and context restoration', t => {
  const { engine, scene, camera, streets } = district(t)
  const part = streets.part('fixture', g => {
    g.box(0x465156, [0, 0, 0], [5, 4, 3])
    g.lamp([0, 1, 0], 0xffc473, 50)
  })
  finish(streets.load(part))
  const emitters = part.sources
  assert(emitters)
  const submit = () => {
    assert(streets.begin({ x: 0, y: 0, z: 0 }))
    for (const z of [-64, -900, 460]) streets.stand(part, 0, 0, z, 1, 0)
    streets.end()
    return Array.from({ length: part.count / 16 }, (_, i) => part.data[16*i+14])
  }
  // The day switch can temporarily withdraw the street lamp emitters.
  part.sources = undefined
  assert.deepEqual(submit(), [-64, 460])
  part.sources = emitters
  engine.onContextRestoredObservable.notifyObservers(engine)
  assert.deepEqual(submit(), [-64, 460])
  streets.light(-1)
  assert.equal([...scene.pipe.haze.local][0].count, 1)
  scene.activeCameras = [camera]
  assert.deepEqual(submit(), [-64, -900, 460])
})

test('only the forward terminal bakes contact heights and declares its own light rig', t => {
  const { scene, root } = district(t)
  for (const forward of [false, true]) {
    if (forward) delete scene.pipe
    const field = { time:0, climate:1 }
    const material = new TerminalMaterial(scene,field,scene.pipe,{})
    const wall = new Works()
    wall.box(0x918888, [0, 1, 0], [1, 2, .2])
    wall.relief = { width: 2, height: 2, top: 1, bottom: -1 }
    const mesh = uploadWorks(wall, material, root, 'machined')
    assert.equal(reliefs.has(mesh), forward)
    const previewSlots = ['partSpan','portFocus','lampBase0','apronEye','lockLens']
    if (forward) {
      const {samplers,uniformsNames,defines} = shellProgram(shellLayout(mesh,false,true))
      assert.ok(samplers.includes('portHeights'))
      assert.ok(!samplers.includes('grainMap'))
      for(const name of previewSlots)assert.ok(uniformsNames.includes(name),name)
      assert.ok(defines.includes('SURVEYED_PARTS'))
    } else {
      // An existing preview relief must not leak into the flight material.
      reliefs.set(mesh,{})
      mesh.metadata = { daylight:{} }
      const { uniformsNames, samplers } = shellProgram(shellLayout(mesh,false))
      assert.ok(!samplers.includes('portHeights'))
      for (const name of previewSlots) assert.ok(!uniformsNames.includes(name),name)
      for (const name of ['sun','projectionA','terminalOrigin','canopyNear'])
        assert.ok(uniformsNames.includes(name),name)
    }
    mesh.dispose()
  }
})

test('only the inspection camera binds a probe, machined relief and local lamps', t => {
  const flight=terminal(t)
  flight.mesh.metadata={cityEntry:{share:.375}}
  flight.field.climate=2
  assert.ok(flight.check())
  const bound=flight.bind()
  assert.deepEqual(bound.get('portShare'), [.375])
  assert.deepEqual(bound.get('portClimate'), [2])
  assert.deepEqual(bound.get('portFlux'), [flight.engine.emptyTexture3D])
  assert.deepEqual(bound.get('grainMap'), [flight.sheets.grain])
  assert.deepEqual(bound.get('finishMap'), [flight.sheets.finish])
  for (const key of ['portScene','portFocus','lampBase0','lampPower0','apronEye','lockAngle','portHeights'])
    assert(!bound.has(key), key)
  flight.field.texture='irradiance'
  flight.scene.incrementRenderId()
  assert.deepEqual(flight.bind().get('portFlux'),['irradiance'])
  const {field,scene,engine,mesh,check,bind}=terminal(t,{inspection:true})
  field.local={ lights:[{lamp:{at:[1,2,3],color:0x448844,size:1},strength:.6}] }
  const cube={isCube:true,isReady:()=>true}
  scene.metadata={gravityRadianceTarget:'vessel',gravityRadianceOrigin:{x:3,y:5,z:7},gravityRadiance:cube}
  reliefs.set(mesh,{texture:'relief',bounds:{width:9,height:8,bottom:1,top:2}})
  assert.ok(check())
  const shown=bind()
  assert.deepEqual(shown.get('portScene'), [cube])
  assert.deepEqual(shown.get('portFocus'), [3, 5, 7, 1])
  assert.deepEqual(shown.get('lampBase0'), [1, 2, 3, 1.29])
  assert.deepEqual(shown.get('portHeights'), ['relief'])
  assert.deepEqual(shown.get('partSpan'), [9, 8, 1, 2])
  assert.ok(!shown.has('grainMap')&&!shown.has('finishMap'))
  scene.metadata.portCapture=true
  scene.incrementRenderId()
  assert.deepEqual(bind().get('portScene'), [engine.emptyCubeTexture])
})

test('only streets built without a preview are unconditionally opaque', () => {
  const mesh = { getVerticesData:()=>null, isVerticesDataPresent:()=>false, metadata:{daylight:{},streetInstances:true} }
  const opaque = () => shellProgram(shellLayout(mesh,true)).phase==='solid'
  assert.equal(opaque(), true)
  for (const share of [0, .2, .99999, 1]) {
    mesh.metadata.cityEntry = { share }
    assert.equal(opaque(), false)
  }
  mesh.metadata = { daylight: {} }
  assert.equal(opaque(), false)
  mesh.metadata = { streetInstances: true }
  assert.equal(opaque(), false)
})
