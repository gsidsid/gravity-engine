import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { auditBundles, bundleControls, enableBundles } from '../scripts/bundle-controls.mjs'

test('bundle trials leave application argument buffers alone and avoid implicit indirect ranges', () => {
  let automatic = 0
  const external = {}
  class Context {
    set useInstancing(value) { if (value) automatic++ }
    _externalIndirectDrawBuffer = external
  }
  const engine = { createDrawContext: () => new Context(), compatibilityMode: true }
  enableBundles(engine)
  const draw = engine.createDrawContext()
  draw.useInstancing = true
  assert.equal(engine.compatibilityMode, false)
  assert.equal(draw.useInstancing, true)
  assert.equal(automatic, 0)
  assert.equal(draw._externalIndirectDrawBuffer, external)
})

test('audit checks issued and replayed bindings, range and execution order even with two draws of one mesh', t => {
  class Pass { executeBundles() {} }
  const previous = globalThis.GPURenderPassEncoder
  globalThis.GPURenderPassEncoder = Pass
  t.after(() => {
    if (previous) globalThis.GPURenderPassEncoder = previous
    else delete globalThis.GPURenderPassEncoder
  })
  let pipeline = {}, vertex = { effectiveBuffer: { underlyingResource: {} }, byteOffset: 16 }
  const index = {}, groups = [{}], pass = new Pass(), stats = {}, commands = []
  const engine = {
    _device: { createRenderBundleEncoder: () => ({
      setPipeline() {}, setBindGroup() {}, setIndexBuffer() {}, setVertexBuffer() {},
      drawIndexed() {}, drawIndexedIndirect() {}, finish: () => ({}),
    }) },
    _bundleList: { addBundle(b) { commands.push(b) } },
    asynchronousPipelineCreation: true, _drawsMayWait: true, _pipelineWaitOwner: {}, frameId: 5,
    _omitDraw(owner, current) { if (!current) owner._pipelinePendingFrameId = this.frameId },
    _currentDrawContext: { bindGroups: groups },
    _currentIndexBuffer: { underlyingResource: index },
    _cacheRenderPipeline: {
      getRenderPipeline: () => pipeline, tryGetRenderPipeline() {}, vertexBuffers: [vertex],
    },
    onEndFrameObservable: { add(f) { this.finish = f } },
    _draw(_, mode, first, count, instances) {
      if (mode === 'skip') return
      if (mode === 'pending') return this._omitDraw(this._pipelineWaitOwner, this._cacheRenderPipeline.tryGetRenderPipeline())
      const active = this._cacheRenderPipeline.getRenderPipeline()
      if (mode === 'held') return this._omitDraw(this._pipelineWaitOwner, active)
      if (mode === 'new') {
        const encoder = this._device.createRenderBundleEncoder()
        encoder.setPipeline(active)
        encoder.setIndexBuffer(index, 'uint16', 0)
        encoder.setVertexBuffer(0, vertex.effectiveBuffer.underlyingResource, vertex.byteOffset)
        encoder.setBindGroup(0, groups[0])
        encoder.drawIndexed(count, instances, first, 0, 0)
        this.bundle = encoder.finish()
      }
      this._bundleList.addBundle(this.bundle)
    },
  }
  auditBundles(engine, stats)
  const submit = () => engine._draw(0, 'replay', 600, 300, 4)
  assert.throws(() => engine._draw(0, 'skip'), /missing or duplicate command/)
  assert.throws(() => engine._draw(0, 'held'), /unexplained omission/)
  engine._draw(0, 'pending')
  engine._draw(0, 'held')
  assert.equal(stats.missed, 2)
  assert.equal(stats.held, 1)
  engine._draw(0, 'new', 0, 600, 20)
  engine._draw(0, 'new', 600, 300, 4)
  submit()
  assert.throws(() => engine.onEndFrameObservable.finish(), /unexecuted/)
  pass.executeBundles(commands.splice(0))
  engine.onEndFrameObservable.finish()
  assert.equal(stats.checked, 3)
  assert.equal(stats.executed, 3)
  assert.equal(stats.ranged, 2)
  assert.throws(() => engine._draw(0, 'replay', 0, 600, 20), /draw range/)
  vertex.byteOffset = 32
  assert.throws(submit, /vertex binding/)
  vertex.byteOffset = 16
  groups[0] = {}
  assert.throws(submit, /bind groups/)
  pipeline = {}
  assert.throws(submit, /pipeline/)
})

test('timing and audit are separate builds and a missing hook is a hard failure', () => {
  const id = '/src/gpu/device.ts', source = readFileSync(new URL('..' + id, import.meta.url), 'utf8')
  for (const mode of ['audit', 'replay']) {
    const plugin = bundleControls(mode)
    const code = plugin.transform(source, id)
    assert.equal(code.includes('WebGPU bundle mismatch'), mode === 'audit')
    assert.ok(code.includes('engine.compatibilityMode = false'))
    assert.equal(plugin.transform(source, '/src/other.ts'), undefined)
    assert.throws(() => plugin.transform('', id))
    assert.throws(() => plugin.generateBundle({}, {}))
    plugin.generateBundle({}, { fixture: { code } })
  }
})
