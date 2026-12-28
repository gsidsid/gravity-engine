import assert from 'node:assert/strict'
import test from 'node:test'
import { openingTurn, terrainBusy, tileWarm } from '../src/sandbox/renderer/tileWarm.ts'
import { launchFence } from '../src/sandbox/view/launch.ts'

function fixture(renderer = 'ANGLE (Apple, ANGLE Metal Renderer: Apple Paravirtual device, Unspecified Version)') {
  const calls = [], canvas = { dataset: { launch: 'preparing' } }
  const camera = { renderPassId: 5 }, scene = { activeCamera: camera, metadata: {} }
  const main = { isMulti: true, textures: Array(5) }
  const probe = { renderTarget: { isCube: true } }
  let box
  const engine = {
    version: 2, getGlInfo: () => ({ renderer }), getRenderingCanvas: () => canvas,
    currentRenderPassId: 5, _currentRenderTarget: main,
    _gl: { isEnabled: () => !!box },
    enableScissor(...values) { box = values },
    disableScissor() { box = undefined },
    drawElementsType(mode, start, count, instances) {
      calls.push({ target: this._currentRenderTarget, mode, start, count, instances, box, variant: this._currentEffect.defines })
    },
  }
  const warm = tileWarm(scene, engine)
  const draw = (program, defines = '#define TILED', start = 12, count = 42, copies) => {
    engine._currentEffect = { defines, getPipelineContext: () => program }
    engine.drawElementsType(0, start, count, copies)
  }
  return { warm, scene, engine, main, canvas, camera, probe, calls, draw }
}

test('only one cold tiled variant per hidden MRT frame, and two complete submissions before release', () => {
  const { warm, engine, draw, calls, canvas } = fixture()
  const first = {}, second = {}, original = engine.drawElementsType
  const fence = launchFence({
    clientWaitSync: () => 2, TIMEOUT_EXPIRED: 1, WAIT_FAILED: 3,
    deleteSync() {}, fenceSync: () => ({}), flush() {},
  })
  const counts = [], ready = []
  for (let n = 0; n < 4; n++) {
    assert.equal(fence.pending(), false)
    calls.length = 0
    const end = warm.begin()
    draw(first)
    draw(first)
    draw(second, '#define NO_DESERT_TILE\n#define TILED\n#define SURVEY_AXIS', 510)
    const trial = end()
    assert.equal(engine.drawElementsType, original)
    counts.push(calls.map(c => c.count))
    ready.push(fence.submitted(!trial))
    for (const c of calls) assert.deepEqual(c.box, c.count === 3 ? [0,0,1,1] : undefined)
    if (n === 1) assert.equal(calls.at(-1).start, 510)
  }
  assert.deepEqual(counts, [[3],[42,42,3],[42,42,42],[42,42,42]])
  assert.deepEqual(ready, [false,false,false,true])
  delete canvas.dataset.launch
  assert.equal(warm.begin(), undefined)
  draw({})
  assert.equal(calls.at(-1).count, 42)
})

test('a shortened cube cannot publish, and the native cube and MRT layouts warm independently', () => {
  const { warm, engine, scene, main, probe, calls, draw } = fixture()
  const program = {}
  for (let n = 0; n < 3; n++) {
    const end = warm.begin()
    engine._currentRenderTarget = probe.renderTarget
    const finish = warm.capture(probe)
    for (let i = 0; i < 6; i++) draw(program)
    assert.equal(finish(), n === 0)
    engine._currentRenderTarget = main
    draw(program)
    assert.equal(end(), n < 2)
  }
  assert.deepEqual(calls.map(c => c.count), [3, ...Array(6).fill(42), 3, ...Array(7).fill(42)])
  scene.metadata.gravityRadiance = probe
  engine._currentRenderTarget = probe.renderTarget
  const end = warm.begin()
  assert.equal(warm.capture(probe), undefined)
  draw({})
  assert.equal(end(), false)
  assert.equal(calls.at(-1).count, 42)
})

test('live contact and both tiled variants serialize on the same attachment', () => {
  const { warm, scene, draw, calls } = fixture()
  const direct = {}, general = {}, cold = {}
  for (let n = 0; n < 4; ++n) {
    calls.length = 0
    const end = warm.begin()
    assert.equal(terrainBusy(scene), false)
    draw(direct, '#define CONTACT_GROUND', 0, 393216)
    draw(general)
    draw(cold, '#define WARM_TILE\n#define TILED')
    assert.equal(terrainBusy(scene), n < 3)
    assert.equal(end(), n < 3)
    assert.equal(terrainBusy(scene), false)
    assert.deepEqual(calls.map(c => c.count), [[3],[393216,3],[393216,42,3],[393216,42,42]][n])
  }
})

test('the zero-area contact trial waits for its turn and keeps all six faces in one capture', () => {
  const { warm, engine, probe, scene, draw, calls } = fixture()
  const program = {}
  engine._currentRenderTarget = probe.renderTarget
  for (let n = 0; n < 2; ++n) {
    const end = warm.begin(), finish = warm.capture(probe)
    if (!n) draw({})
    assert.equal(terrainBusy(scene), !n)
    for (let i = 0; i < 6; ++i) draw(program, '#define CONTACT_GROUND', 0, 3)
    assert.equal(finish(), !n)
    assert.equal(end(), !n)
  }
  assert.equal(calls.length, 7)
  assert.equal(calls.filter(c => c.variant === '#define CONTACT_GROUND').length, 6)
  assert.ok(calls.slice(1).every(c => !c.box))
})

