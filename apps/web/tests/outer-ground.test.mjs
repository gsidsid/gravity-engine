import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Scene } from '@babylonjs/core/scene.js'
import { soilBytes } from '../src/sandbox/simulation/survey.ts'
import { decode, quads, top } from '../src/sandbox/land/tile.ts'
import { surveyAxis } from '../src/sandbox/land/footing.ts'

const loader = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { createTiles } = await import('../src/sandbox/land/tiles.ts')
const { footings } = await import('../src/sandbox/land/footings.ts')
loader.deregister()

function flight(t, alter = () => {}) {
  const engine = new NullEngine(), scene = new Scene(engine)
  const eye = new Vector3(32, 410, 96)
  const camera = new FreeCamera('chase', eye, scene), pass = camera.renderPassId
  scene.activeCamera = camera
  engine.currentRenderPassId = pass
  engine.updateTextureData = () => {}
  const survey = { axis: Float64Array.of(-20480, 0, 20480), vertices: new Float32Array(36) }
  const ledger = footings(scene, false, surveyAxis(survey.axis))
  const base = new StandardMaterial('full', scene)
  const effects = []
  t.mock.method(base, 'getEffect', () => ({
    setFloat2: (...args) => effects.push(args), setFloat3() {}, setFloat4() {},
  }))
  const root = new TransformNode('terrain', scene), queue = []
  const tiles = createTiles(scene, root, base, () => new Float32Array(), k => queue.push(k),
    [], ledger, survey)
  t.after(() => { tiles.dispose(); scene.dispose(); engine.dispose() })
  const count = (quads+1)**2
  const bytes = new Uint8Array(12 + (24 + soilBytes)*count)
  new DataView(bytes.buffer).setUint32(0, count, true)
  const packets = []
  for (let frame = 0; frame < 16; frame++) {
    tiles.update(eye)
    // Fine packets can arrive before their parents.
    for (const key of queue.splice(0).reverse()) {
      const d = decode(bytes, key, () => 0)
      for (let k=3; k<d.state.length; k+=4) d.state[k] = 155
      alter(d, key)
      tiles.receive(key, d)
      const mesh = scene.getMeshByName('Ground ' + [key.level,key.x,key.z].join(':'))
      if (mesh) packets.push({ key, mesh })
    }
  }
  const upper = packets.filter(({key}) => key.level >= 4 && key.level < top)
  assert.ok(upper.length > 0)
  return { pass, scene, engine, tiles, base, survey, upper, effects, packets, update: () => tiles.update(eye) }
}

test('one terrain program binds each visible atlas address across captures, camera swaps and recentering', t => {
  const { scene, engine, tiles, pass, base, upper, survey, effects, update } = flight(t)
  const view = upper.find(({mesh}) => mesh.isEnabled())
  assert.ok(view)
  const { mesh } = view
  const sub = mesh.subMeshes[0]
  for (const portCapture of [false, true, false]) {
    scene.metadata = { portCapture }
    assert.equal(sub.getMaterial(false,pass),base)
    base.onBindObservable.notifyObservers(mesh)
    const [name,x,z] = effects.at(-1)
    assert.equal(name,'surfaceAt')
    assert.ok(x >= 0 && z >= 0)
    update()
  }
  engine.onContextRestoredObservable.notifyObservers(engine)
  assert.equal(sub.getMaterial(false,pass),base)
  const next = new FreeCamera('new view', Vector3.Zero(), scene)
  scene.activeCamera = next
  engine.currentRenderPassId = next.renderPassId
  update()
  assert.equal(sub.getMaterial(false,next.renderPassId),base)
  const nextBase = new StandardMaterial('new survey', scene)
  tiles.recenter(new TransformNode('moved',scene),nextBase,survey)
  assert.equal(sub.getMaterial(false,next.renderPassId),nextBase)
})

test('interleaved ice, clay, sand and temperate tiles keep the same attributes and pass overrides', t => {
  const f = flight(t,(d,k) => {
    for (let i=0; i<d.state.length; i+=4) {
      d.state[i+3] = k.x < 0 ? 120 : 155
      d.state[i+1] = k.x < 0 ? 76 : 0
      d.arid[i+1] = k.z < 0 ? 220 : 0
    }
    d.state[0] = 5
  })
  const far = f.upper.filter(({key}) => key.level === top - 1)
  const marked = far.find(({key}) => key.x >= 0 && key.z >= 0)
  const diagnostic = new StandardMaterial('diagnostic', f.scene)
  marked.mesh.setMaterialForRenderPass(f.pass,diagnostic)
  f.update()
  const seen = new Set()
  for (const {mesh,key:{x,z}} of far) {
    seen.add([x < 0,z < 0].join())
    for (const name of ['climate','arid','state','farArid','farState'])
      assert.ok(mesh.isVerticesDataPresent(name),name)
    assert.equal(mesh.subMeshes[0].getMaterial(false,f.pass),mesh === marked.mesh ? diagnostic : f.base)
  }
  assert.equal(seen.size,4)
  f.engine.onContextRestoredObservable.notifyObservers(f.engine)
  assert.equal(marked.mesh.getMaterialForRenderPass(f.pass),diagnostic)
})
