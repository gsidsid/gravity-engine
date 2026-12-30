// node tests/gpu-draw.test.mjs --gpu
import assert from 'node:assert/strict'
import test from 'node:test'
import { DrawStream, Geometry } from '../src/gpu/draw.ts'
import { withGPU } from './gpu-fixture.mjs'

function encoder() {
  const calls = []
  const pass = {}
  for (const op of ['setPipeline', 'setVertexBuffer', 'setIndexBuffer', 'setBindGroup', 'draw', 'drawIndexed'])
    pass[op] = (...args) => calls.push([op, ...args])
  return { calls, pass }
}

const state = {
  pipeline: 'opaque', groups: ['camera', 'model'],
  vertices: [{ buffer: 'shape', offset: 64, size: 1024 }, { buffer: 'instances' }],
  index: { buffer: 'triangles', format: 'uint16', offset: 24, size: 1024 },
  mergeInstances: true,
}

test('only consecutive, compatible and contiguous instance ranges merge in publisher order', () => {
  const { pass, calls } = encoder()
  const stream = new DrawStream(pass)
  const range = { indexCount: 33, firstIndex: 6, baseVertex: -2, firstInstance: 8, instanceCount: 3 }
  stream.indexed(state, range)
  stream.indexed(state, { ...range, firstInstance: 11, instanceCount: 0 })
  stream.indexed(state, { ...range, firstInstance: 11 })
  stream.indexed(state, { ...range, firstInstance: 15 })
  stream.indexed(state, { ...range, firstInstance: 18, baseVertex: 1 })
  const glass = { ...state, mergeInstances: false }
  stream.indexed(glass, { ...range, firstInstance: 21, baseVertex: 1 })
  stream.indexed(glass, { ...range, firstInstance: 24, baseVertex: 1 })
  stream.draw(state, { firstVertex: 9, vertexCount: 6, firstInstance: 27 })
  stream.draw(state, { firstVertex: 9, vertexCount: 6, firstInstance: 28 })
  stream.flush()
  assert.deepEqual(calls, [
    ['setPipeline', 'opaque'], ['setBindGroup', 0, 'camera'], ['setBindGroup', 1, 'model'],
    ['setVertexBuffer', 0, 'shape', 64, 1024], ['setVertexBuffer', 1, 'instances', undefined, undefined],
    ['setIndexBuffer', 'triangles', 'uint16', 24, 1024],
    ['drawIndexed', 33, 6, 6, -2, 8], ['drawIndexed', 33, 3, 6, -2, 15],
    ['drawIndexed', 33, 3, 6, 1, 18], ['drawIndexed', 33, 3, 6, 1, 21],
    ['drawIndexed', 33, 3, 6, 1, 24], ['draw', 6, 2, 9, 27],
  ])
})

test('a new pipeline rebinds its groups and a new pass owns its whole state', () => {
  const { pass, calls } = encoder()
  const stream = new DrawStream(pass)
  const range = { indexCount: 6 }
  stream.indexed(state, range)
  stream.indexed({ ...state, groups: ['camera', 'roof'] }, range)
  stream.indexed({ ...state, pipeline: 'tinted' }, range)
  stream.flush()
  assert.deepEqual(calls.filter(([op]) => op === 'setBindGroup').map(([, , group]) => group),
    ['camera', 'model', 'roof', 'camera', 'model'])
  assert.equal(calls.filter(([op]) => op === 'setIndexBuffer').length, 1)
  const next = new DrawStream(pass)
  next.indexed(state, range)
  next.flush()
  assert.deepEqual(calls.slice(-7, -1), calls.slice(0, 6))
  assert.deepEqual(calls.at(-1), ['drawIndexed', 6, 1, 0, 0, 0])
})

test('camera uploads and retired ranges stay isolated up to the real queue submission', () => {
  const { pass } = encoder()
  const geometry = new Geometry({})
  const slots = [], matrix = new Float32Array(16)
  assert(geometry.ready())
  assert(!geometry.visible)
  let released = 0
  const dispose = geometry.add({
    visible: true,
    draw(_, view) { slots.push([view.width, view.slot]) },
    dispose() { geometry.retire(() => released++) },
  })
  geometry.draw(pass, matrix, 800, 600, 9)
  geometry.retire(() => released++)
  geometry.draw(pass, matrix, 80, 60, 9)
  assert.equal(released, 0)
  geometry.draw(pass, matrix, 900, 600, 10)
  assert.deepEqual(slots, [[800, 0], [80, 1], [900, 0]])
  assert.equal(released, 1)
  dispose()
  dispose()
  assert(!geometry.visible)
  assert.equal(released, 1)
  geometry.submitted(11)
  assert.equal(released, 2)
  geometry.dispose()
})

test('an asynchronous pipeline failure identifies the material even when the scene is empty', async () => {
  let attempts = 0
  const geometry = new Geometry({
    async createRenderPipelineAsync() { attempts++; throw Error('layout mismatch') },
  })
  const recipe = () => ({ label: 'Test skyline' })
  assert.equal(geometry.prepare(recipe), geometry.prepare(recipe))
  assert(!geometry.ready())
  await Promise.resolve()
  assert.equal(attempts, 1)
  assert.throws(() => geometry.ready(), /Test skyline.*layout mismatch/)
  assert.throws(() => geometry.visible, /Test skyline.*layout mismatch/)
})

if (process.argv.includes('--gpu'))
  test('native district surfaces hold their coverage across two cameras and the port handoff', async () => {
    const result = await withGPU(async () => {
      const { exercise } = await import('/tests/gpu-draw-browser.mjs')
      return exercise(window.fixture)
    })
    assert(result.pixels > 900, JSON.stringify(result))
    assert.equal(result.newlyArrived, 0)
    assert.equal(result.handedOver, 0)
    assert.equal(result.shiftMismatch, 0)
    assert.equal(result.maskMismatch, 0)
    assert.equal(result.invalid, 0)
    assert(Math.abs(result.entering / result.pixels - .5) < .03)
  })

if (process.argv.includes('--gpu'))
  test('terminal silhouettes preserve panes, opposing coverage and chart curvature 24 km away', async () => {
    const s = await withGPU(async () => (await import('/tests/gpu-draw-browser.mjs')).skyline(window.fixture))
    assert(s.native && s.pixels > 1600 && s.panes > 80, JSON.stringify(s))
    assert.equal(s.invalid, 0)
    assert.equal(s.seams, 0)
    assert(Math.abs(s.entering / s.pixels - .37) < .03)
    assert(s.displaced < s.pixels * .02, JSON.stringify(s))
  })
