import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pieceName, pieces, surplus, weigh } from './pieces.ts'

test('every piece has its own name', () => {
  const world = { theme: 'alpine', seed: 7, port: false }
  const names = [
    pieceName(world, 'tile', 0, 1, 2),
    pieceName(world, 'tile', 0, 1, -2),
    pieceName(world, 'rubble', 0, 1, 2),
    pieceName({ ...world, port: true }, 'tile', 0, 1, 2),
    pieceName({ ...world, globe: true, port: true, day: 0.1 }, 'tile', 0, 1, 2),
    pieceName({ ...world, globe: true, port: true, day: 0.2 }, 'tile', 0, 1, 2),
    pieceName({ ...world, globe: true, port: true }, 'tile', 0, 1, 2),
    pieceName({ ...world, seed: 71 }, 'tile', 0, 1, 2),
    pieceName({ ...world, place: [7, 0] }, 'tile', 0, 1, 2),
    pieceName({ ...world, place: [70, 0] }, 'tile', 0, 1, 2),
  ]
  assert.equal(new Set(names).size, names.length)
  // The order of its keys doesn't matter to a world.
  assert.equal(pieceName({ port: false, seed: 7, theme: 'alpine' }, 'tile', 0, 1, 2), names[0])
})
test('the longest unused pieces go first, until a fifth is free', () => {
  const entries = [5, 1, 4, 2, 3].map((used) => ({ name: `${used}`, used, size: 25 }))
  assert.deepEqual(surplus(entries, 125), [])
  assert.deepEqual(surplus(entries, 1000, true), ['1'])
  assert.deepEqual(surplus(entries, 100), ['1', '2'])
})
test('weighs the arrays of a piece', () => {
  const size = weigh({
    kind: 'tile',
    data: { position: new Float32Array(1000), low: 1 },
    waves: [[1, 2]],
  })
  assert.ok(size >= 4000 && size < 4200)
})

test('counts the backing allocation of shared views once', () => {
  const data = new Uint8Array(2048)
  assert.equal(weigh(data.subarray(100, 200)), data.byteLength)
  assert.equal(weigh([data, data.subarray(100)]), weigh([data]))
})

/** Only the requests used by the shelf. Run them in transaction order, taking
 * a copy at put time, even if the sender transfers its array immediately. */
function browser(t) {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1000 })
  const pieces = new Map(),
    entries = new Map(),
    usage = new Map()
  const data = { pieces, entries, usage, reads: 0, scans: 0, full: false }
  const db = {
    transaction(names) {
      const jobs = []
      const request = (run) => {
        const r = {}
        jobs.push(() => {
          r.result = structuredClone(run())
          r.onsuccess?.()
        })
        return r
      }
      let writing = false
      const tx = {
        objectStore(store) {
          assert.ok([names].flat().includes(store))
          const map = data[store]
          return {
            get: (k) => request(() => {
              if (store === 'pieces') data.reads++
              return map.get(k)
            }),
            getAllKeys: (_, limit) => request(() => [...map.keys()].slice(0, limit)),
            getAll: () =>
              request(() => {
                data.scans++
                return [...map.values()]
              }),
            delete: (k) => request(() => map.delete(k)),
            put(v, k = v.name) {
              if (store === 'pieces') writing = true
              const copy = structuredClone(v)
              return request(() => {
                map.set(k, copy)
              })
            },
          }
        },
      }
      queueMicrotask(() => {
        if (writing && data.full) {
          tx.error = new DOMException('', 'QuotaExceededError')
          tx.onabort?.()
        } else for (const run of jobs) run()
      })
      return tx
    },
  }
  globalThis.indexedDB = {
    open() {
      const r = { result: db }
      queueMicrotask(() => r.onsuccess())
      return r
    },
  }
  navigator.storage = { estimate: async () => ({ quota: 400 }) }
  t.after(() => {
    delete globalThis.indexedDB
    delete navigator.storage
  })
  return data
}

test('a terrain snapshot skips cold lookups, keeps local puts and still checks for evictions', async (t) => {
  const db = browser(t)
  const first = pieces('land', 'v', true)
  assert.equal(await first.take('a'), undefined)
  assert.equal(db.reads, 0)
  await first.keep('a', new Uint8Array([7]))
  assert.deepEqual(await first.take('a'), new Uint8Array([7]))
  const next = pieces('land', 'v', true)
  assert.deepEqual(await next.take('a'), new Uint8Array([7]))
  db.pieces.delete('a')
  assert.equal(await next.take('a'), undefined)
  assert.equal(db.reads, 3)
})

test('workers share one budget, including before any timers run', async (t) => {
  const db = browser(t)
  const a = pieces('land', 'v'),
    b = pieces('land', 'v')
  const payload = new Uint8Array(30).fill(7)
  await a.keep('a', payload)
  structuredClone(payload, { transfer: [payload.buffer] })
  assert.equal(db.entries.get('a').size, 30)
  assert.equal((await b.take('a'))[0], 7)
  t.mock.timers.tick(10)
  await Promise.all([b.keep('b', new Uint8Array(40)), a.keep('b', new Uint8Array(50))])
  assert.equal(db.usage.get('bytes'), 80)
  assert.equal(db.scans, 0)
  t.mock.timers.tick(10)
  await a.keep('c', new Uint8Array(30))
  assert.equal(db.scans, 1)
  assert.equal(db.usage.get('bytes'), 80)
  assert.deepEqual([...db.pieces.keys()], ['b', 'c'])
  t.mock.timers.tick(2000)
  assert.equal(await a.take('a'), undefined)
  assert.deepEqual([...db.entries.keys()], ['b', 'c'])
})

test('late hits touch only surviving older entries, with no scans', async (t) => {
  const db = browser(t)
  const a = pieces('land', 'v'),
    b = pieces('land', 'v')
  await a.keep('a', new Uint8Array(20))
  await a.keep('b', new Uint8Array(30))
  t.mock.timers.tick(10)
  await b.take('a')
  await b.take('b')
  t.mock.timers.tick(10)
  await a.keep('a', new Uint8Array(50))
  t.mock.timers.tick(2000)
  await b.take('missing')
  assert.deepEqual(db.entries.get('a'), { name: 'a', used: 1020, size: 50 })
  assert.deepEqual(db.entries.get('b'), { name: 'b', used: 1010, size: 30 })
  assert.equal(db.usage.get('bytes'), 80)
  assert.equal(db.scans, 0)
})

test('a quota failure releases space just once and keeps reads available', async (t) => {
  const db = browser(t)
  const a = pieces('land', 'v'),
    b = pieces('land', 'v')
  for (const name of ['a', 'b', 'c']) await a.keep(name, new Uint8Array(30))
  db.full = true
  await Promise.all([a.keep('d', new Uint8Array(10)), b.keep('e', new Uint8Array(10))])
  assert.equal((await a.take('b')).length, 30)
  assert.deepEqual([...db.entries.keys()], ['b', 'c'])
  assert.deepEqual([...db.pieces.keys()], ['b', 'c'])
  assert.equal(db.scans, 1)
  assert.equal(db.usage.get('bytes'), 60)
  db.full = false
  await a.keep('d', new Uint8Array(10))
  assert.equal(db.entries.has('d'), false)
  t.mock.timers.tick(30000)
  await a.keep('d', new Uint8Array(10))
  assert.equal(db.usage.get('bytes'), 70)
})
