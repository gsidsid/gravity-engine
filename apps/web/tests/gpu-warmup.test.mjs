import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cameraReady, finishCamera } from '../src/gpu/warmup.ts'

test('hidden camera rehearsals wait for the true pipeline layouts and the following grouped mesh frame', () => {
  let linked = false
  const engine = { asynchronousPipelineCreation: true, frameId: 8, _lastPipelineWaitFrameId: 8,
    areAllEffectsReady: () => linked }
  assert.equal(cameraReady(engine), false)
  linked = true
  assert.equal(finishCamera(engine), false)
  assert.equal(engine.asynchronousPipelineCreation, false)
  engine.asynchronousPipelineCreation = true
  engine.frameId++
  assert.equal(finishCamera(engine), false)
  engine.asynchronousPipelineCreation = true
  engine.frameId++
  assert.equal(cameraReady(engine), true)
  linked = false
  assert.equal(cameraReady(engine), false)
  linked = true
  assert.equal(finishCamera(engine), true)
  assert.equal(engine.asynchronousPipelineCreation, false)
})

test('no waiting or omitted draws on a live frame or one-shot capture', () => {
  const engine = { asynchronousPipelineCreation: false, frameId: 80, _lastPipelineWaitFrameId: 80,
    areAllEffectsReady() { throw Error('A live camera was throttled') } }
  assert.equal(cameraReady(engine), true)
  assert.equal(finishCamera(engine), true)
})

if (process.argv.includes('--gpu')) {
  const { withGPU } = await import('./gpu-fixture.mjs')
  test('a hidden district submits late vertex and instance layouts before zoom without waking meshes', async () => {
    const result = await withGPU(async () => {
      const { exerciseHidden } = await import('/tests/gpu-warmup-browser.mjs')
      return exerciseHidden(window.fixture)
    }, undefined, { width: 64, height: 64 })
    const diagnostic = JSON.stringify(result)
    assert.ok(result.shown && result.untouched, diagnostic)
    assert.deepEqual(result.compacted, [0,1,0], diagnostic)
    assert.deepEqual(result.glass, [0,0,1], diagnostic)
    assert.deepEqual(result.covered.map(([name]) => name).sort(),
      ['hidden copies', 'hidden glass', 'hidden shell', 'hidden shell', 'hidden street'], diagnostic)
    for (const [name, , pass, kind, blend, depthWrite] of result.covered) {
      const glass = name === 'hidden glass'
      assert.match(pass, glass ? /lit/ : /surfaces/, diagnostic)
      assert.equal(blend, glass, diagnostic)
      assert.equal(depthWrite, !glass, diagnostic)
      assert.equal(kind, 'createRenderPipelineAsync', diagnostic)
    }
    assert.deepEqual(result.live, result.covered, diagnostic)
  })

  test('landing submits the primary and reflected layouts on separate frames before descent', async () => {
    const result = await withGPU(async () => {
      const { exerciseLanding } = await import('/tests/gpu-warmup-browser.mjs')
      return exerciseLanding(window.fixture)
    }, undefined, { width: 64, height: 64 })
    const diagnostic = JSON.stringify(result)
    const [main, cube] = result.covered
    assert.ok(result.published && result.covered.length === 2, diagnostic)
    assert.equal(main.kind, 'createRenderPipelineAsync', diagnostic)
    assert.match(main.first.pass, /surfaces/, diagnostic)
    assert.match(cube.first.pass, /Forward observation/, diagnostic)
    assert.ok(main.first.id < cube.first.id && main.first.callback <= cube.first.at, diagnostic)
    assert.ok(cube.first.callback > 0, diagnostic)
    assert.deepEqual(new Set(result.live), new Set([main.id, cube.id]), diagnostic)
    assert.deepEqual(result.canopy.map(p => p.material), ['Canopy','Canopy • understory'], diagnostic)
    assert.notEqual(result.canopy[0].id, result.canopy[1].id, diagnostic)
    for (const [i,p] of result.canopy.entries()) {
      assert.match(p.first.pass, /surfaces/, diagnostic)
      assert.ok(p.first.callback > 0, diagnostic)
      assert.deepEqual(result.stands[i], [p.id], diagnostic)
    }
  })

  test('only a complete, queue-confirmed camera frame can reveal the launch', async () => {
    const result = await withGPU(async () => {
      const { exercise } = await import('/tests/gpu-warmup-browser.mjs')
      return exercise(window.fixture)
    }, undefined, { width: 64, height: 64 })
    const { first, pending, grouped, complete, ready, published, live, untouched, layouts } = result
    const diagnostic = JSON.stringify(result)
    assert.deepEqual(result.cold, [false, true, true], diagnostic)
    assert.equal(untouched, true, diagnostic)
    assert.ok(result.alternatives > 0, diagnostic)
    const formats = ['rgba16float', 'rgba8unorm', 'rgba8unorm', 'rgba8unorm']
    assert.deepEqual(layouts.sort((a,b) => (b.formats.length - a.formats.length) || a.instances - b.instances), [
      { formats, blended: false, instances: false, depth: 'depth32float' },
      { formats, blended: false, instances: true, depth: 'depth32float' },
      { formats: ['rgba16float'], blended: true, instances: false, depth: 'depth32float' },
    ], diagnostic)
    for (const frame of [first, pending, grouped]) {
      assert.equal(frame.film, 0, diagnostic)
      assert.equal(frame.ready || frame.publish, false, diagnostic)
    }
    assert.deepEqual([complete, ready, published, live].map(f => [f.film, f.ready, f.publish]), [
      [1, false, false], [2, true, false], [3, true, true], [4, true, false],
    ], diagnostic)
    for (const frame of [complete, ready, published, live]) {
      assert.deepEqual(frame.left, [1, 0, 0], diagnostic)
      assert.deepEqual(frame.right, [0, 1, 0], diagnostic)
      assert.deepEqual(frame.sign, [0, 0, 1], diagnostic)
    }
  })
}
