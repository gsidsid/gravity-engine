import assert from 'node:assert/strict'
import test from 'node:test'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { Observable } from '@babylonjs/core/Misc/observable.js'
import { Scene } from '@babylonjs/core/scene.js'
import { openingTurn, terrainBusy, tileWarm } from '../src/sandbox/renderer/tileWarm.ts'
import { launchFence } from '../src/sandbox/view/launch.ts'

function fixture(renderer = 'ANGLE (Apple, ANGLE Metal Renderer: Apple Paravirtual device, Unspecified Version)') {
  const calls = [], canvas = { dataset: { launch: 'preparing' } }
  const camera = { renderPassId: 5, _skipRendering: false }
  const scene = { activeCamera: camera, metadata: {}, customRenderTargets: [], onDisposeObservable: new Observable() }
  const main = { isMulti: true, textures: Array(5) }
  const probe = { renderTarget: { isCube: true } }
  let box
  const engine = {
    version: 2, getGlInfo: () => ({ renderer }), getRenderingCanvas: () => canvas,
    currentRenderPassId: 5, _currentRenderTarget: main,
    _gl: { isEnabled: () => !!box, isContextLost: () => false, flush() {} },
    onContextRestoredObservable: new Observable(),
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

test('first contact triangle is split from surrounding work once per program and target without a camera delay', () => {
  const { warm, engine, scene, camera, main, probe, draw, calls, canvas } = fixture()
  scene.customRenderTargets.push(probe)
  const flushes = [], contact = {}
  engine._gl.flush = () => flushes.push(calls.length)
  function frame(reflected) {
    const end = warm.begin()
    engine._currentRenderTarget = reflected ? probe.renderTarget : main
    const finish = reflected && warm.capture(probe)
    draw({}, '#define CITY_OPAQUE', 0, 720, 3)
    for (let i = 0; i < (reflected ? 6 : 1); i++)
      draw(contact, '#define GLOBE\n#define CONTACT_GROUND', 0, 3)
    draw({}, '#define TILED_SHADOW')
    assert.equal(camera._skipRendering, false)
    if (finish) assert.equal(finish(), false)
    assert.equal(end(), false)
  }
  frame(false)
  frame(false)
  frame(true)
  frame(true)
  assert.deepEqual(flushes, [1,2,7,8])
  assert.equal(calls.length, 22)
  assert.ok(calls.every(c => !c.box))
  engine.onContextRestoredObservable.notifyObservers(engine)
  frame(false)
  delete canvas.dataset.launch
  assert.equal(warm.begin(), undefined)
  draw({}, '#define CONTACT_GROUND', 0, 3)
  assert.deepEqual(flushes, [1,2,7,8,23,24])
})

test('a genuinely single-triangle cut tile is never mistaken for a scissored rehearsal', () => {
  const { warm, draw, calls } = fixture()
  const end = warm.begin()
  draw({}, '#define TILED', 213, 3)
  assert.equal(end(), false)
  assert.equal(calls[0].start, 213)
  assert.equal(calls[0].box, undefined)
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

test('the first reflected tile occupies a hidden submission before Babylon runs the main city camera', t => {
  const host = new NullEngine(), scene = new Scene(host)
  const camera = scene.activeCamera = new FreeCamera('pilot', Vector3.Zero(), scene)
  t.after(() => { scene.customRenderTargets.length = 0; scene.dispose(); host.dispose() })
  const { engine, draw, calls, probe, main } = fixture()
  engine.currentRenderPassId = camera.renderPassId
  const warm = tileWarm(scene, engine), tile = {}, port = {}
  const submitted = [], published = [], banks = []
  // Real Scene.render schedules its custom target before the main camera.
  // The test supplies only the draw adapter and the target's six faces.
  engine._gl.flush = () => {
    assert.equal(calls.at(-1).count, 3)
    assert.deepEqual(calls.at(-1).box, [0,0,1,1])
    banks.push('flush')
  }
  probe._shouldRender = () => true
  probe.render = () => {
    const finish = warm.capture(probe)
    engine._currentRenderTarget = probe.renderTarget
    const start = calls.length
    for (let i = 0; i < 6; i++) draw(tile)
    published.push(!finish())
    submitted.push(calls.slice(start).map(c => c.count))
    engine._currentRenderTarget = main
  }
  scene.onBeforeDrawPhaseObservable.add(() => {
    banks.push('camera')
    for (let i = 0; i < 9; i++) draw(port, '#define PORT_FINISH 1', 0, 1200, 2)
    draw(tile)
  })
  let pending = false
  const launch = launchFence({
    clientWaitSync: (_, flags, timeout) => {
      assert.equal(flags, 0)
      assert.equal(timeout, 0)
      return pending ? 1 : 2
    },
    TIMEOUT_EXPIRED: 1, WAIT_FAILED: 3, deleteSync() {}, fenceSync: () => ({}), flush() {},
  })
  function frame() {
    if (launch.pending()) return 'pending'
    const end = warm.begin()
    let trial
    try { scene.render() } finally { trial = end() }
    assert.equal(camera._skipRendering, false)
    assert.equal(terrainBusy(scene), false)
    return launch.submitted(!trial)
  }
  // The main layout has already run before the first reflected tile.
  assert.equal(frame(), false)
  scene.customRenderTargets.push(probe)
  assert.equal(frame(), false)
  pending = true
  assert.equal(frame(), 'pending')
  assert.deepEqual(banks, ['camera','flush'])
  assert.deepEqual(published, [false])
  pending = false
  assert.equal(frame(), false)
  assert.equal(frame(), true)
  assert.deepEqual(banks, ['camera','flush','camera','camera'])
  assert.deepEqual(submitted, [[3], Array(6).fill(42), Array(6).fill(42)])
  assert.deepEqual(published, [false, true, true])
  assert.equal(calls.filter(c => c.instances === 2).length, 27)
})

test('camera deferral is bounded, exception safe and scoped to the restored graphics context', () => {
  const { engine, warm, scene, calls, draw, camera, probe } = fixture()
  const program = {}
  scene.customRenderTargets.push(probe)
  engine._currentRenderTarget = probe.renderTarget
  let lost = false, flushes = 0
  engine._gl.flush = () => { flushes++ }
  engine._gl.isContextLost = () => lost
  function capture(key, skip, count) {
    const end = warm.begin()
    try {
      const finish = warm.capture(probe)
      draw(key)
      assert.equal(camera._skipRendering, skip)
      assert.equal(calls.at(-1).count, count)
      assert.equal(finish(), count === 3)
    } finally {
      assert.equal(end(), count === 3)
      assert.equal(camera._skipRendering, false)
    }
  }
  lost = true
  capture(program, true, 3)
  lost = false
  capture(program, true, 3)
  capture(program, false, 42)
  const next = {}
  capture(next, true, 3)
  capture(next, false, 42)
  engine.onContextRestoredObservable.notifyObservers(engine)
  capture(program, true, 3)
  assert.equal(flushes, 4)
  engine.onContextRestoredObservable.notifyObservers(engine)
  const end = warm.begin()
  try {
    warm.capture(probe)
    draw(program)
    assert.equal(camera._skipRendering, true)
    // Unwind before the custom target or remaining scene could finish.
  } finally { end() }
  assert.equal(camera._skipRendering, false)
  assert.equal(probe.customIsReadyFunction, undefined)
})

test('a second cold climate on a later cube face defers the port again, then both stay warm', () => {
  const { engine, warm, scene, calls, draw, camera, probe } = fixture()
  const first = {}, later = {}, flushes = []
  scene.customRenderTargets.push(probe)
  engine._currentRenderTarget = probe.renderTarget
  engine._gl.flush = () => flushes.push(calls.length)
  for (let turn = 0; turn < 4; turn++) {
    const end = warm.begin(), finish = warm.capture(probe)
    const start = calls.length
    draw(first)
    draw(later, '#define TILED\n#define NO_DESERT_TILE')
    draw(first)
    assert.equal(camera._skipRendering, turn < 2)
    assert.equal(finish(), turn < 2)
    assert.equal(end(), turn < 2)
    assert.equal(camera._skipRendering, false)
    assert.deepEqual(calls.slice(start).map(c => c.count),
      turn === 0 ? [3] : turn === 1 ? [42,3,42] : [42,42,42])
  }
  assert.deepEqual(flushes, [1,3])
})

test('a real contact grid gets a separate hidden cube frame even after all tile programs are warm', () => {
  const { engine, warm, scene, calls, draw, camera, probe } = fixture()
  const tile = {}, patch = {}, flushes = []
  scene.customRenderTargets.push(probe)
  engine._currentRenderTarget = probe.renderTarget
  engine._gl.flush = () => flushes.push(calls.length)
  for (let turn = 0; turn < 3; turn++) {
    const end = warm.begin(), finish = warm.capture(probe)
    draw(tile)
    for (let face = 0; face < 5; face++) draw(patch, '#define GLOBE\n#define CONTACT_GROUND', 0, 393216)
    assert.equal(camera._skipRendering, turn < 2)
    assert.equal(finish(), turn < 2)
    assert.equal(end(), turn < 2)
    assert.equal(camera._skipRendering, false)
  }
  assert.deepEqual(calls.map(c => c.count), [3,42,3,42,...Array(5).fill(393216)])
  assert.deepEqual(calls[2].box, [0,0,1,1])
  assert.deepEqual(flushes, [1,3])
})

test('sea, single triangle, private pass or already skipped camera cannot consume the deferral', () => {
  const { engine, warm, scene, draw, camera, probe } = fixture()
  engine._currentRenderTarget = probe.renderTarget
  let flushes = 0
  engine._gl.flush = () => { flushes++ }
  function attempt(paint = '#define TILED', count = 42) {
    const end = warm.begin(), finish = warm.capture(probe)
    draw({}, paint, 0, count)
    finish()
    end()
  }
  attempt()
  scene.customRenderTargets.push(probe)
  attempt('#define CONTACT_GROUND_OTHER')
  attempt('#define TILED', 3)
  engine._currentEffect = { defines: '', getUniform: () => ({}), getPipelineContext: () => ({}) }
  const end = warm.begin(), finish = warm.capture(probe)
  engine.drawElementsType(0, 0, 600)
  finish()
  end()
  camera.outputRenderTarget = {}
  attempt()
  camera.outputRenderTarget = undefined
  camera._skipRendering = true
  attempt()
  assert.equal(camera._skipRendering, true)
  assert.equal(flushes, 0)
  camera._skipRendering = false
  attempt()
  assert.equal(flushes, 1)
})
