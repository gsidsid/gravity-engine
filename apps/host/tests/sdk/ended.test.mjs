// What a pilot learns when a connection ends, with a stand-in for the socket.
//   node --test apps/host/tests/sdk/ended.test.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire, registerHooks } from 'node:module'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const sdk = new URL('../../sdk/', import.meta.url)
const ts = createRequire(new URL('channel.ts', sdk))('typescript')
const receiver = `export default async () => {}
export class Receiver {
  static foresees() { return ['stub.1'] }
  welcome() {}
  restart() {}
  receive(bytes) { this.bytes = bytes; return new Uint8Array() }
  take() { return this.bytes }
  invalidate() {}
  free() {}
}`
// Node runs the kit as it is, except for its WebAssembly.
registerHooks({
  resolve(name, context, next) {
    if (name === './pkg/gravity.js') return { url: 'stub:receiver', shortCircuit: true }
    const local = name.startsWith('./') && context.parentURL?.startsWith(sdk.href)
    return next(local ? name.replace(/\.js$/, '.ts') : name, context)
  },
  load(url, context, next) {
    if (url === 'stub:receiver') return { format: 'module', source: receiver, shortCircuit: true }
    if (!url.startsWith(sdk.href) || !url.endsWith('.ts')) return next(url, context)
    const { outputText } = ts.transpileModule(readFileSync(fileURLToPath(url), 'utf8'), {
      compilerOptions: { target: 'es2022', module: 'esnext' },
    })
    return { format: 'module', source: outputText, shortCircuit: true }
  },
})
const { Channel, Ended } = await import(new URL('channel.ts', sdk))
const wire = await import(new URL('generated/session_pb.ts', sdk))
const { create, toBinary } = createRequire(new URL('channel.ts', sdk))('@bufbuild/protobuf')

let socket
class Socket {
  static OPEN = 1
  readyState = 0
  bufferedAmount = 0
  sent = 0
  count = 0n
  constructor() {
    socket = this
  }
  send() {
    this.sent++
  }
  close() {
    if (this.readyState < 2) this.readyState = 2
  }
  open() {
    this.readyState = 1
    this.onopen()
  }
  say(body, session = 's') {
    const packet = { major: 1, universe: 'u', domain: 'd', session, sequence: ++this.count, body }
    this.onmessage({ data: toBinary(wire.PacketSchema, create(wire.PacketSchema, packet)) })
  }
  frame(atUs) {
    this.say({ case: 'frame', value: create(wire.FrameSchema, { atUs }) })
  }
  end(reason) {
    this.readyState = 3
    this.onclose({ code: 1008, reason, wasClean: true })
  }
}
globalThis.WebSocket = Socket
const endpoint = { universe: 'u', domain: 'd', url: 'ws://x', rules: 'r', content: 'c', features: [] }
const soon = () => new Promise((done) => setTimeout(done))
async function start() {
  const opening = Channel.open(endpoint, 'grant')
  opening.catch(() => {})
  await soon()
  socket.open()
  return opening
}
async function join() {
  const opening = start()
  await soon()
  socket.say({ case: 'welcome', value: create(wire.WelcomeSchema, { content: 'c', rules: 'r', hz: 60 }) })
  socket.frame(1n)
  return opening
}
/** What each way to wait reports. */
async function reports(link, act) {
  const seen = []
  link.onClose((e) => seen.push(e))
  const waits = [link.until(() => false), link.lookup('a')]
  for (const wait of waits) wait.catch((e) => seen.push(e))
  act()
  await soon()
  assert.equal(seen.length, 3, 'a listener, a wait and a command hear of it')
  assert.ok(seen.every((e) => e === seen[0]))
  assert.throws(() => link.cut, seen[0])
  link.onClose((late) => seen.push(late))
  await soon()
  assert.equal(seen.length, 4, 'a listener that comes late hears of it too')
  assert.equal(seen[3], seen[0])
  return seen[0]
}

/** The words of crates/transport/src/server/end.rs, and what a pilot reads for each. */
const known = {
  refused: 'the server refused the connection',
  bad_grant: 'the grant is invalid or has expired',
  incompatible: 'this client does not match the server',
  malformed: 'the server could not read a message',
  slow: 'the client fell too far behind',
  flood: 'the client sent too many messages',
  busy: 'the server is too busy',
  late: 'the server took too long to answer',
  replaced: 'the same pilot joined again',
  moved: 'the ship entered a region that this client cannot follow',
  stopping: 'the server is stopping',
  internal: 'the server had a fault',
}
for (const [reason, sentence] of Object.entries(known))
  test(`the server closes with ${reason}`, async () => {
    const link = await join()
    const error = await reports(link, () => socket.end(reason))
    assert.ok(error instanceof Ended && error instanceof Error)
    assert.equal(error.reason, reason)
    assert.equal(error.message, `connection closed: ${sentence}`)
  })

const strange = ['', 'Slow', 'slow ', 'toString', '__proto__', 'constructor', '<b>hi</b>', 'x'.repeat(123)]
for (const reason of strange)
  test(`the server closes with "${reason.slice(0, 12)}", which is no known word`, async () => {
    const error = await reports(await join(), () => socket.end(reason))
    assert.ok(!(error instanceof Ended))
    assert.equal(error.message, 'connection closed')
  })

test('a message before the close frame counts, and the first reason stays', async () => {
  for (const [text, reason] of [
    ['SESSION_REPLACED', 'replaced'],
    ['MALFORMED', 'malformed'],
  ]) {
    const link = await join()
    const error = await reports(link, () => {
      socket.say({ case: 'error', value: text })
      socket.end('internal')
    })
    assert.equal(error.reason, reason)
  }
  const error = await reports(await join(), () => socket.say({ case: 'error', value: '<b>hi</b>' }))
  assert.equal(error.message, 'connection closed')
})

test('a join that is turned down says why', async () => {
  for (const [text, reason] of [
    ['INVALID_GRANT', 'bad_grant'],
    ['INCOMPATIBLE', 'incompatible'],
  ]) {
    const opening = start()
    await soon()
    socket.say({ case: 'error', value: text })
    socket.end('refused')
    await assert.rejects(opening, (e) => e instanceof Ended && e.reason === reason)
  }
  const opening = start()
  await soon()
  socket.end('refused')
  await assert.rejects(opening, (e) => e.reason === 'refused')
})

test('a close by the app is not a reason of the server', async () => {
  const link = await join()
  const error = await reports(link, () => {
    link.close()
    socket.end('stopping')
  })
  assert.ok(!(error instanceof Ended))
  assert.equal(error.message, 'closed by client')
})

test('frames that arrive while the socket closes are delivered and do not hide the reason', async () => {
  const link = await join()
  const times = []
  link.observe((cut) => {
    times.push(cut.frame.atUs)
    link.sample(create(wire.SampleSchema, {})) // Fails now, as in an app that steers on each frame.
  })
  const sent = socket.sent
  const error = await reports(link, () => {
    socket.readyState = 2
    socket.frame(2n)
    socket.frame(3n)
    socket.end('slow')
  })
  assert.deepEqual(times, [2n, 3n])
  assert.equal(socket.sent, sent + 1, 'only the lookup, sent before the close')
  assert.equal(error.reason, 'slow')
})

test('a broken message on an open socket still ends the session', async () => {
  const error = await reports(await join(), () => socket.say({ case: 'frame', value: {} }, 'other'))
  assert.equal(error.message, 'wrong session')
  assert.ok(!(error instanceof Ended))
})
