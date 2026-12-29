// node tests/webgpu-compiler.test.mjs --gpu
import test from 'node:test'
import assert from 'node:assert/strict'
import { MaterialCompiler, prepareMaterials } from '../src/gpu/shader.ts'
import { withGPUPage } from './gpu-fixture.mjs'

function setup(t) {
  const sent = []
  const worker = {
    postMessage(job) { sent.push(job) },
    finish(id, response) { this.onmessage({ data: { id, ...response } }) },
    terminate() { this.stopped = true },
  }
  const compiler = new MaterialCompiler(worker)
  t.after(() => compiler.close(Error('end of test')))
  worker.onmessage({ data: { ready: true } })
  return { worker, compiler, sent }
}

test('only identical in-flight stages share a translation and results are matched by request', async t => {
  const { worker, compiler, sent } = setup(t)
  await compiler.ready
  const first = compiler.translate('shader', 'vertex')
  const duplicate = compiler.translate('shader', 'vertex')
  const other = compiler.translate('shader', 'fragment')
  const variant = compiler.translate('#define CRAGS\nshader', 'fragment')
  assert.equal(duplicate, first)
  assert.equal(sent.length, 3)
  worker.finish(sent[2].id, { code: 'crags' })
  worker.finish(sent[0].id, { code: 'vertices' })
  worker.finish(sent[1].id, { code: 'smooth' })
  assert.deepEqual(await Promise.all([first, duplicate, other, variant]), ['vertices', 'vertices', 'smooth', 'crags'])
  const next = compiler.translate('shader', 'vertex')
  assert.equal(sent.length, 4)
  worker.finish(sent[3].id, { code: 'fresh vertices' })
  assert.equal(await next, 'fresh vertices')
})

test('failure permits retry, while termination rejects pending and future work including late replies', async t => {
  const { worker, compiler, sent } = setup(t)
  const rejected = compiler.translate('source', 'compute')
  worker.finish(sent[0].id, { error: 'bad source' })
  await assert.rejects(rejected, /bad source/)
  const old = compiler.translate('source', 'compute')
  const fresh = setup(t)
  const next = fresh.compiler.translate('source', 'compute')
  compiler.close(Error('lost device'))
  worker.finish(sent[1].id, { code: 'old device' })
  fresh.worker.finish(fresh.sent[0].id, { code: 'new device' })
  await assert.rejects(old, /lost device/)
  await assert.rejects(compiler.translate('source', 'compute'), /lost device/)
  assert.equal(worker.stopped, true)
  assert.equal(await next, 'new device')
})

test('a failed worker wakes every waiter and releases both WASM heaps', async t => {
  const { worker, compiler } = setup(t)
  const pending = [compiler.translate('a', 'vertex'), compiler.translate('b', 'fragment')]
  worker.onerror({ message: 'material thread failed' })
  await Promise.all(pending.map(p => assert.rejects(p, /material thread failed/)))
  assert.equal(worker.stopped, true)
})

test('startup failure rejects early requests before any shader can be sent', async () => {
  const worker = { terminate() { this.stopped = true }, postMessage() { assert.fail('worker is still starting') } }
  const compiler = new MaterialCompiler(worker)
  const early = compiler.translate('pending', 'vertex')
  worker.onmessage({ data: { failed: 'WASM missing' } })
  await assert.rejects(compiler.ready, /WASM missing/)
  await assert.rejects(early, /WASM missing/)
  assert.equal(worker.stopped, true)
})

test('a startup device loss preserves the driver reason and terminates the worker once', async t => {
  const original = globalThis.Worker
  let dispose, terminations = 0
  globalThis.Worker = class { terminate() { terminations++ } }
  t.after(() => {
    if (original === undefined) delete globalThis.Worker
    else globalThis.Worker = original
  })
  const loss = Promise.withResolvers()
  const engine = { _device: { lost: loss.promise }, onDisposeObservable: { addOnce(fn) { dispose = fn } } }
  const pending = prepareMaterials(engine)
  loss.resolve({ reason: 'unknown', message: 'GPU process exited' })
  await assert.rejects(pending, /WebGPU device lost .*unknown.*GPU process exited/)
  dispose()
  assert.equal(terminations, 1)
})

