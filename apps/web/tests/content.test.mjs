import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { compile, definition } from '../scripts/pack.mjs'
import { NodeIO } from '@gltf-transform/core'
import fixture from '../content/relay.json' with { type: 'json' }
import { createSession } from '../src/session.ts'

test('old definitions migrate, invalid units, dimensions and stale connectors fail', () => {
  const { arraySegments, ...other } = fixture
  assert.deepEqual(definition({ ...other, schema: 0, panelCount: arraySegments }), fixture)
  for (const change of [
    { schema: 9 },
    { unit: 'cm' },
    { arraySegments: 7 },
    { sockets: [] },
    { sockets: [...fixture.sockets, ...fixture.sockets] },
    { sockets: [{ id: 'missing', position: [0, 0, 0] }] },
    { url: 'http://invalid' },
  ]) {
    assert.throws(() => definition({ ...fixture, ...change }))
  }
})

test('the public GLB is reproducible, color changes preserve connector geometry', async () => {
  const reference = await compile(fixture)
  const modified = await compile({ ...fixture, palette: { ...fixture.palette, foil: [0, 1, 1] } })
  assert.deepEqual(reference.bytes, new Uint8Array(readFileSync('public/relay.glb')))
  assert.notDeepEqual(reference.bytes, modified.bytes)
  const doc = await new NodeIO().readBinary(modified.bytes)
  const socket = doc
    .getRoot()
    .listNodes()
    .find((n) => n.getName() === 'socket.' + fixture.instance.connector)
  assert.deepEqual(socket.getTranslation(), fixture.sockets[0].position)
})

test('cancel superseded branches, reject stale responses, coalesce seeks and recover', () => {
  const workers = []
  const frames = []
  const messages = []
  const old = globalThis.Worker
  globalThis.Worker = class {
    sent = []
    constructor() {
      workers.push(this)
    }
    postMessage(msg) {
      this.sent.push(msg)
    }
    terminate() {
      this.closed = true
    }
    reply(patch = {}) {
      this.onmessage({ data: { ...this.sent.at(-1), period_us: '10000', ...patch } })
    }
  }
  try {
    const s = createSession(
      (frame) => frames.push(frame),
      (m) => messages.push(m),
    )
    const plan = { altitude_m: 230000, eccentricity: 0.3 }
    s.configure(plan)
    s.configure({ ...plan, eccentricity: 0.35 })
    const [old, active] = workers
    assert(old.closed)
    old.reply()
    old.onerror()
    active.reply({ generation: 1 })
    active.reply({ revision: 'stale' })
    active.reply({ request: 17 })
    assert.equal(frames.length, 0)
    active.reply()
    assert.equal(frames.length, 1)
    for (const n of [1, 2, 3]) s.seek(n)
    assert.equal(active.sent.length, 2)
    active.reply()
    assert.equal(active.sent.length, 3)
    active.reply()
    assert.equal(frames.at(-1).at_us, '3')
    assert.equal(frames.length, 2)
    active.onerror()
    assert.equal(messages.at(-1), 'Worker unavailable')
    s.configure(plan)
    workers[2].reply()
    assert.equal(messages.at(-1), '')
    s.seek(7)
    const count = frames.length
    s.dispose()
    workers[2].reply()
    workers[2].onmessageerror()
    s.configure(plan)
    assert.equal(frames.length, count)
    assert.equal(messages.at(-1), '')
    assert.equal(workers.length, 3)
    assert(workers.every((w) => w.closed))
  } finally {
    globalThis.Worker = old
  }
})
