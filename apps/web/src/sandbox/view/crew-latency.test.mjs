import assert from 'node:assert/strict'
import test from 'node:test'
import { Worker as Thread } from 'node:worker_threads'
import { quads } from '../land/tile.ts'
import { initialSurvey, launchContact, launchParameters } from '../simulation/launch.ts'
import { worldFor } from '../simulation/worlds.ts'
import { crew } from './crew.ts'

// Real landscape workers and release WASM. Only the clock used to expire
// flight preferences is controlled. There is no CPU timing cutoff.
const bridge = new URL('data:text/javascript,' + encodeURIComponent(`
  import { parentPort, workerData as task } from 'node:worker_threads'
  import { readFileSync } from 'node:fs'
  const { initSync } = await import(new URL('../../pkg/gravity.js', task))
  initSync({ module: readFileSync(new URL('../../pkg/gravity_bg.wasm', task)) })
  globalThis.self = {
    postMessage(reply, options) { parentPort.postMessage(reply, options.transfer) },
    close() { parentPort.close() }
  }
  await import(task)
  parentPort.on('message', data => self.onmessage({ data }))
`))

test('live flight overlaps only requested tiles and still services contact, turns and a survey move',
  { timeout: 60_000 }, async t => {
    const original = globalThis.Worker
    const workers = [], replies = []
    let wake = Promise.withResolvers(), error, now = 1000
    const fail = e => { error = e; wake.resolve() }
    t.mock.getter(navigator, 'hardwareConcurrency', () => 6)
    t.mock.method(performance, 'now', () => now)
    globalThis.Worker = class {
      pending = 0
      sent = []
      constructor(url) {
        workers.push(this)
        this.thread = new Thread(bridge, { workerData: url.href })
        this.thread.on('error', fail)
        this.thread.on('message', data => {
          this.pending--
          this.onmessage({ data })
          wake.resolve()
          wake = Promise.withResolvers()
        })
      }
      postMessage(job) {
        if (job.kind !== 'retire') this.pending++
        this.sent.push(job)
        this.thread.postMessage(job)
      }
      terminate() { this.thread.terminate() }
    }
    async function drain() {
      while (!error && workers.some(w => w.pending)) await wake.promise
      if (error) throw Error(String(error))
    }
    const { setup } = launchParameters('?flight=forest')
    const world = worldFor(setup)
    const team = crew(world, reply => replies.push(reply), fail, initialSurvey(setup), true, launchContact(setup))
    t.after(() => {
      team.dispose()
      if (original === undefined) delete globalThis.Worker
      else globalThis.Worker = original
    })
    team.meet()
    team.departure(true)
    await drain()
    team.departure(false)
    team.travel(535)
    const depths = () => workers.map(w => w.pending)
    const ask = (x, to, level = -2) => team.ask({ world, kind: 'tile', tile: { level, x, z: -12 }, to })
    const before = workers[0].sent.length
    for (let x = -8; x < -3; x++) ask(x, 0)
    assert.deepEqual(depths(), [1, 1, 1, 1])
    for (let x = -3; x < 0; x++) ask(x, 0)
    assert.deepEqual(depths(), [1, 2, 2, 2])
    team.ask({ world, kind: 'detail', east: -640, south: -2440, to: 0 })
    // The first tile's reply cannot have reached the page yet. Both jobs
    // are already with the same worker. The other queues are unchanged.
    assert.deepEqual(depths(), [2, 2, 2, 2])
    assert.deepEqual(workers[0].sent.slice(before).map(q => q.kind), ['tile', 'detail'])
    team.move([-768, -3072])
    ask(-1, 1)
    await drain()
    assert.deepEqual(workers[0].sent.slice(before, before + 2).map(q => q.kind), ['tile', 'detail'])
    assert.equal(replies.filter(q => q.kind === 'seat').length, 2)
    assert.equal(replies.filter(q => q.kind === 'terrain').length, 2)
    const tiles = replies.filter(q => q.kind === 'tile')
    assert.equal(tiles.length, 9)
    for (const { data } of tiles) assert.equal(data.heights.length, (quads + 1) ** 2)
    const both = tiles.filter(q => q.tile.x === -1)
    assert.deepEqual(both.map(q => q.to), [0, 1])
    assert.equal(both[0].data, both[1].data)

    // Keep old-chart packets out of the reserve. The contact hand can
    // start the next patch immediately even with a long tile backlog.
    for (let x = 0; x < 6; x++) ask(x, 0, 1)
    assert.deepEqual(depths(), [0, 1, 1, 1])
    team.ask({ world, kind: 'detail', east: -640, south: -2500, to: 1 })
    assert.deepEqual(depths(), [1, 1, 1, 1])
    await drain()
    assert.equal(replies.filter(q => q.kind === 'detail').length, 2)
    now += 500
    for (let x = 7; x >= 0; x--) ask(x, 1)
    assert.deepEqual(depths(), [1, 1, 1, 1])
    await drain()
    assert.equal(replies.filter(q => q.kind === 'tile').length, 23)

    // Let the first worker keep its normal queue outside fast flight.
    const request = () => team.ask({ world, kind: 'detail', east: -640, south: -2600, to: 1 })
    ask(10, 1)
    request()
    assert.deepEqual(depths(), [1, 0, 0, 0])
    await drain()
    now += 500
    team.travel(535)
    ask(11, 1, 2)
    request()
    assert.deepEqual(depths(), [1, 0, 0, 0], 'a distant tile is not short')
    await drain()
    assert.equal(replies.filter(q => q.kind === 'detail').length, 4)
    // A contact does not need other workers or a tile backlog.
    ask(12, 1)
    request()
    assert.deepEqual(depths(), [2, 0, 0, 0])
    await drain()
    assert.equal(replies.filter(q => q.kind === 'detail').length, 5)
  })
