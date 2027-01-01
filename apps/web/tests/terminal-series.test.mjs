import assert from 'node:assert/strict'
import test from 'node:test'
import { Matrix } from '@babylonjs/core/Maths/math.vector.js'
import { terminal } from './terminal-fixture.mjs'

// Real per-pass effects, material writes, meshes and worlds. Record the
// WebGPU calls at the boundary where a native draw hands off to the series.
function fixture(t) {
  const { scene, material, wall } = terminal(t)
  const series = material.series
  const draws = [], bindings = []
  const pass = {
    setBindGroup(i, group) { bindings[i] = group },
    setIndexBuffer(buffer) { this.index = buffer },
    setVertexBuffer(i, buffer, offset) { this.vertex = [i, buffer, offset] },
    drawIndexed(count, instances, first = 0) {
      draws.push({ world: bindings[1].world.asArray().slice(), paint: bindings[0],
        count, instances, first, index: this.index, vertex: this.vertex })
    },
  }
  const engine = {
    _currentRenderPass: pass,
    _drawCalls: { current: 0 },
    _reportDrawCall() { this._drawCalls.current++ },
    _cacheRenderPipeline: { vertexBuffers: [] },
  }
  function panel(x, scale = 1) {
    const p = wall()
    p.mesh.position.x = x
    p.mesh.scaling.y = scale
    p.mesh.computeWorldMatrix(true)
    assert.ok(p.check())
    p.part._drawWrapper.drawContext = { reset() {}, dispose() {} }
    return p
  }
  function direct(p, view, level) {
    return series.draw(p.mesh, p.part, engine, view, level)
  }
  function native(p) {
    const calls = engine._drawCalls.current
    const [world] = p.bind().get('world')
    const context = engine._currentDrawContext = p.part._drawWrapper.drawContext
    const paint = { source: world.m[12] }
    context.bindGroups = [paint, { world: world.clone() }]
    context.bindGroups.forEach((group, i) => pass.setBindGroup(i, group))
    engine._cacheRenderPipeline.vertexBuffers = [p.mesh.getVertexBuffer('position')]
    engine._reportDrawCall()
    series.start(p.mesh, p.part, engine, calls)
  }
  function submit(p) {
    const accelerated = direct(p)
    if (!accelerated) native(p)
    return accelerated
  }
  return { scene, engine, panel, direct, native, submit, series, draws, pass }
}

test('returning to either chart binds its own uniforms in the original opaque order', t => {
  const { panel, draws, submit, engine } = fixture(t)
  const a = panel(-9), b = panel(7), left = panel(-9), right = panel(7)
  assert.equal(submit(a), false)
  assert.equal(submit(b), false)
  for (const p of [left, left, right, left, b, right, a]) {
    assert.equal(submit(p), true)
    assert.deepEqual(draws.at(-1).world, p.mesh.getWorldMatrix().asArray())
    assert.equal(draws.at(-1).paint.source, p.mesh.position.x)
  }
  assert.equal(engine._drawCalls.current, 9)
})

test('a split camera stream keeps its own buffers and counts when the chart changes', t => {
  const { panel, submit, direct, draws, engine } = fixture(t)
  const a = panel(3), b = panel(1), c = panel(3)
  submit(a)
  submit(b)
  const channel = { effectiveBuffer: { underlyingResource: 'camera' },
    effectiveByteOffset: 48, effectiveByteStride: 12, hashCode: c.mesh.getVertexBuffer('position').hashCode }
  const view = { base: 3, total: 12, override: { position: channel } }
  const level = { count: 6, buffer: { underlyingResource: 'near' } }
  c.part.indexStart = 3
  assert.equal(direct(c, view, level), true)
  assert.deepEqual(draws.map(d => [d.count, d.instances, d.first]), [[3, 12, 0], [6, 1, 3]])
  for (const d of draws) {
    assert.equal(d.paint.source, 3)
    assert.deepEqual(d.vertex, [0, 'camera', 48])
    assert.equal(d.index, 'near')
  }
  assert.equal(engine._drawCalls.current, 4)
})

test('a third chart displaces the oldest and in-place motion cannot move a recorded binding', t => {
  const { panel, submit, draws } = fixture(t)
  const a = panel(1), b = panel(2), c = panel(3)
  submit(a)
  submit(b)
  a.mesh.position.x = 3
  a.mesh.computeWorldMatrix(true)
  assert.equal(submit(c), false)
  assert.equal(submit(b), true)
  assert.equal(submit(panel(1)), false)
  assert.equal(submit(panel(3)), true)
  assert.deepEqual(draws.map(d => d.paint.source), [2, 3])
})

test('intervening draws, view changes and invalidated contexts require a fresh binding', t => {
  const { panel, submit, direct, engine, series, pass, scene } = fixture(t)
  for (const change of [
    () => engine._reportDrawCall(),
    () => scene.setTransformMatrix(Matrix.Translation(1, 2, 3), Matrix.Identity()),
    (_, b) => { b.mesh.position.x += 1; b.mesh.computeWorldMatrix(true) },
    () => { engine._currentRenderPass = { ...pass } },
    a => { a.part._drawWrapper.drawContext.bindGroups = undefined },
    (_, b) => { b.part._drawWrapper.drawContext.bindGroups = undefined },
    (_, b) => { b.part._drawWrapper.drawContext = { reset() {}, dispose() {} } },
    (_, __, c) => { c.mesh.metadata = { cityEntry: { share: .2 } } },
    (_, __, c) => { c.mesh.metadata = { daylight: {} } },
    (_, __, c) => { c.part.effect.ready = false },
    () => scene.onAfterRenderObservable.notifyObservers(scene),
    () => series.clear(),
  ]) {
    series.clear()
    const a = panel(-8), b = panel(-4), c = panel(-8)
    assert.equal(submit(a), false)
    assert.equal(submit(b), false)
    change(a, b, c)
    assert.equal(direct(c), false)
    c.part.effect.ready = true
  }
})

test('a reflected chart and a failed native draw never establish a reusable pair', t => {
  const { panel, submit, direct, series, engine } = fixture(t)
  const a = panel(12), reflected = panel(6, -1), b = panel(6)
  submit(a)
  assert.equal(submit(reflected), false)
  assert.equal(submit(a), false)
  assert.equal(direct(b), false)
  series.start(b.mesh, b.part, engine, engine._drawCalls.current)
  assert.equal(direct(a), false)
})

test('repeated rebasing warms both charts afresh on every camera pass', t => {
  const { panel, scene, submit, draws } = fixture(t)
  const a = panel(0), b = panel(1)
  for (let frame = 0; frame < 120; frame++) {
    scene.incrementRenderId()
    scene.setTransformMatrix(Matrix.Translation(0, 0, frame), Matrix.Identity())
    a.mesh.position.x = frame * .125
    b.mesh.position.x = frame * .125 + 3
    a.mesh.computeWorldMatrix(true)
    b.mesh.computeWorldMatrix(true)
    assert.equal(submit(a), false)
    assert.equal(submit(b), false)
    for (const p of [a, b, a]) {
      assert.equal(submit(p), true)
      assert.deepEqual(draws.at(-1).world, p.mesh.getWorldMatrix().asArray())
    }
    scene.onAfterRenderObservable.notifyObservers(scene)
  }
})
