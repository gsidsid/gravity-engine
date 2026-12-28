import assert from 'node:assert/strict'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { landingPending, prepareRockFace } from '../src/sandbox/renderer/landing.ts'
import { rockCache } from '../src/sandbox/genesis/rockcache.ts'
import { known } from '../src/sandbox/genesis/skin.ts'

test('a launch bake waits for scenery, shadows, a separate submission and compilation, then retires', t => {
  const engine = new NullEngine(), scene = new Scene(engine)
  t.after(() => { scene.dispose(); engine.dispose() })
  const dataset = { launch: 'preparing' }
  t.mock.method(engine, 'getRenderingCanvas', () => ({ dataset }))
  const root = new TransformNode('Basin', scene)
  const frame = () => scene.onAfterRenderObservable.notifyObservers(scene)
  let attempts = 0
  prepareRockFace(root, () => ++attempts === 2)
  prepareRockFace(root, () => assert.fail('duplicate rehearsal'))
  frame()
  dataset.scenery = 'whole'
  frame()
  dataset.shadows = 'ready'
  frame()
  assert.equal(attempts, 0)
  assert.ok(landingPending(root))
  frame()
  assert.equal(attempts, 1)
  assert.ok(landingPending(root))
  frame()
  assert.equal(attempts, 2)
  assert.ok(!landingPending(root))
  const retired = new TransformNode('Retired', scene)
  prepareRockFace(retired, () => assert.fail('retired chart'))
  retired.dispose()
  delete dataset.launch
  prepareRockFace(root, () => assert.fail('flight draw'))
  frame()
  frame()
  assert.equal(attempts, 2)
})

test('the actual sandstone programs draw zero coverage between two strips of a live face', () => {
  const calls = []
  let ready = false
  const gl = new Proxy({
    isContextLost: () => false,
    getExtension: () => ({ COMPLETION_STATUS_KHR: 'complete' }),
    getProgramParameter: (_, key) => key === 'complete' ? ready : key === 'LINK_STATUS',
    getParameter: key => key === 'COLOR_WRITEMASK' ? [true, false, true, false]
      : key === 'VIEWPORT' || key === 'SCISSOR_BOX' ? [1, 2, 3, 4] : null,
  }, {
    get(obj, key) {
      if (key in obj) return obj[key]
      if (key === key.toUpperCase()) return key
      return (...args) => {
        const value = key.startsWith('create') ? {} : undefined
        calls.push({ key, args, value })
        return value
      }
    },
  })
  const air = { pressure_pa: 100840, oxygen: 1, liquid_m_y: .065, dust: .46,
    dust_tone: [.48, .28, .17], life: .225, bare_ky: 12, flakes: .3 }
  const cache = rockCache(gl, { rocks: [known.limestone, known.sandstone].map(make => ({ make, air })), seed: 2026, texels: 1 })
  const args = name => calls.filter(c => c.key === name).map(c => c.args)
  const program = calls.filter(c => c.key === 'createProgram').map(c => c.value)
  assert.ok(args('shaderSource').some(([, source]) => source.includes('2018584550u')))
  assert.ok(!cache.rehearse(1))
  assert.equal(args('drawElements').length, 0)
  ready = true
  cache.add(5, { vertices: {}, indices: {}, table: {}, stones: [{ first: 0, count: 21, rock: 0, box: [1, 1, 1] }] })
  const layout = args('vertexAttribPointer').concat(args('vertexAttribIPointer'))
  const visible = [{ tile: 5, stone: 0, pixels: 90, eye: [4, 3, 1] }]
  assert.ok(cache.frame(visible) > 0)
  const before = structuredClone(cache.plan.held)
  calls.length = 0
  assert.ok(cache.rehearse(1))
  assert.ok(cache.rehearse(1))
  assert.deepEqual(cache.plan.held, before)
  assert.equal(args('clear').length, 0)
  assert.deepEqual(args('vertexAttribPointer').concat(args('vertexAttribIPointer')), layout)
  assert.deepEqual(args('bufferData')[1][1], new Uint32Array(84))
  assert.deepEqual(args('drawElements'), Array(2).fill(['TRIANGLES', 84, 'UNSIGNED_INT', 0]))
  assert.equal(args('useProgram')[1][0], program[1])
  assert.deepEqual(args('drawArrays'), [['TRIANGLES', 0, 3]])
  assert.deepEqual(args('scissor').at(-2), [0, 0, 0, 0])
  assert.deepEqual(args('scissor').at(-1), [1, 2, 3, 4])
  assert.deepEqual(args('colorMask').at(-1), [true, false, true, false])
  assert.equal(args('deleteTexture').length, 1)
  assert.equal(args('deleteVertexArray').length, 1)
  assert.equal(args('deleteBuffer').length, 2)
  calls.length = 0
  assert.ok(cache.frame(visible) > 0)
  assert.equal(args('scissor')[0][1], 1, 'resume the original scratch side on its exact next line')
  assert.equal(args('clear').length, 0)
  cache.dispose()
})
