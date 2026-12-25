import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  toAsset,
  fromAsset,
  toAssetRotation,
  fromAssetRotation,
  locate,
  hiddenBy,
  distance,
} from '../src/presentation/space.ts'
import { paths, refine } from '../src/presentation/path.ts'
import { Observations, tools, effects, field } from '../src/presentation/views.ts'

const epoch = 9007199254740993n
const entity = {
  id: '9007199254741003',
  epoch: 7n,
  positionM: [1, 2, 3],
  elements: ['socket'],
  fields: { 'instrument.value': { version: 1, value: { kpa: 4.2 } } },
}
const snapshot = (extra = {}) => ({
  source: 'live',
  generation: 42n,
  revision: 'v1',
  sequence: 0n,
  frame: 'frame.0',
  atUs: epoch,
  validUntilUs: epoch + 444n,
  entities: [entity],
  ...extra,
})
const handle = { id: entity.id, epoch: 7n, element: 'socket', component: 'instrument.value' }
const tool = {
  id: 'test',
  mount(host, context) {
    host.context = context
    return {
      update(r) {
        host.value = r
        host.updates = (host.updates ?? 0) + 1
      },
      suspend() {
        host.sleep = true
      },
      dispose() {
        host.closed = true
      },
    }
  },
}

test('independent view registrations share an immutable cut, clear vanished sub-elements and release observers', async () => {
  const commands = []
  const source = new Observations({
    generation: 42n,
    source: 'live',
    submit: async (intent) => {
      commands.push(intent)
      return { status: 'accepted' }
    },
  })
  assert(source.publish(snapshot()))
  const views = tools(tool)
  const a = {},
    b = {}
  const left = views.open('test', a, source),
    right = views.open('test', b, source)
  assert.equal(source.observers, 2)
  assert.equal(a.value.snapshot, b.value.snapshot)
  assert.throws(() => (a.value.snapshot.entities[0].positionM[0] = 5))
  assert(left.select(handle))
  assert.equal(b.value.selection, undefined)
  const first = a.value.snapshot
  assert.equal((await a.context.submit(1, first)).status, 'accepted')
  left.suspend()
  assert.equal((await a.context.submit(2, first)).status, 'rejected')
  assert.equal(source.observers, 1)
  const next = snapshot({ sequence: 1n, entities: [{ ...entity, elements: [] }] })
  source.publish(next)
  left.resume()
  assert.equal(left.selection, undefined)
  assert(!left.select(handle))
  assert.equal(a.value.cut, true)
  assert.equal((await a.context.submit(3, first)).status, 'rejected')
  assert(right.select({ id: entity.id, epoch: 7n }))
  source.publish(snapshot({ sequence: 2n, entities: [{ ...entity, epoch: 8n }] }))
  assert.equal(right.selection, undefined)
  source.observeTime(epoch + 445n)
  assert.equal(a.value.stale, true)
  assert.equal(a.value.ageUs, 445n)
  assert.equal((await b.context.submit(4, b.value.snapshot)).status, 'rejected')
  assert.equal(source.publish(snapshot({ sequence: 3n, generation: 2n })), false)
  assert.equal(source.publish(snapshot({ sequence: 2n })), false)
  source.disconnect()
  assert(!source.publish(snapshot({ sequence: 3n })))
  assert.equal((await b.context.submit(5, b.value.snapshot)).status, 'rejected')
  assert.deepEqual(commands, [1])
  left.dispose()
  left.dispose()
  left.resume()
  assert(a.closed && a.context.signal.aborted)
  right.dispose()
  assert.equal(source.observers, 0)
})

test('replays seek without live writes, forecasts reject stale jobs and component migrations validate', () => {
  const views = tools(tool)
  for (const origin of ['replay', 'forecast', 'draft']) {
    assert.throws(
      () => new Observations({ generation: 42n, source: origin, submit: () => {} }),
      /Read-only/,
    )
    const feed = new Observations({ generation: 42n, source: origin, revision: 'v1' })
    const host = {}
    const v = views.open('test', host, feed)
    assert.equal(host.context.submit, undefined)
    assert(feed.publish(snapshot({ source: origin })))
    assert(!feed.publish(snapshot({ source: origin, revision: 'old', sequence: 1n })))
    assert(feed.publish(snapshot({ source: origin, sequence: 1n, atUs: epoch - 1n })))
    assert(host.value.cut)
    const component = {
      namespace: 'instrument.value',
      version: 2,
      migrate: (v) => v.kpa * 1000,
      validate: (v) => Number.isFinite(v),
    }
    const record = host.value.snapshot.entities[0]
    assert.equal(field(record, component), 4200)
    assert.throws(() => field(record, { ...component, version: 0 }), /Unsupported/)
    assert.throws(() => field(record, { ...component, validate: () => false }), /Invalid/)
    assert.equal(field(record, { ...component, namespace: 'unknown' }), undefined)
    v.dispose()
  }
})

test('failed tools cannot suppress independent observers or leave dangling registrations', () => {
  const feed = new Observations({ generation: 42n, source: 'live' })
  const broken = {
    id: 'fault',
    mount: () => ({
      update() {
        throw Error('bad projection')
      },
    }),
  }
  assert.throws(() => tools(tool, tool), /duplicate/)
  const views = tools(tool, broken)
  const host = {}
  assert.throws(() => views.open('absent', host, feed), /Missing/)
  const a = views.open('fault', {}, feed)
  const b = views.open('test', host, feed)
  assert.throws(() => feed.publish(snapshot()), AggregateError)
  assert.equal(host.updates, 1)
  assert.throws(() => views.open('fault', {}, feed), /bad projection/)
  assert.equal(feed.observers, 2)
  a.dispose()
  b.dispose()
  assert.equal(feed.observers, 0)
  for (const bad of [
    { frame: '' },
    { atUs: Number(epoch) },
    { validUntilUs: epoch - 1n },
    { entities: [entity, entity] },
    { entities: [{ ...entity, attitude: [1, 0, 0, 1] }] },
  ])
    assert.throws(() => feed.publish(snapshot({ ...bad, sequence: 1n })), /Invalid/)
})

