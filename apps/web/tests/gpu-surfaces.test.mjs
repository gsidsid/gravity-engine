// node tests/gpu-surfaces.test.mjs --gpu
import assert from 'node:assert/strict'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { Matrix } from '@babylonjs/core/Maths/math.vector.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import '@babylonjs/core/Meshes/thinInstanceMesh.js'
import { Scene } from '@babylonjs/core/scene.js'
import { prepareSurfaces, reserveSurfaces, surfacesPending } from '../src/gpu/surfaces.ts'
import { selectSurfaceOutputs, surfaceMaterial, surfaceOrder, surfaceTarget } from '../src/gpu/surfaces.ts'
import { splice, surfaceShader } from '../src/sandbox/light/splice.ts'
import { withGPU } from './gpu-fixture.mjs'

function authored(phase) {
  let notify
  const material = {
    get name() { throw Error('A label is not a pipeline contract') },
    onEffectCreatedObservable: { add(callback) { notify = callback } },
  }
  if (phase) surfaceMaterial(material, phase)
  return (defines = {}) => {
    const effect = { get fragmentSourceCode() { throw Error('Unexpected shader inspection') } }
    const part = { getMaterial: () => material, effect, materialDefines: defines }
    notify?.({ effect, subMesh: part })
    return part
  }
}

test('the active effect keeps its own phase across compilation, view and plugin changes', () => {
  const plugin = authored(part => part.materialDefines.CITY_OPAQUE ? 'solid' : 'cutout')
  const cut = plugin({ CITY_OPAQUE: false }), solid = plugin({ CITY_OPAQUE: true })
  cut.materialDefines.CITY_OPAQUE = true
  const sky = authored()()
  sky.getMaterial().disableDepthWrite = true
  const phases = [solid, cut, authored('ground')(), authored('water')(), authored()(), sky].map(surfaceOrder)
  const skyline = surfaceOrder(authored('skyline')())
  assert.ok(phases[1] < skyline && skyline < phases[2])
  for (let i = 1; i < phases.length; i++) assert.ok(phases[i - 1] < phases[i])
  assert.equal(surfaceOrder({ ...cut, effect: null }), phases[4])
  assert.equal(surfaceOrder(authored('solid')()), phases[0])
  assert.equal(surfaceOrder(authored('cutout')()), phases[1])
})

test('Babylon reports both instanced plugin variants and cache hits before any material bind', async t => {
  const engine = new NullEngine(), scene = new Scene(engine)
  t.after(() => { scene.dispose(); engine.dispose() })
  class Finish extends MaterialPluginBase {
    constructor(material) { super(material, 'Finish', 131, { CITY_OPAQUE: false }, true, true) }
    prepareDefines(defines, _, mesh) { defines.CITY_OPAQUE = mesh.metadata.opaque }
  }
  const material = new StandardMaterial('port finish', scene)
  new Finish(material)
  const observed = []
  surfaceMaterial(material, part => {
    observed.push(part)
    return part.materialDefines.CITY_OPAQUE ? 'solid' : 'cutout'
  })
  function prepare(opaque) {
    const mesh = new Mesh('block', scene)
    mesh.material = material
    mesh.metadata = { opaque }
    mesh.setVerticesData('position', [-1,-1,0, 1,-1,0, 0,1,0])
    mesh.setIndices([0,1,2])
    mesh.thinInstanceSetBuffer('matrix', Float32Array.from(Matrix.Identity().m), 16)
    const part = mesh.subMeshes[0]
    material.isReadyForSubMesh(mesh, part, true)
    return part
  }
  const first = prepare(true), fading = prepare(false), cached = prepare(true)
  assert.equal(observed.length, 3)
  assert.equal(observed[2], cached)
  assert.equal(cached.effect, first.effect)
  assert.notEqual(fading.effect, first.effect)
  assert.ok(cached.materialDefines.THIN_INSTANCES)
  assert.ok(!material.getEffect())
  assert.ok(surfaceOrder(cached) < surfaceOrder(fading))
  await Promise.all([first, fading].map(part => part.effect.whenCompiledAsync()))
})

