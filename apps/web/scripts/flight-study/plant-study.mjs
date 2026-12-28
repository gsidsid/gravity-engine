// node scripts/flight-study/plant-study.mjs OUTPUT.json [rate=30]
// Same-input proof first, then separately paced work with no readbacks.
// Controlled survey. No engine, worker startup, upload or GPU timing in
// the paced interval. This compares publication lag, not player FPS.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'
import { Worker } from 'node:worker_threads'
import { finish, advance } from '../../src/sandbox/view/slices.ts'
import { grain, seating } from '../../src/sandbox/simulation/survey.ts'
import { grid } from '../../src/sandbox/land/field.ts'
import { scatter } from '../../src/sandbox/land/scatter.ts'
import { contacts, maskSize, nursery } from '../../src/sandbox/land/groundcover.ts'
import { floorContacts, thickets } from '../../src/sandbox/land/understorey.ts'
import { company } from '../../src/sandbox/land/company.ts'
import { wooded } from '../../src/sandbox/genesis/natives.ts'
import { delivery, pose } from '../../src/sandbox/land/plantingPlan.ts'
import { planar, drawLists, buffers } from '../../src/sandbox/land/plantingLane.ts'

function plants(data, patches) {
  const friends = company(data)
  return { local: nursery(data, friends, false), floor: thickets(data, patches, id => wooded(id, 9), friends) }
}
function packetBytes(packet) {
  return packet ? packet.mask.byteLength + packet.records.byteLength : 0
}

const out = process.argv[2], rate = Number(process.argv[3] ?? 30)
assert.ok(out && Number.isInteger(rate) && rate >= 10 && rate <= 120)
const x = -1120, z = -2440, speed = 160
const sun = { x: -.42, y: .38, z: .77 }
const axis = at => Float64Array.from({ length: 11 }, (_, i) => at + (i - 5) * 160)
const vertices = new Float32Array(121 * 4), biomes = new Float32Array(121 * 8)
for (let i = 0; i < 121; i++) {
  vertices.set([120, .71, .1, 285], 4 * i)
  biomes.set([.12, .79, .09, 0, 0, 0, 0, 0], 8 * i)
}
function surface(rows) {
  const heights = new Float32Array(rows ** 2).fill(120)
  const cover = new Uint8Array(heights.length * grain)
  for (let i = 0; i < cover.length; i += grain) cover.set([181, 26, 170, 0, 31, 201, 23], i)
  return { step: seating.step, heights, cover }
}
// Scatter only the 1280 m square covering the experiment. Planting
// runs against a full-sized survey, like the production frame thread.
const data = { theme: 'alpine', seed: 444, axis: axis(x), south: axis(z), at: [x, z],
  vertices, biomes, seat: surface(81) }
const { patches } = scatter(data, grid(data).climate)
assert.ok(patches.length)
data.seat = surface(seating.rows)
const surveyBytes = [vertices, biomes, data.axis, data.south, data.seat.cover, data.seat.heights]
  .reduce((n, a) => n + a.byteLength, 0)
const now = () => performance.now()
const image = () => new Uint8Array(maskSize * maskSize * 2)
const eye = (where, angle = 6, y = 144, light = sun) => ({
  x, y, z: where, angle, low: y < 172, sun: light,
})
const fly = Array.from({ length: rate * 4 + 1 }, (_, i) => eye(z - 320 + i * speed / rate))
const turn = [eye(z + 320, -6), eye(z + 320, null, 184), eye(z + 320, null),
  eye(z - 256), eye(z - 256), eye(z - 256), eye(z - 256), eye(z - 256), eye(z - 256)]
