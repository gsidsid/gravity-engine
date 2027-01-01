import assert from 'node:assert/strict'
import { getEventListeners } from 'node:events'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { raySynapse } from '../scripts/raysynapse.ts'

// Load the exact three modules served by Vite. Instantiate the pinned Wasm
// and exercise the real renderer, options, canvas ownership and teardown.
const dist = new URL('.', import.meta.resolve('raysynapse/dist/renderer.js'))
const plugin = raySynapse()
const port = registerHooks({
  load(url, context, next) {
    if (url.startsWith(dist.href)) {
      const source = plugin.load(fileURLToPath(url))
      if (source) return { format: 'module', source, shortCircuit: true }
    }
    return next(url, context)
  },
})
const { createRenderer } = await import('raysynapse/dist/renderer.js')
const { Native } = await import('raysynapse/dist/native.js')
await import('raysynapse/dist/raysynapse.js')
port.deregister()

class Canvas {
  width = 800
  height = 450
}

function fixture(t) {
  const globals = {
    document: new EventTarget(), window: new EventTarget(), HTMLCanvasElement: Canvas, cancelAnimationFrame() {},
  }
  for (const [name, value] of Object.entries(globals)) {
    const prior = Object.getOwnPropertyDescriptor(globalThis, name)
    t.after(() => prior ? Object.defineProperty(globalThis, name, prior) : delete globalThis[name])
    Object.defineProperty(globalThis, name, { configurable: true, value })
  }
  t.mock.method(globalThis, 'fetch', async url => {
    assert.ok(String(url).startsWith(dist.href))
    return String(url).endsWith('.wasm')
      ? new Response(readFileSync(new URL(url)), { headers: { 'content-type': 'application/wasm' } })
      : new Response('{}')
  })
  const { instantiate } = WebAssembly
  const imports = []
  t.mock.method(WebAssembly, 'instantiate', (code, modules) => {
    imports.push(modules.env)
    return instantiate(code, modules)
  })
  const stage = { preparing: false, fail: false }
  const run = Native.prototype.run
  // No GPU in these tests. Run the generated device imports in place
  // of pipeline creation and leave the rest of the SDK lifecycle intact.
  t.mock.method(Native.prototype, 'shaders', async () => {})
  t.mock.method(Native.prototype, 'run', function (name, ...args) {
    if (name === 'prepare') {
      imports.at(-1).engine_gpu_brief()
      imports.at(-1).engine_gpu_watch()
      if (stage.fail) throw Error('pipeline creation failed')
      return
    }
    if (name === 'preparing') return stage.preparing
    if (name === 'adopt' || name === 'select') return
    return run.call(this, name, ...args)
  })

  const lost = Promise.withResolvers()
  const listen = t.mock.fn(fn => lost.promise.then(fn))
  const device = Object.assign(new EventTarget(), {
    limits: { maxTextureDimension2D: 8192 },
    lost: { then: listen },
    queue: { onSubmittedWorkDone: () => Promise.resolve() },
    destroy: t.mock.fn(),
    createRenderPipelineAsync() {}, createComputePipelineAsync() {}, popErrorScope() {},
  })
  const host = t.mock.fn()
  device.addEventListener('uncapturederror', host)
  const errors = []
  const mount = (canvas = new Canvas(), signal) => createRenderer({
    canvas, gravity: { device, support: { quality: 'low' } }, quality: 'low', sky: null,
    resize: 'manual', signal, onError: error => errors.push(error),
  })
  const invalid = message => device.dispatchEvent(Object.assign(new Event('uncapturederror'), { error: { message } }))
  const listeners = () => getEventListeners(device, 'uncapturederror')
  return { device, host, listen, lost, imports, stage, errors, mount, invalid, listeners }
}

test('disposing a renderer detaches immediately and preserves a shared device across remounts', async t => {
  const { device, host, listen, imports, errors, mount, invalid, listeners } = fixture(t)
  const canvas = new Canvas(), signal = new AbortController().signal
  const before = { ...device }
  const first = await mount(canvas, signal)
  await first.ready
  first.resize(2400, 1350)
  assert.equal(canvas.width, 2400)
  assert.equal(canvas.height, 1350)
  assert.deepEqual({ ...device }, before)
  assert.equal(listeners().length, 2)
  invalid('late shader')
  assert.equal(errors.length, 1)
  assert.equal(errors[0].code, 'internal')
  assert.deepEqual(first._inside.native.memory.gravityWatch.errors, ['late shader'])
  assert.ok(imports[0].engine_gpu_error())
  assert.equal(imports[0].engine_gpu_error(), 0)
  const submitted = Promise.withResolvers()
  device.queue.onSubmittedWorkDone = () => submitted.promise
  const done = first.dispose()
  assert.equal(first.dispose(), done)
  assert.deepEqual(listeners(), [host])
  assert.deepEqual(getEventListeners(signal, 'abort'), [])
  invalid('while draining')
  const replacement = mount(canvas)
  submitted.resolve()
  await done
  const second = await replacement
  await second.ready
  assert.equal(errors.length, 1)
  assert.equal(imports[1].engine_gpu_error(), 0)
  invalid('new shader')
  assert.equal(errors.length, 2)
  assert.equal(host.mock.callCount(), 3)
  await second.dispose()
  assert.equal(listen.mock.callCount(), 1)
  assert.deepEqual(listeners(), [host])
  assert.equal(device.destroy.mock.callCount(), 0)
})

test('aborted and failed starts leave device loss delivery to the current renderers', async t => {
  const { device, host, listen, lost, stage, errors, imports, mount, listeners } = fixture(t)
  const signal = new AbortController()
  stage.fail = true
  await assert.rejects(mount(new Canvas(), signal.signal), /pipeline creation failed/)
  assert.deepEqual(getEventListeners(signal.signal, 'abort'), [])
  assert.deepEqual(listeners(), [host])
  stage.fail = false
  const aborted = await mount(new Canvas(), signal.signal)
  signal.abort()
  assert.equal(aborted.disposed, true)
  await aborted.dispose()
  const active = await mount()
  stage.preparing = true
  const preparing = await mount()
  assert.equal(listen.mock.callCount(), 1)
  assert.equal(listeners().length, 3)
  lost.resolve({ reason: 'unknown', message: 'reset' })
  await assert.rejects(preparing.ready, { code: 'device-lost' })
  assert.deepEqual(errors.map(error => error.code), ['device-lost', 'device-lost'])
  assert.equal(aborted._inside.native.memory.gravityWatch.lost, null)
  assert.deepEqual(active._inside.native.memory.gravityWatch.lost, ['unknown', 'reset'])
  assert.ok(imports[2].engine_gpu_lost(1))
  await Promise.all([active.dispose(), preparing.dispose()])
  assert.deepEqual(listeners(), [host])
  assert.equal(device.destroy.mock.callCount(), 0)
})
