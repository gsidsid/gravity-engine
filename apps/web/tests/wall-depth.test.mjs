import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bend } from '../src/sandbox/land/curve.ts'
import { goTo } from '../src/sandbox/simulation/body.ts'
import { WallDepth } from '../src/sandbox/light/wallDepth.ts'

const worldSource = () => bend() + '\nworldPos.y-=fall(worldPos.xyz);\ngl_Position=viewProjection*worldPos;'
function fixture() {
  const depth = new WallDepth(), events = [], matrices = [], geometry = [], compiled = []
  const clean = { hasObservers: () => false }
  let color = true
  const engine = {
    currentRenderPassId: 11, _gl: { LEQUAL: 515 },
    depthCullingState: { depthTest: true, depthMask: true, depthFunc: 515 },
    getColorWrite: () => color,
    setColorWrite(value) { color = value },
    applyStates() { events.push(color ? 'color' : 'masked') },
    wipeCaches(force) { assert.equal(force, true); events.push('wipe') },
    unbindInstanceAttributes() { events.push('unbind') },
    createEffect(source, options) {
      assert.equal(color, true)
      compiled.push({ source, options })
      return effect
    },
  }
  const scene = {
    activeCamera: { mode: 0, renderPassId: 11 },
    resetCachedMaterial() { events.push('reset') },
    projection: { jitter: 1 },
    getTransformMatrix() { return this.projection },
  }
  const actual = {
    program: {}, getPipelineContext() { return this.program }, isReady: () => true,
    vertexSourceCode: worldSource(), fragmentSourceCode: 'void main(){}',
  }
  const effect = {
    isReady: () => true,
    setMatrix(name, matrix) { matrices.push([name, matrix]) },
    dispose() { events.push('dispose') },
  }
  const material = {
    _storeEffectOnSubMeshes: true, stencil: {}, onBindObservable: clean, onUnBindObservable: clean,
    needAlphaTestingForMesh: () => false, needAlphaBlendingForMesh: () => false,
    isReadyForSubMesh(m, p, instances) {
      assert.equal(color, true)
      assert.equal(m, mesh)
      assert.equal(instances, true)
      return p.ready
    },
    _preBind(e, side) {
      assert.equal(color, false)
      assert.equal(e, effect)
      assert.equal(side, 1)
    },
  }
  const mesh = {
    metadata: { streetWall: true, city: true, streetInstances: true, daylight: {} },
    material, isVisible: true, isEnabled: () => true, isDisposed: () => false, visibility: 1, getTotalIndices: () => 66,
    hasThinInstances: true, thinInstanceCount: 12, geometry: { getIndexBuffer: () => ({}) },
    isVerticesDataPresent: key => key === 'wallPane',
    _hasDrawObservers: () => false, onBeforeRenderObservable: clean, onBeforeBindObservable: clean,
    onBetweenPassObservable: clean, onAfterRenderObservable: clean,
    _getDrawSideOrientation(m) { assert.equal(m, material); return 1 },
    world: { origin: -77 }, getWorldMatrix() { return this.world },
    _bind(p, e, mode) { assert.equal(mode, 0); assert.equal(e, effect) },
    _draw(p, mode, count) {
      assert.equal(color, false)
      assert.equal(mode, 0)
      geometry.push([p.indexStart, p.indexCount, count])
    },
  }
  const part = {
    indexStart: 12, indexCount: 54, getMesh: () => mesh, getRenderingMesh: () => mesh,
    getMaterial: () => material, ready: true, effect: actual,
    _drawWrapper: { _wasPreviouslyReady: true, _wasPreviouslyUsingInstances: true },
    materialDefines: { LUMEN: true, WALL_PANES: true, CITY_COVER: true, CITY_OPAQUE: true, THIN_INSTANCES: true },
  }
  const render = (data = [part], length = data.length) => depth.seed(scene, engine, { data, length })
  return { engine, scene, material, actual, mesh, effect, part, depth, compiled, events, render, matrices, geometry }
}

test('uses only the current submitted index range, instance count, world and jittered projection', () => {
  const f = fixture(), { part, mesh, scene, depth, render } = f
  assert.equal(depth.present({ data: [part], length: 0 }), false)
  assert.equal(depth.present({ data: [part], length: 1 }), true)
  assert.equal(render([{ ...part, ready: false }, part, part], 2), true)
  mesh.thinInstanceCount = 3
  mesh.world = { origin: 90 }
  scene.projection = { jitter: -2 }
  part.indexStart = 0
  part.indexCount = 21
  assert.equal(render(), true)
  assert.equal(depth.draws, 2)
  assert.deepEqual(f.geometry, [[12, 54, 12], [0, 21, 3]])
  assert.deepEqual(f.matrices, [['world', { origin: -77 }], ['viewProjection', { jitter: 1 }],
    ['world', mesh.world], ['viewProjection', scene.projection]])
  assert.equal(f.compiled.length, 1)
  assert.deepEqual(f.compiled[0].options.attributes, ['position', 'world0', 'world1', 'world2', 'world3'])
  assert.match(f.compiled[0].source.vertexSource, /worldPos\.y-=fall\(worldPos\.xyz\);/)
  assert.doesNotMatch(f.compiled[0].source.fragmentSource, /discard|gl_FragDepth|sampler/)
  assert.deepEqual(f.events.slice(-6), ['reset', 'masked', 'unbind', 'color', 'reset', 'wipe'])
  depth.dispose()
  assert.equal(f.events.at(-1), 'dispose')
})