const reverse = Array.from({ length: rate + 1 }, (_, i) => eye(z - 256 + Math.min(i, rate - i) * speed / rate))
const dusk = { x: .87, y: .05, z: -.38 }
const trail = [...fly, ...turn, ...reverse, ...Array.from({ length: 10 }, () => eye(z - 256, 6, 144, dusk))]
const stats = a => {
  if (!a.length) return null
  const sorted = a.slice().sort((a, b) => a - b)
  return { n: a.length, mean: sorted.reduce((sum, n) => sum + n, 0) / a.length,
    p95: sorted[Math.ceil(.95 * a.length) - 1], max: sorted.at(-1) }
}
function* grow(source, mask, p) {
  const near = yield* source.local(p.x, p.z)
  yield* contacts(mask, near, p.x, p.z, p.sun)
  const floor = yield* source.floor(p.x, p.y, p.z, p.angle, p.low)
  yield* floorContacts(mask, floor, p.x, p.z, p.sun)
  yield
  return { near, floor }
}
function connect() {
  let receive, failed
  const worker = new Worker(new URL('./plant-worker.mjs', import.meta.url), { workerData: data })
  const ready = Promise.withResolvers()
  receive = msg => { assert.ok(msg.ready); ready.resolve() }
  const fail = error => {
    failed = error
    ready.reject(error)
  }
  worker.on('error', fail)
  worker.on('messageerror', fail)
  worker.on('message', packet => receive(packet))
  return {
    ready: ready.promise, close: () => worker.terminate(),
    listen(fn) { receive = fn },
    check() { if (failed) throw failed },
    send(p, spare) {
      const roots = planar(patches, p)
      worker.postMessage({ p, roots, spare }, [roots.buffer, ...buffers(spare)])
      assert.ok(!spare || !spare.mask.byteLength, 'worker handoff copied the backing store')
      return roots.length
    },
    async one(p, spare) {
      const gate = Promise.withResolvers()
      receive = gate.resolve
      this.send(p, spare)
      const timer = setTimeout(() => gate.reject(failed ?? Error('Stalled worker')), 10000)
      try { return await gate.promise } finally { clearTimeout(timer) }
    },
  }
}
async function proof() {
  const connection = connect(), source = plants(data, patches), mask = image()
  let live, spare, count = 0, bytes = 0, records = 0, projected = 0, rootBytes = 0
  try {
    await connection.ready
    for (const where of trail) {
      const p = pose(where)
      if (live?.p.key === p.key) continue
      const { near, floor } = finish(grow(source, mask, p))
      const next = await connection.one(p, spare)
      assert.deepEqual(next.p, p)
      assert.ok(!live || live.mask.length === mask.length)
      assert.equal(Buffer.compare(mask, next.mask), 0, 'changed shade at ' + p.key)
      const groups = [near.flowers, near.reeds, [floor.bracken], [floor.debris]]
      for (const [j, list] of drawLists(next).entries()) {
        let at = 0
        for (const block of groups[j]) {
          const a = Float32Array.from(block)
          assert.equal(Buffer.compare(new Uint8Array(list.buffer, list.byteOffset + at * 4, a.byteLength),
            new Uint8Array(a.buffer)), 0, 'changed ' + j + ' on ' + p.key)
          at += a.length
        }
        assert.equal(at, list.length)
        records += at / 8
        bytes += list.byteLength
      }
      rootBytes += floor.roots.length / 8 * 16
      projected = Math.max(projected, packetBytes(live) + packetBytes(next))
      spare = live
      live = next
      count++
      bytes += mask.length
    }
    assert.ok(rootBytes && records && count > 30)
    return { count, bytes, records, rootBytes, twoPackets: projected }
  } finally { await connection.close() }
}

// Submit on a real clock so worker replies can arrive between ticks.
// Reproduce the existing finish-before-retarget budget for the frame lane.
async function run(kind) {
  const rows = [], replies = []
  const connection = kind === 'frame' ? undefined : connect()
  const source = plants(data, patches), mask = image()
  let live, control, work, key, started, deliveryMs = 0, pool = 0
  const startPose = pose(fly[0])
  try {
    if (connection) {
      await connection.ready
      live = await connection.one(startPose)
      control = delivery((p, spare) => {
        started = now()
        connection.send(p, spare)
      }, live, kind === 'lead')
      connection.listen(packet => {
        const t = now()
        pool = Math.max(pool, packetBytes(packet) + control.retained.reduce((n, a) => n + packetBytes(a), 0))
        control.receive(packet)
        const ms = now() - t
        deliveryMs += ms
        replies.push({ key: packet.p.key, worker: packet.workerMs, ms })
      })
    } else {
      finish(grow(source, mask, startPose))
      live = { p: startPose }
      key = startPose.key
    }
    const start = now()
    for (const [index, where] of trail.entries()) {
      const deadline = start + index * 1000 / rate
      const until = deadline - now()
      if (until > 0) await sleep(until)
      const t = now()
      const target = pose(where)
      const before = live
      if (connection) {
        connection.check()
        live = control.submit(where)
        assert.ok(live.mask.byteLength)
        if (control.busy && t - started > 5000) throw Error('Worker stalled')
      } else {
        if (!work && target.key !== key) {
          key = target.key
          work = (function* () {
            yield* grow(source, mask, target)
            live = { p: target }
            yield
          })()
        }
        const budget = Math.min(8, 1.5 + Math.hypot(where.x - live.p.x, where.z - live.p.z) / 6)
        if (work && advance(work, budget)) work = undefined
      }
      const ms = now() - t
      rows.push({ index, published: before !== live, key: target.key, visible: live.p.key,
        ms, deliveryMs, total: ms + deliveryMs, late: t - deadline, stale: target.key !== live.p.key,
        lag: Math.hypot(where.x - live.p.x, where.z - live.p.z) })
      deliveryMs = 0
    }
    assert.ok(!rows.at(-1).stale, 'Last light/cut never settled')
    const moving = rows.slice(1, fly.length), cut = fly.length + 3
    const summary = {
      cpuMs: stats(moving.map(r => r.total)), lagM: stats(moving.map(r => r.lag)),
      stale: moving.filter(r => r.stale).length, published: moving.filter(r => r.published).length,
      firstMatchAfterCut: rows.slice(cut, cut + 6).findIndex(r => !r.stale),
      missedDeadlines: rows.filter(r => r.late > 500 / rate).length, pool,
      dispatch: control?.counts, workerMs: stats(replies.map(r => r.worker)),
    }
    return { rows, replies, summary }
  } finally {
    control?.dispose()
    await connection?.close()
  }
}
const integrity = await proof()
console.log(JSON.stringify({ surveyBytes, integrity }))
const lanes = {}
for (const kind of ['frame', 'worker', 'lead']) {
  lanes[kind] = await run(kind)
  console.log(kind, JSON.stringify(lanes[kind].summary))
}
writeFileSync(out, JSON.stringify({ rate, speed, surveyBytes, integrity, lanes }, null, 2), { flag: 'wx' })