if (process.argv.includes('--gpu'))
  test('one worker serves the flight device, preserves MRT sources and outputs, and skips superseded or retired contexts', async () => {
    const report = await withGPUPage(async page => {
      const workers = page.workers()
      assert.equal(workers.length, 1)
      assert.equal(await workers[0].evaluate(() => typeof self.glslang + '/' + typeof self.twgsl), 'function/function')
      await page.evaluate(async () => {
        const { prepareMaterials } = await import('/src/gpu/shader.ts')
        await prepareMaterials(window.fixture.engine)
      })
      assert.equal(page.workers().length, 1)
      return page.evaluate(async () => {
        const { engine, fragment } = window.fixture
        const source = `
          precision highp float;
          varying vec2 vUV;
          uniform float amount;
          layout(location=0) out vec4 emission;
          layout(location=1) out vec4 lumenNormal;
          void main() {
            emission = vec4(amount,1.,0.,1.);
            #ifdef BLUE
              lumenNormal = vec4(0.,0.,1.,amount);
            #else
              lumenNormal = vec4(1.,0.,0.,amount);
            #endif
          }`
        const stages = await Promise.all([[], ['#define BLUE']].map(defines =>
          fragment({ source, defines, uniforms: ['amount'], outputs: ['rgba8unorm', 'rgba8unorm'] })))
        const pixels = []
        for (const stage of stages) {
          const glsl = stage.effect.fragmentSourceCode
          if (!glsl.includes('lumenNormal') || !glsl.includes('void main')) throw Error('Missing original MRT shader')
          stage.draw(effect => effect.setFloat('amount', .4))
          pixels.push([...await stage.read(0)], [...await stage.read(1)])
          stage.dispose()
        }
        const context = language => engine.createPipelineContext(engine._getShaderProcessingContext(language, false))
        const submitted = []
        const prepare = (ctx, label, vertex, fragment) => engine._preparePipelineContextAsync(
          ctx, vertex, fragment, true, vertex, fragment, null, null, null, label, () => submitted.push(label))
        const vertex = '#version 450\nvoid main(){gl_Position=vec4(0.,0.,0.,1.);}'
        const fs = '#version 450\nlayout(location=0) out vec4 result;void main(){result=vec4(0.);}'
        const current = context(0), retired = context(0), wgsl = context(1)
        const old = prepare(current, 'old', vertex, fs)
        const latest = prepare(current, 'latest', vertex, fs.replace('vec4(0.)', 'vec4(1.)'))
        const disposed = prepare(retired, 'disposed', vertex, fs)
        retired.dispose()
        const premature = current.isReady
        const native = prepare(wgsl, 'native',
          '@vertex fn main() -> @builtin(position) vec4f { return vec4f(0.,0.,0.,1.); }',
          '@fragment fn main() -> @location(0) vec4f { return vec4f(0.); }')
        await Promise.all([old, latest, disposed, native])
        const ready = current.isReady && wgsl.isReady && current.sources.fragment.includes('vec4(1.)')
        current.dispose()
        wgsl.dispose()
        return { pixels, submitted, premature, ready, windowCompiler: !!(window.glslang || window.twgsl) }
      })
    })
    assert.deepEqual(report.pixels, [
      [102, 255, 0, 255], [255, 0, 0, 102], [102, 255, 0, 255], [0, 0, 255, 102],
    ])
    assert.deepEqual(report.submitted, ['native', 'latest'])
    assert.equal(report.premature, false)
    assert.equal(report.ready, true)
    assert.equal(report.windowCompiler, false)
  })