test('unready or unsupported walls preserve ordinary rendering and never compile a second program', () => {
  for (const invalidate of [
    f => f.part.ready = false, f => f.part.indexCount = 0,
    f => f.part._isDisposed = true, f => f.mesh.isDisposed = () => true, f => f.part.indexStart++,
    f => f.part.getRenderingMesh = () => ({}),
    f => f.part.materialDefines.isDirty = true, f => f.part.materialDefines.CITY_OPAQUE = false,
    f => f.part.materialDefines.CLIPPLANE4 = true, f => f.part.materialDefines.MOTOR_TRACTION = true,
    f => f.part.materialDefines.WALL_PANES = false, f => f.part.materialDefines.LOGARITHMICDEPTH = true,
    f => f.part._drawWrapper._wasPreviouslyReady = false,
    f => f.mesh._hasDrawObservers = () => true, f => f.mesh.thinInstanceCount = 0,
    f => f.mesh.metadata.cityEntry = {}, f => f.mesh.metadata.streetWall = false,
    f => f.mesh.visibility = 0.5, f => f.mesh.isEnabled = () => false, f => f.mesh.isVisible = false,
    f => f.mesh.isVerticesDataPresent = () => true, f => f.mesh.occlusionType = 1,
    f => f.mesh.skeleton = {}, f => f.mesh.morphTargetManager = {},
    f => f.material.zOffset = 1, f => f.material.stencil.enabled = true,
    f => f.material.disableDepthWrite = true, f => f.material.needAlphaTestingForMesh = () => true,
    f => f.material.needAlphaBlendingForMesh = () => true, f => f.material.depthFunction = 513,
    f => f.material.isReadyForSubMesh = () => { f.part.effect = { ...f.actual }; return true },
    f => f.actual.isReady = () => false, f => f.actual.fragmentSourceCode += ' discard;',
    f => f.actual.fragmentSourceCode += ' gl_FragDepth=0.;', f => f.actual.vertexSourceCode = '',
    f => f.engine.setColorWrite(false), f => f.engine.currentRenderPassId++,
    f => f.engine.useReverseDepthBuffer = true, f => f.engine.depthCullingState.depthFunc = 513,
    f => f.scene._viewHistoryIsReadOnly = true, f => f.scene.metadata = { portCapture: true },
    f => f.scene.activeCamera.cameraRigMode = 1, f => f.scene.clipPlane = {},
  ]) {
    const f = fixture()
    invalidate(f)
    assert.equal(f.render(), false, String(invalidate))
    assert.deepEqual([f.events, f.compiled, f.geometry], [[], [], []], String(invalidate))
  }
})

test('until linked, the optional program returns false for contact fallback without changing masks', () => {
  const f = fixture()
  f.effect.isReady = () => false
  assert.equal(f.render(), false)
  assert.equal(f.render(), false)
  assert.deepEqual(f.events, [])
  f.effect.isReady = () => true
  assert.equal(f.render(), true)
  assert.equal(f.compiled.length, 1)
  assert.equal(f.depth.draws, 1)
})

test('context changes and planet changes require a fresh proof and matching coefficient', () => {
  const f = fixture()
  assert.ok(f.render())
  f.actual.program = {}
  f.actual.fragmentSourceCode = 'discard;'
  assert.equal(f.render(), false)
  f.actual.fragmentSourceCode = 'void main(){}'
  try {
    goTo({ globe: true })
    assert.equal(f.render(), false)
    f.actual.program = {}
    f.actual.vertexSourceCode = worldSource()
    assert.ok(f.render())
    assert.equal(f.compiled.length, 2)
    assert.ok(f.compiled[1].source.vertexSource.includes(bend()))
    assert.equal(f.events.filter(x => x === 'dispose').length, 1)
  } finally {
    goTo()
  }
})

test('abort restores real color writes and clears the pending wall list', () => {
  const f = fixture()
  const draw = f.mesh._draw
  f.mesh._draw = () => { throw Error('interrupted') }
  assert.throws(() => f.render(), /interrupted/)
  assert.equal(f.engine.getColorWrite(), true)
  assert.deepEqual(f.events.slice(-3), ['color', 'reset', 'wipe'])
  f.mesh._draw = draw
  assert.ok(f.render())
  assert.equal(f.depth.draws, 1)
})
