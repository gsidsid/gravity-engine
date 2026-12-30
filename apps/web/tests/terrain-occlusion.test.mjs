import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { Constants } from '@babylonjs/core/Engines/constants.js'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js'
import { Matrix } from '@babylonjs/core/Maths/math.vector.js'
import { Scene } from '@babylonjs/core/scene.js'
import { broadWater, seaDepth } from '../src/sandbox/renderer/ocean-depth.ts'

const loader = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (name.startsWith('.') && !/\.[a-z]+$/.test(name)) name += '.ts'
    }
    if (name.endsWith('.json')) return { ...next(name, context), importAttributes: { type: 'json' } }
    return next(name, context)
  },
})
const waterSource = await import('../src/sandbox/ocean/surface.ts')
loader.deregister()

function grid(scale = 1) {
  return {
    east: Float64Array.of(-18, -6, 6, 18).map(x => x * scale), south: Float64Array.of(-16, 0, 16).map(z => z * scale),
    vertices: new Float32Array(4 * 12),
  }
}
const down = Matrix.FromValues(1,0,0,0, 0,0,1,0, 0,0,0,-1, 0,-1,0,1)

test('only a substantial patch of open water merits a second sheet draw', () => {
  const sample = grid()
  const wet = (x = 0, m = down.m) => broadWater(sample, 2, x, 0, 24, m)
  assert.equal(wet(), false) // Exactly two metres is still too shallow.
  for (let i = 0; i < 4; i++) {
    sample.vertices[i*4] = -1
    assert.equal(wet(), i === 3)
  }
  assert.equal(wet(1000), false) // No extrapolation past the survey.
  assert.equal(wet(0, Matrix.Identity().m), false)
  const up = down.clone()
  up.m[13] = 1
  assert.equal(wet(0, up.m), false)
})

