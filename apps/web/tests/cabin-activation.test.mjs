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

function idleTurns(t) {
  const turns = new Set()
  const schedule = fn => { turns.add(fn); return fn }
  for (const [key, value] of Object.entries({
    requestIdleCallback: schedule,
    cancelIdleCallback: fn => turns.delete(fn),
  })) {
    const before = Object.getOwnPropertyDescriptor(globalThis, key)
    Object.defineProperty(globalThis, key, { value, configurable: true })
    t.after(() => {
      if (before) Object.defineProperty(globalThis, key, before)
      else delete globalThis[key]
    })
  }
  return {
    turns,
    run() {
      for (const job of turns) job()
      turns.clear()
    },
  }
}

test('a direct launch uses one suspended output during idle time and plays only on input', t => {
  const { audio, contexts, loads } = cockpit(t), idle = idleTurns(t)
  const lifetime = new AbortController()
  audio.prepare(lifetime.signal, () => true)
  assert.equal(contexts.length, 0)
  idle.run()
  const [ctx] = contexts
  assert.equal(ctx.state, 'suspended')
  assert.equal(ctx.master.value, 0)
  assert.equal(loads.length, 5)
  audio.prepare(lifetime.signal, () => true)
  assert.equal(idle.turns.size, 0)
  assert.ok(audio.enable())
  assert.equal(contexts.length, 1)
  assert.equal(ctx.state, 'running')
  assert.ok(ctx.master.value > 0)
})

test('a closed cover, an abandoned flight or an earlier gesture retires direct preparation', t => {
  const { audio, contexts } = cockpit(t), idle = idleTurns(t)
  const lifetime = new AbortController()
  audio.prepare(lifetime.signal, () => false)
  idle.run()
  assert.equal(contexts.length, 0)
  audio.prepare(lifetime.signal, () => true)
  lifetime.abort()
  assert.equal(idle.turns.size, 0)
  audio.prepare(new AbortController().signal, () => true)
  assert.ok(audio.enable())
  idle.run()
  assert.equal(contexts.length, 1)
  assert.equal(contexts[0].state, 'running')
})

test('a denied silent suspension is closed and retried by the pilot', async t => {
  const { audio, contexts, Output } = cockpit(t), idle = idleTurns(t)
  globalThis.AudioContext = class extends Output {
    async suspend() { throw Error('gesture required') }
  }
  audio.prepare(new AbortController().signal, () => true)
  idle.run()
  await Promise.resolve()
  assert.equal(contexts[0].closes, 1)
  assert.ok(audio.enable())
  assert.equal(contexts.length, 2)
  assert.equal(contexts[1].state, 'running')
})
