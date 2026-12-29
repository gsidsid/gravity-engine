import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { Scene } from '@babylonjs/core/scene.js'
import { TerminalMaterial } from '../src/sandbox/renderer/terminal.ts'

const common = ['diffuseSampler', 'emissiveSampler', 'inkMap', 'inkFar', 'portFlux', 'grainMap', 'finishMap']
const marked = [...common, 'legendMap', 'legendFar']
const city = [...marked, 'citySurvey', 'cityRoofs', 'cityPosters']

test('only the deferred shell aligns optional legends after shared terrain textures', async () => {
  const hooks = registerHooks({
    resolve(name, context, next) {
      if (context.parentURL?.includes('/src/sandbox/')) {
        if (name === '../light/pipeline' && context.parentURL.endsWith('/port/finish.ts'))
          return { shortCircuit: true, url: 'data:text/javascript,export const pipelineOf=s=>s.pipe' }
        if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
        if (name.endsWith('.json')) return { ...next(name, context), importAttributes: { type: 'json' } }
        if (/^\.\.?\//.test(name) && !/[.](ts|json|js)$/.test(name))
          name += existsSync(new URL(name + '.ts', context.parentURL)) ? '.ts' : '/index.ts'
      }
      return next(name, context)
    },
  })
  const { PortFinish } = await import('../src/sandbox/port/finish.ts').finally(() => hooks.deregister())
  const list = (name, surfaces) => {
    const units = []
    PortFinish.prototype.getSamplers.call({ name, surfaces }, units)
    return units
  }
  const forward = ['portFlux', 'portScene', 'legendMap', 'legendFar', 'portHeights']
  const before = [...forward, 'grainMap', 'finishMap', 'citySurvey', 'cityRoofs', 'cityPosters', 'cityShapes']
  const aligned = list('PortMetal', {})
  assert.deepEqual([...aligned].sort(), [...before].sort())
  assert.deepEqual(aligned.filter(s => city.includes(s)), city.slice(4))
  assert.deepEqual(list('PortMetal'), forward)
  for (const name of ['PortDeck', 'PortStreet']) {
    assert.deepEqual(list(name), [...forward, 'guideways'])
    assert.deepEqual(list(name, {}), [...before, 'guideways'])
  }
})

// Model the linked programs and sampler maps at the decision point. The
// companion readiness tests exercise actual Babylon draws and activation.
function setup(t) {
  const engine = new NullEngine(), scene = new Scene(engine)
  t.after(() => { scene.dispose(); engine.dispose() })
  const camera = scene.activeCamera = new FreeCamera('main', Vector3.Zero(), scene)
  engine.currentRenderPassId = camera.renderPassId
  const material = new TerminalMaterial('terminal', scene)
  material.disableLighting = true
  material.fogEnabled = false
  const state = { synced: true, version: 0 }
  Object.defineProperties(material._uniformBuffer, {
    useUbo: { get: () => true }, isSync: { get: () => state.synced },
  })
  t.mock.method(material, '_getTexturesVersion', () => state.version)
  t.mock.method(StandardMaterial.prototype, 'isReadyForSubMesh', () => true)
  function program(samplers, metadata = {}) {
    const mesh = { hasThinInstances: true, material, visibility: 1, isVisible: true, isEnabled: () => true, metadata }
    const effect = { getSamplers: () => samplers, getPipelineContext: () => effect.context, context: {} }
    const wrapper = { effect, _forceRebindOnNextCall: false }
    const part = { getMesh: () => mesh, getRenderingMesh: () => mesh, effect, _drawWrapper: wrapper }
    assert.ok(material.isReadyForSubMesh(mesh, part, true))
    return part
  }
  function bind(part, visibility = 1) {
    // Every pipeline owns its bind groups. Terminal readiness caching must
    // never suppress a rebind that the stock WebGPU material requires.
    const expected = StandardMaterial.prototype._mustRebind.call(material, scene, part.effect, part, visibility)
    const apply = material._mustRebind(scene, part.effect, part, visibility)
    assert.equal(apply, expected)
    scene._cachedMaterial = material
    scene._cachedEffect = part.effect
    scene._cachedVisibility = visibility
    return apply
  }
  return { scene, state, material, program, bind }
}

test('separate pipelines always bind their own resources even when sampler lists match', t => {
  const { scene, program, bind } = setup(t)
  const plain = program(common), signs = program(marked), glass = program(marked)
  const changed = program([...common].reverse())
  assert.deepEqual([plain, signs, plain, glass, signs, plain].map(p => bind(p)),
    [true, true, true, true, true, true])
  assert.equal(bind(changed), true)
  assert.equal(bind(signs), true)
  assert.equal(bind(plain), true)
  assert.equal(bind(signs), true)
  scene.resetCachedMaterial()
  assert.equal(bind(plain), true)
  assert.equal(bind(signs), true)
  scene.incrementRenderId()
  assert.equal(bind(plain), true)
  assert.equal(bind(signs), true)
})

test('the site, survey, opening share and pass must stay the same throughout a run', t => {
  const { scene, program, bind } = setup(t)
  const daylight = {}, cityEntry = { share: .31 }
  const a = program(city, { daylight, cityEntry }), b = program(city, { daylight, cityEntry })
  const ordinary = program(marked), other = program(city, { daylight: {}, cityEntry })
  const shapes = program(city, { daylight, cityEntry, cityShapes: {} })
  assert.deepEqual([a, b, a].map(p => bind(p)), [true, true, true])
  cityEntry.share = .6
  assert.deepEqual([b, a, b].map(p => bind(p)), [true, true, true])
  for (const reset of [ordinary, other, shapes]) {
    assert.deepEqual([reset, a, b, a].map(p => bind(p)), [true, true, true, true])
  }
  scene.metadata = { portCapture: true }
  assert.equal(bind(b), true)
  scene.metadata.portCapture = false
  assert.equal(bind(a), true)
  assert.equal(bind(b), true)
})

test('dirty, partial, observed or replaced draws force the ordinary bind', t => {
  const { state, material, program, bind } = setup(t)
  const a = program(common), b = program(marked)
  assert.deepEqual([a, b, a].map(p => bind(p)), [true, true, true])
  state.version++
  assert.deepEqual([b, a, b].map(p => bind(p)), [true, true, true])
  assert.equal(bind(a, .75), true)
  assert.equal(bind(b), true)
  state.synced = false
  assert.equal(bind(a), true)
  state.synced = true
  assert.deepEqual([b, a, b].map(p => bind(p)), [true, true, true])
  a._drawWrapper._forceRebindOnNextCall = true
  assert.equal(bind(a), true)
  a._drawWrapper._forceRebindOnNextCall = false
  assert.deepEqual([b, a, b].map(p => bind(p)), [true, true, true])
  a.effect.context = {}
  assert.equal(bind(a), true)
  const c = program(common)
  assert.deepEqual([b, c, b].map(p => bind(p)), [true, true, true])
  material.onBindObservable.add(() => {})
  assert.equal(bind(c), true)
})