test('the depth draw accepts only the fully opaque interior of the live wave', () => {
  const { vertexSource, fragmentSource } = waterSource
  // A separate program with invariant qualifiers changed Metal vertex depths.
  assert.doesNotMatch(vertexSource, /\binvariant\b/)
  const water = fragmentSource.replace(/\s+/g, '')
  assert.ok(water.includes('drawnHeight('))
  assert.equal(water.match(/varstill=shoreDepth\(p\)/g).length, 1)
  assert.match(water, /if\(uniforms\.interiorDepth>0\.\)\{if\(!\(still>1\.75&&still\+location\.y>\.25\)\)\{discard;\}returnfragmentOutputs;/)
  assert.match(water, /if\(still<1\.5\)\{[^}]+}letdepth=still\+location\.y;/)
  assert.equal(water.match(/discard;/g).length, 2)
  assert.match(water, /dither=fract\([^;]+;if\(uniforms\.shelfBox\.w>0\.&&max\(smoothstep\(0\.,\.06,depth\),veil\*step\(0\.,depth\)\)<=dither\)\{discard;/)
})

// Keep the real camera group, material, observer and cleanup paths. A device
// stand-in lets us interrupt a submission exactly after the index cut.
function flight(t, dataset) {
  const engine = new NullEngine(), scene = new Scene(engine)
  if (dataset) t.mock.method(engine, 'getRenderingCanvas', () => ({ dataset }))
  const light = { opaquePixels: 960 * 540 }
  const camera = {
    globalPosition: { x: 0, y: 128, z: 0 }, mode: 0, layerMask: 1,
    renderPassId: engine.currentRenderPassId, getViewMatrix: () => Matrix.Identity(),
    getProjectionMatrix: () => down.clone().invert(),
  }
  const state = { seen: true, interior: 0, ready: true, linked: true, drawn: 0, binding: [], indices: [], error: false }
  Object.defineProperty(engine, 'isNDCHalfZRange', { value: true })
  engine.getDepthFunction = () => Constants.LEQUAL
  engine.applyStates = () => {}
  scene.activeCamera = camera
  const water = new ShaderMaterial('Swell and whitecaps', scene, waterSource, { attributes: ['position'], shaderLanguage: waterSource.shaderLanguage })
  water.backFaceCulling = false
  water.isReadyForSubMesh = () => state.ready
  const program = { getUniformNames: () => ['interiorDepth'], isReady: () => state.linked }
  water.setFloat = (name, v) => { if (name === 'interiorDepth') state.interior = v }
  const part = { indexCount: 36, indexStart: 0, effect: program, getMaterial: () => water }
  const tile = { indexCount: 36, getMesh: () => ({ name: 'Ground 2' }) }
  const mesh = {
    geometry: { getIndexBuffer: () => ({}), getVertexBuffers: () => ({}) },
    material: water, isVisible: true, visibility: 1, layerMask: 1, subMeshes: [part],
    isEnabled: () => true, getScene: () => scene, getTotalIndices: () => 36,
    getWorldMatrix: () => Matrix.Identity(),
  }
  part.render = alpha => {
    state.indices.push([part.indexCount, water.disableDepthWrite])
    engine.setDepthWrite(!water.disableDepthWrite)
    part.indexCount = 12
    engine.setColorWrite(!water.disableColorWrite)
    engine.setZOffsetUnits(water.zOffsetUnits)
    state.binding.push([alpha, state.interior, engine.getColorWrite(), engine.getZOffsetUnits()])
    if (state.error) throw Error('interrupted')
    state.drawn++
  }
  const queue = scene.renderingManager.getRenderingGroup(0)._opaqueSubMeshes
  queue.push(tile)
  queue.push(part)
  const trial = seaDepth(mesh, water, light, { x: 0, y: 0 }, () => state.seen)
  trial.survey(grid(36), 4)
  function draw() {
    const before = state.drawn, bias = water.zOffsetUnits, disabled = water.disableColorWrite
    const depthDisabled = water.disableDepthWrite
    scene.onBeforeRenderingGroupObservable.notifyObservers({ renderingManager: scene.renderingManager, camera }, 1)
    assert.equal(engine.getColorWrite(), true)
    assert.equal(engine.getDepthWrite(), true)
    assert.equal(water.disableDepthWrite, depthDisabled)
    assert.equal(engine.getZOffsetUnits(), 0)
    assert.equal(water.zOffsetUnits, bias)
    assert.equal(water.disableColorWrite, disabled)
    assert.equal(state.interior, 0)
    assert.equal(part.indexCount, 36)
    return state.drawn > before
  }
  t.after(() => {
    scene.activeCamera = null
    scene.dispose()
    engine.dispose()
  })
  return { state, trial, scene, engine, mesh, tile, light, camera, water, queue, draw }
}

test('a low coastal departure exercises the masked layout once without writing depth or colour', t => {
  const flags = { launch: 'preparing' }
  const { state, camera, tile, trial, draw } = flight(t, flags)
  camera.globalPosition.y = 58
  tile.indexCount = 3
  state.seen = false
  assert.equal(draw(), false)
  state.seen = true
  assert.equal(draw(), true)
  assert.equal(draw(), false)
  delete flags.launch
  assert.equal(draw(), false)
  camera.globalPosition.y = 135
  tile.indexCount = 36
  assert.equal(draw(), true)
  assert.deepEqual(state.indices, [[3, true], [36, false]])
  assert.deepEqual(state.binding, [[false, 1, false, 8], [false, 1, false, 8]])
  trial.dispose()
})

test('a failed or cancelled masked rehearsal cannot affect a subsequent normal sheet', t => {
  for (const cancelled of [true, false]) {
    const flags = { launch: 'preparing' }
    const { state, camera, trial, draw, engine } = flight(t, flags)
    camera.globalPosition.y = 58
    if (cancelled) delete flags.launch
    state.error = true
    assert.equal(draw(), false)
    assert.equal(state.indices.length, cancelled ? 0 : 1)
    delete flags.launch
    state.error = false
    engine.onContextRestoredObservable.notifyObservers(engine)
    assert.equal(draw(), false)
    camera.globalPosition.y = 135
    assert.equal(draw(), true)
    assert.deepEqual(state.indices.at(-1), [36, false])
    trial.dispose()
  }
})

test('a hidden, clipped, culled, unready or off-camera sheet cannot hide the ground', t => {
  const { state, trial, scene, engine, mesh, tile, light, camera, water, queue, draw } = flight(t)
  // Opening from orbit, then descending into a live, drawn sheet. These
  // eligibility transitions must never allocate a second shader.
  const materials = scene.materials.length
  state.seen = false
  assert.equal(draw(), false)
  state.seen = true
  for (const height of [31000, 800, 799, 100, 99, 100, 99, 100, 800, 128]) {
    camera.globalPosition.y = height
    assert.equal(draw(), height >= 100 && height < 800)
  }
  assert.equal(scene.materials.length, materials)
  for (const [owner, key, value] of [
    [state, 'linked', false], [state, 'ready', false],
    [mesh, 'visibility', .8], [mesh, 'isVisible', false], [mesh, 'isEnabled', () => false],
    [mesh, 'occlusionType', 1], [mesh, 'hasThinInstances', true], [mesh, 'layerMask', 2],
    [scene, 'clipPlane2', {}], [water, 'clipPlane6', {}], [scene, 'metadata', { portCapture: true }],
    [water, 'zOffsetUnits', 4], [water, 'disableColorWrite', true], [engine.stencilState, 'stencilTest', true],
    [water, 'disableDepthWrite', true], [water, 'backFaceCulling', true], [camera, 'renderPassId', 7],
    [light, 'opaquePixels', 640*360], [tile, 'indexCount', 0], [tile, 'indexCount', 35], [queue, 'length', 1],
    [mesh.subMeshes[0].effect, 'getUniformNames', () => []], [camera.globalPosition, 'y', 12], [camera.globalPosition, 'y', 800],
  ]) {
    const original = owner[key]
    owner[key] = value
    assert.equal(draw(), false, key)
    owner[key] = original
  }
  trial.survey(undefined, 4)
  assert.equal(draw(), false)
  trial.survey(grid(36), 4)
  engine.onContextLostObservable.notifyObservers(engine)
  assert.equal(draw(), false)
  engine.onContextRestoredObservable.notifyObservers(engine)
  assert.equal(draw(), true)
  trial.dispose()
  assert.equal(draw(), false)
})

test('interruption restores the ring, masks and regular effect and stays off through the lost context', t => {
  const { state, engine, trial, draw } = flight(t)
  assert.equal(draw(), true)
  state.error = true
  assert.equal(draw(), false)
  state.error = false
  assert.equal(draw(), false)
  engine.onContextRestoredObservable.notifyObservers(engine)
  assert.equal(draw(), true)
  assert.deepEqual(state.binding, Array(3).fill([false, 1, false, 8]))
  trial.dispose()
})