test('default opaque standard materials really reach their first draw before reveal', async t => {
  const engine = new NullEngine(), scene = new Scene(engine)
  t.after(() => { scene.dispose(); engine.dispose() })
  const mesh = new Mesh('deck', scene)
  mesh.setVerticesData('position', [-1,-1,0, 1,-1,0, 0,1,0, 1,1,0])
  mesh.setIndices([0,1,2, 1,3,2])
  mesh.setEnabled(false)
  const material = mesh.material = new StandardMaterial('apron', scene)
  surfaceMaterial(material, 'cutout')
  const part = mesh.subMeshes[0]
  material.isReadyForSubMesh(mesh, part, false)
  await part.effect.whenCompiledAsync()
  assert.ok(!material.needAlphaBlendingForMesh(mesh))
  const draws = []
  const commands = {
    frameId: 12, asynchronousPipelineCreation: false,
    getAlphaMode: () => 0, getDepthWrite: () => true,
    setAlphaMode() {}, setDepthWrite() {}, enableScissor() {}, disableScissor() {},
  }
  mesh.render = (sub, blend) => draws.push([sub.indexCount, blend, commands.asynchronousPipelineCreation])
  reserveSurfaces(scene, mesh)
  reserveSurfaces(scene, mesh)
  assert.ok(surfacesPending(scene))
  prepareSurfaces(scene, commands)
  assert.deepEqual(draws, [[3, false, true]])
  assert.equal(commands.asynchronousPipelineCreation, false)
  assert.equal(mesh.isEnabled(), false)
  assert.equal(part.indexCount, 6)
  assert.ok(!surfacesPending(scene))
})

test('clears, restored views and resized targets select the actual layout for each draw', () => {
  const calls = []
  const engine = {
    buildTextureLayout: flags => flags.map((write, i) => write ? i + 1 : 0),
    bindAttachments(layout) { this._mrtAttachments = layout; calls.push(layout) },
  }
  const main = {}, resized = {}, probe = {}
  const a = surfaceTarget(engine, main), b = surfaceTarget(engine, resized)
  assert.equal(surfaceTarget(engine, main), a)
  const paint = authored('ground')().effect, sign = authored()().effect
  const draw = (target, effect) => {
    engine._currentRenderTarget = target
    selectSurfaceOutputs(engine, effect)
  }
  engine._mrtAttachments = a.materials
  draw(main, paint)
  draw(main, paint)
  draw(main, sign)
  draw(probe, paint)
  draw(null, paint)
  engine._mrtAttachments = a.all
  draw(main, sign)
  draw(resized, paint)
  draw(resized, null)
  assert.deepEqual(calls, [a.all, a.colour, a.colour, b.all, b.colour])
  assert.deepEqual(a.all, [1, 2, 3, 4])
  assert.deepEqual(a.materials, [0, 2, 3, 4])
  assert.deepEqual(a.colour, [1, 0, 0, 0])
})

test('a failed surface edit reports the material and missing anchor before pipeline creation', () => {
  const edit = surfaceShader('test rock', source => ({
    ...source, fragmentSource: splice(source.fragmentSource, [['finish()', 'writeSurface()']]),
  }))
  assert.throws(() => edit({ vertexSource: '', fragmentSource: 'void main(){}' }), /test rock surface shader.*finish\(\)/)
  assert.equal(edit({ vertexSource: '', fragmentSource: 'finish()' }).fragmentSource, 'writeSurface()')
})

if (process.argv.includes('--gpu'))
  test('hidden and normal WebGPU draws keep surface data under a colour-only draw', async () => {
    const result = await withGPU(async () => {
      const { exercise } = await import('/tests/gpu-surfaces-browser.mjs')
      return exercise(window.fixture)
    })
    assert.deepEqual(result, [
      [255, 0, 255, 255], [0, 255, 0, 255], [0, 0, 255, 255], [255, 255, 0, 255],
    ])
  })