test('confirmed effects drop stale cursors and duplicate event identities in a bounded window', () => {
  let n = 0
  const ingest = effects(42n, () => n++)
  const e = { generation: 42n, cursor: 1n, id: 'A', atUs: epoch, value: { kind: 'alert' } }
  assert(ingest(e))
  assert(!ingest({ ...e, id: 'B' }))
  assert(!ingest({ ...e, cursor: 2n }))
  assert(!ingest({ ...e, cursor: 3n, generation: 3n }))
  for (let i = 3n; i < 603n; i++) assert(ingest({ ...e, id: 'alert.' + i, cursor: i }))
  assert.equal(n, 601)
})

test('basis conjugation, physical origin rebases, symbolic scaling and distant angular size preserve SI data', () => {
  const q = [0.5, 0.5, -0.5, 0.5]
  assert.deepEqual(fromAssetRotation(toAssetRotation(q)), q)
  assert.deepEqual(fromAsset(toAsset(entity.positionM)), entity.positionM)
  const originM = [149597870700, 1e11, -1e12]
  const centerM = originM.map((v, i) => v + entity.positionM[i])
  assert.deepEqual(locate(centerM, { mode: 'physical', originM }).position, [2, 3, 1])
  const map = locate(centerM, { mode: 'map', originM, metersPerUnit: 1000, minimumMarker: 0.1 }, 2)
  assert.deepEqual(map.position, [0.002, 0.003, 0.001])
  assert.equal(map.scale, 0.05)
  const eyeM = [100, 0, 0]
  for (const d of [99, 100, 101, 1e6, 1e15]) {
    const { position, scale, rangeM } = locate([d + 100, 0, 0], {
      mode: 'backdrop',
      eyeM,
      originM: [0, 0, 0],
      depthM: 100,
    })
    assert.equal(rangeM, d)
    assert(Math.abs((scale * rangeM) / distance(position, toAsset(eyeM)) - 1) < 1e-12)
  }
  assert(hiddenBy([0, 0, 0], [10, 0, 0], [5, 0, 0], 1))
  assert(!hiddenBy([0, 0, 0], [10, 0, 0], [15, 0, 0], 1))
  assert(!hiddenBy([0, 0, 0], [10, 0, 0], [5, 2, 0], 1))
  assert.throws(() => locate(centerM, { originM, mode: 'map', metersPerUnit: 0 }), /map scale/)
})

test('adaptive overlays preserve two complete turns, split events and refine the original trajectory', () => {
  const period = 1000003n
  const arc = {
    fromUs: epoch,
    toUs: epoch + period * 2n,
    maxRateRadS: 2 * Math.PI,
    sample(t) {
      const angle = (Number(t - epoch) * 2 * Math.PI) / Number(period)
      return [800 * Math.cos(angle), 800 * Math.sin(angle), 0]
    },
  }
  const post = { fromUs: arc.toUs, toUs: arc.toUs + 100n, maxRateRadS: 0, sample: () => [20, 50, 0] }
  const project = ([x, y]) => [x, y]
  const [points, after] = paths([arc, post], project)
  assert.equal(points.at(-1).atUs, after[0].atUs)
  assert(distance(points.at(-1).positionM, after[0].positionM) > 700)
  assert(points.length > 100 && points.length < 1000)
  let off = 0
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i],
      b = points[i + 1]
    assert(a.atUs < b.atUs)
    for (let j = 1n; j < 8n; j++) {
      const t = a.atUs + ((b.atUs - a.atUs) * j) / 8n
      const f = Number(t - a.atUs) / Number(b.atUs - a.atUs)
      const p = arc.sample(t)
      off = Math.max(off, Math.hypot(...a.pixel.map((x, k) => x + f * (b.pixel[k] - x) - p[k])))
    }
  }
  assert(off < 0.75)
  const targetUs = epoch + 123456n
  const i = points.findIndex((p) => p.atUs >= targetUs)
  const closest = refine(
    arc,
    project,
    project(arc.sample(targetUs)),
    points[i - 1].atUs,
    points[i].atUs,
  )
  assert.equal(closest.atUs, targetUs)
  assert.equal(closest.error, 0)
  assert.throws(() => paths([arc], project, 0.75, 12), /budget/)
  assert.throws(() => refine(arc, project, [0, 0], epoch - 1n, epoch), /outside/)
})

test('suspension can send one neutral action, late live cuts cannot roll back the validity clock', async () => {
  const applied = []
  const feed = new Observations({
    source: 'live',
    generation: 42n,
    submit: async (value) => {
      applied.push(value)
      return { status: 'applied' }
    },
  })
  feed.publish(snapshot())
  const session = tools({
    id: 'controls',
    mount(_, context) {
      let cut
      return {
        update(frame) {
          cut = frame.snapshot
        },
        suspend() {
          context.submit(0, cut)
        },
      }
    },
  }).open('controls', {}, feed)
  session.suspend()
  session.suspend()
  session.resume()
  feed.observeTime(epoch + 500n)
  feed.publish(snapshot({ sequence: 1n, atUs: epoch + 100n }))
  assert(feed.current.stale)
  assert.equal((await feed.submit(1, feed.current.snapshot)).status, 'rejected')
  session.dispose()
  assert.deepEqual(applied, [0])
})
