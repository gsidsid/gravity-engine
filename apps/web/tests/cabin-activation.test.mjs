import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { setTimeout as wait } from 'node:timers/promises'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/') && /^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) {
      name += name === '../transmission' ? '/index.ts' : '.ts'
    }
    return next(name, context)
  },
})
const { cabin } = await import('../src/sandbox/view/sound.ts')
hooks.deregister()

function cockpit(t) {
  const original = globalThis.AudioContext
  const contexts = [], loads = []
  const param = () => ({ value: 1, setTargetAtTime(value) { this.value = value } })
  class Output {
    state = 'running'
    currentTime = 0
    sampleRate = 48000
    destination = {}
    closes = 0
    constructor() { contexts.push(this) }
    createGain() {
      const node = { gain: param(), connect: other => other, disconnect() {} }
      this.master ??= node.gain
      return node
    }
    createBiquadFilter() { return { ...this.createGain(), frequency: param(), Q: param() } }
    createDynamicsCompressor() {
      return { ...this.createGain(), threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() }
    }
    async resume() { this.state = 'running' }
    async suspend() { this.state = 'suspended' }
    async close() { this.closes++; this.state = 'closed' }
  }
  globalThis.AudioContext = Output
  // Leave the real mixer's five requests in flight until its owner closes.
  t.mock.method(globalThis, 'fetch', (url, { signal }) => {
    loads.push(signal)
    return new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true }))
  })
  const audio = cabin()
  t.after(() => {
    audio.close()
    if (original) globalThis.AudioContext = original
    else delete globalThis.AudioContext
  })
  return { audio, contexts, loads, Output }
}

test('World primes one silent mixer and controls use it through mute and recovery', async t => {
  const { audio, contexts, loads } = cockpit(t)
  audio.prime()
  audio.prime()
  audio.update(1)
  audio.reset()
  const [ctx] = contexts
  assert.equal(ctx.state, 'suspended')
  assert.equal(ctx.master.value, 0)
  assert.equal(loads.length, 5)
  assert.ok(audio.enable())
  assert.equal(ctx.state, 'running')
  assert.ok(ctx.master.value > 0)
  assert.equal(audio.toggle(), false)
  assert.equal(ctx.master.value, 0)
  await wait(120)
  assert.equal(ctx.state, 'suspended')
  assert.equal(audio.toggle(), true)
  assert.equal(ctx.state, 'running')
  assert.equal(contexts.length, 1)
  assert.equal(loads.length, 5)
})

test('an abandoned launch cancels decoding and cannot open another device', t => {
  const { audio, contexts, loads } = cockpit(t)
  audio.prime()
  audio.close()
  audio.close()
  audio.prime()
  assert.equal(audio.enable(), false)
  assert.equal(contexts.length, 1)
  assert.equal(contexts[0].closes, 1)
  assert.equal(contexts[0].state, 'closed')
  assert.ok(loads.length && loads.every(x => x.aborted))
})

test('a direct flight stays lazy and can retry an unavailable output', t => {
  const { audio, contexts, Output } = cockpit(t)
  audio.update(0.5)
  assert.equal(contexts.length, 0)
  delete globalThis.AudioContext
  assert.equal(audio.enable(), false)
  globalThis.AudioContext = Output
  assert.equal(audio.enable(), true)
  assert.equal(contexts.length, 1)
  assert.equal(contexts[0].state, 'running')
})

test('failed mixer construction closes its output and permits a fresh gesture', t => {
  const { audio, contexts, Output } = cockpit(t)
  globalThis.AudioContext = class extends Output {
    createGain() { throw Error('device interrupted') }
  }
  audio.prime()
  assert.equal(contexts[0].closes, 1)
  globalThis.AudioContext = Output
  assert.equal(audio.enable(), true)
  assert.equal(contexts.length, 2)
  assert.equal(contexts[1].state, 'running')
})