test('a genuinely single-triangle cut tile is never mistaken for a scissored rehearsal', () => {
  const { warm, draw, calls } = fixture()
  const end = warm.begin()
  draw({}, '#define TILED', 213, 3)
  assert.equal(end(), false)
  assert.equal(calls[0].start, 213)
  assert.equal(calls[0].box, undefined)
})
test('only a new scissored TILED layout requests assembly deferral on the virtual device', () => {
  const { warm, scene, engine, main, probe, draw } = fixture()
  const tile = {}, other = {}
  let cold = 0
  const begin = () => warm.begin(() => { cold++ })
  let finish = begin()
  assert.equal(openingTurn(scene), true)
  draw(tile)
  assert.equal(finish(), true)
  assert.equal(cold, 0)
  finish = begin()
  draw(tile)
  draw(other)
  assert.equal(finish(), true)
  assert.equal(cold, 1)
  finish = begin()
  draw(tile)
  draw(other, '#define NO_DESERT_TILE\n#define TILED')
  assert.equal(finish(), true)
  assert.equal(cold, 2)
  finish = begin()
  draw(tile)
  draw(other)
  draw({}, '#define CONTACT_GROUND', 0, 393216)
  assert.equal(finish(), true)
  assert.equal(cold, 2)
  finish = begin()
  draw({}, '#define TILED', 0, 3)
  assert.equal(finish(), false)
  assert.equal(cold, 2)
  finish = begin()
  engine._currentRenderTarget = probe.renderTarget
  const close = warm.capture(probe)
  draw(tile)
  assert.equal(close(), true)
  engine._currentRenderTarget = main
  assert.equal(finish(), true)
  assert.equal(cold, 3)
})

test('cold port, tile and sea draws take separate turns before the complete view', () => {
  const { warm, scene, draw, calls, engine } = fixture()
  const tile = {}, wave = {}
  const water = () => {
    engine._currentEffect = { defines: '', getUniform: name => ['seaState','gustOrigin'].includes(name) ? {} : null,
      getPipelineContext: () => wave }
    engine.drawElementsType(0, 0, 367584)
  }
  assert.equal(openingTurn(scene), true)
  assert.equal(terrainBusy(scene), false)
  for (let n = 0; n < 4; ++n) {
    const end = warm.begin()
    calls.length = 0
    if (!n) assert.equal(openingTurn(scene), true)
    draw(tile)
    water()
    if (n < 3) assert.equal(openingTurn(scene), false)
    assert.equal(end(), n < 3)
    assert.deepEqual(calls.map(c => c.count), [[],[3],[42,3],[42,367584]][n])
    assert.equal(terrainBusy(scene), false)
  }
  assert.equal(openingTurn(scene), true)
  assert.equal(terrainBusy(scene), false)
})

test('an unready tile withholds publication without blocking launch or repeating checks', () => {
  const { warm, probe } = fixture()
  let linked = false, checks = 0
  const tile = { name: 'Ground 16', material:{ name:'Mountain ecology' },
    isReady(all) { checks++; assert.equal(all, true); return linked } }
  for (let i = 0; i <= 80; i++) {
    linked = i === 80
    const end = warm.begin(), finish = warm.capture(probe)
    assert.equal(probe.customIsReadyFunction(tile, 0, false), linked)
    assert.equal(finish(), !linked)
    assert.equal(probe.customIsReadyFunction, undefined)
    assert.equal(end(), false)
  }
  assert.equal(checks, 81)
})

test('other passes, instances, unknown layouts, and already scissored work are untouched', () => {
  const { warm, engine, main, scene, camera, draw, calls } = fixture()
  const end = warm.begin()
  draw({}, '#define TILED_SHADOW')
  draw({}, '#define CONTACT_GROUND_OTHER')
  draw({}, '#define TILED', 0, 42, 2)
  engine.currentRenderPassId = 11
  draw({})
  engine.currentRenderPassId = camera.renderPassId
  engine._currentRenderTarget = { isMulti: true, textures: [] }
  draw({})
  engine._currentRenderTarget = main
  engine.enableScissor(1,2,3,4)
  draw({})
  assert.equal(end(), false)
  assert.deepEqual(calls.map(c => c.count), Array(6).fill(42))
  assert.deepEqual(calls.at(-1).box, [1,2,3,4])
  scene.activeCameras = [camera]
  assert.equal(warm.begin(), undefined)
  scene.activeCameras = []
  scene._viewHistoryIsReadOnly = true
  assert.equal(warm.begin(), undefined)
  scene._viewHistoryIsReadOnly = false
  engine.version = 1
  assert.equal(tileWarm(scene, engine), undefined)
  assert.equal(fixture('ANGLE Metal Renderer: Apple M2').warm, undefined)
  assert.equal(fixture('SwiftShader').warm, undefined)
})

test('aborting a candidate draw restores the engine, scissor and custom readiness hook', () => {
  const { engine, probe, warm, draw } = fixture()
  const original = engine.drawElementsType = () => { throw Error('lost') }
  const check = probe.customIsReadyFunction = () => true
  const end = warm.begin()
  engine._currentRenderTarget = probe.renderTarget
  warm.capture(probe)
  try { assert.throws(() => draw({}), /lost/) } finally { end() }
  assert.equal(engine.drawElementsType, original)
  assert.equal(engine._gl.isEnabled(), false)
  assert.equal(probe.customIsReadyFunction, check)
})
