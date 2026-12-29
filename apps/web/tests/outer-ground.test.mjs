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

function flight(t, climate = 'WARM_NO_LAVA_OR_CLAY', alter = () => {}) {
  const engine = new NullEngine(), scene = new Scene(engine)
  const eye = new Vector3(32, 410, 96)
  const camera = new FreeCamera('chase', eye, scene), pass = camera.renderPassId
  scene.activeCamera = camera
  engine.currentRenderPassId = pass
  engine.updateTextureData = () => {}
  const survey = { axis: Float64Array.of(-20480, 0, 20480), vertices: new Float32Array(36) }
  const ledger = footings(scene, false, surveyAxis(survey.axis))
  const base = new StandardMaterial('full', scene), short = new StandardMaterial('qualified', scene)
  const effects = []
  for (const mat of [base, short]) t.mock.method(mat, 'getEffect', () => ({
    setFloat2: () => effects.push(mat), setFloat3() {}, setFloat4() {},
  }))
  const root = new TransformNode('terrain', scene), queue = []
  let available = true
  const alternate = { material: short, climate, available: () => available }
  const tiles = createTiles(scene, root, base, () => new Float32Array(), k => queue.push(k),
    [], ledger, survey, undefined, undefined, alternate)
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
  const lower = packets.find(({mesh}) => mesh.material === short)
  const first = packets.find(({key}) => key.level === top)
  assert.ok(upper.length && lower && first)
  const update = () => tiles.update(eye)
  const bind = (mesh, material) => material.onBindObservable.notifyObservers(mesh)
  const arm = () => { bind(first.mesh, base); bind(lower.mesh, short); update() }
  return { pass, scene, engine, tiles, base, short, survey, upper, lower, first, effects,
    update, bind, arm, enable: value => { available = value } }
}

test('only a warm pair on the camera can switch the outer draws, preserving order and reflection materials', t => {
  const f = flight(t)
  const { scene, engine, tiles, pass, base, short, upper, first, lower, effects } = f
  const { mesh } = upper[0], sub = mesh.subMeshes[0]
  const active = () => sub.getMaterial(false, pass)
  assert.equal(active(), base)
  f.bind(first.mesh, base)
  scene.metadata = { portCapture: true }
  f.bind(lower.mesh, short)
  scene.metadata.portCapture = false
  f.update()
  assert.equal(active(), base)
  f.enable(false)
  f.bind(lower.mesh, short)
  f.update()
  assert.equal(active(), base, 'the launch alternative must be available')
  f.enable(true)
  f.update()
  assert.equal(active(), short)
  assert.equal(mesh.material, base, 'Babylon sorts by the underlying material')
  assert.equal(sub.getMaterial(false, pass + 1), base)
  assert.equal(first.mesh.subMeshes[0].getMaterial(false, pass), base, 'no parent cover at the root')
  f.bind(mesh, short)
  assert.equal(effects.at(-1), short, 'tile uniforms reach the pass-specific effect')
  engine.onContextRestoredObservable.notifyObservers(engine)
  assert.equal(active(), base)
  f.arm()
  assert.equal(active(), short)
  const next = new FreeCamera('new view', Vector3.Zero(), scene)
  scene.activeCamera = next
  f.update()
  assert.equal(active(), base)
  engine.currentRenderPassId = next.renderPassId
  f.arm()
  assert.equal(sub.getMaterial(false, next.renderPassId), short)
  const nextBase = new StandardMaterial('new survey', scene)
  tiles.recenter(new TransformNode('moved', scene), nextBase, f.survey)
  assert.equal(sub.getMaterial(false, next.renderPassId), nextBase)
})

test('an icy parent, a single cold skirt vertex or a clay bed retains the full outer material', t => {
  const f = flight(t, 'WARM_NO_LAVA_OR_CLAY', (d, k) => {
    if (k.level === top && k.x < 0)
      for (let i=1;i<d.state.length;i+=4) d.state[i] = 76
    if (k.level === top - 1 && k.x >= 0 && k.z < 0) d.state[d.state.length-1] = 154
    if (k.level === top - 1 && k.x === 0 && k.z >= 0) d.state[0] = 5
  })
  f.arm()
  const far = f.upper.filter(({key}) => key.level === top - 1)
  const seen = new Set()
  for (const {mesh,key:{x,z}} of far) {
    const reason = x < 0 ? 'parent' : z < 0 ? 'skirt' : !x ? 'clay' : 'eligible'
    seen.add(reason)
    assert.equal(mesh.subMeshes[0].getMaterial(false, f.pass), reason === 'eligible' ? f.short : f.base, reason)
  }
  assert.deepEqual(seen, new Set(['eligible','parent','skirt','clay']))
})

test('a frozen outer band still checks sand in both covers and leaves other pass overrides alone', t => {
  const f = flight(t, 'NO_DESERT_TILE', (d, k) => {
    for (let i=0;i<d.state.length;i+=4) {
      d.state[i+3] = 120
      d.arid[i+2] = 215
      d.arid[i+1] = k.level === top && k.x < 0 ? 20 : 19
    }
    if (k.level === top - 1 && k.x >= 0 && k.z < 0) d.arid[d.arid.length-3] = 20
  })
  const far = f.upper.filter(({key}) => key.level === top - 1)
  const marked = far.find(({key}) => key.x >= 0 && key.z >= 0)
  const diagnostic = new StandardMaterial('diagnostic', f.scene)
  marked.mesh.setMaterialForRenderPass(f.pass, diagnostic)
  f.arm()
  const seen = new Set()
  for (const { mesh, key:{x,z} } of far) {
    const reason = mesh === marked.mesh ? 'override' : x < 0 ? 'parent' : z < 0 ? 'skirt' : 'eligible'
    seen.add(reason)
    const expected = reason === 'override' ? diagnostic : reason === 'eligible' ? f.short : f.base
    assert.equal(mesh.subMeshes[0].getMaterial(false, f.pass), expected, reason)
  }
  assert.deepEqual(seen, new Set(['eligible','parent','skirt','override']))
  f.engine.onContextRestoredObservable.notifyObservers(f.engine)
  assert.equal(marked.mesh.getMaterialForRenderPass(f.pass), diagnostic)
})
