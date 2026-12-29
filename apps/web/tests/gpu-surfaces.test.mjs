// node tests/gpu-surfaces.test.mjs --gpu
import assert from 'node:assert/strict'
import test from 'node:test'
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
  for (let i = 1; i < phases.length; i++) assert.ok(phases[i - 1] < phases[i])
  assert.equal(surfaceOrder({ ...cut, effect: null }), phases[4])
  assert.equal(surfaceOrder(authored('solid')()), phases[0])
  assert.equal(surfaceOrder(authored('cutout')()), phases[1])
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
