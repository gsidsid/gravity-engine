import assert from 'node:assert/strict'
import test from 'node:test'
import { Worker } from 'node:worker_threads'
import { chartCoast, surveyCoast } from '../src/sandbox/ocean/coast.ts'
import { closedLakes } from '../src/sandbox/ocean/lake.ts'

// A nonuniform survey with an island, its shoal, an enclosed pool and a
// detached reef. The three views share one packet, as they can after unpack().
function island(n = 19) {
  const bytes = new ArrayBuffer(16 * n + 16 * n * n)
  const east = new Float64Array(bytes, 0, n)
  const south = new Float64Array(bytes, 8 * n, n)
  const vertices = new Float32Array(bytes, 16 * n)
  const c = n >> 1
  for (let j = 0; j < n; j++) {
    const x = j - c
    east[j] = x * (15 + 94 * Math.abs(x))
    south[j] = x * (11 + 48 * Math.abs(x)) - 400
    for (let i = 0; i < n; i++) {
      const r = Math.hypot(i - c, j - c)
      vertices[4 * (n * j + i)] = r < 2 ? 8 : r < 3 ? 16 : r <= 4 || (i === 3 && j < c) ? 11 : 0
    }
  }
  return { east, south, vertices }
}

// Independent scalar walks. Resolve each sample against the midpoint of
// the same 4096-bin lookup, without precomputed paths or row offsets.
function reference({ east, south, vertices }, wind) {
  const n = east.length
  const depth = k => 12 - vertices[4 * k]
  function find(axis, x) {
    if (x <= axis[0] || x >= axis[n - 1]) return -1
    const width = axis[n - 1] - axis[0]
    const bin = Math.floor((x - axis[0]) / width * 4096)
    const midpoint = axis[0] + (bin + .5) / 4096 * width
    let i = 0
    while (i < n - 2 && axis[i + 1] < midpoint) i++
    return i
  }
  const force = Math.hypot(...wind)
  const u = force > .1 ? -wind[0] / force : .8
  const v = force > .1 ? -wind[1] / force : .6
  const open = new Float32Array(n * n), fetch = new Float32Array(n * n)
  for (let k = 0; k < n * n; k++) {
    if (depth(k) <= 0) continue
    function walk(dx, dz, swell) {
      const limit = swell ? 9000 : 40000
      for (let d = swell ? 25 : 12; d < limit; d *= swell ? 1.5 : 1.22) {
        const a = find(east, east[k % n] + d * dx)
        const b = find(south, south[Math.floor(k / n)] + d * dz)
        if (a < 0 || b < 0) break
        if (depth(b * n + a) <= (swell && d > 250 ? 1.5 : 0)) return d
      }
      return limit
    }
    let f = 0, o = 0
    for (let d = 0; d < 8; d++) o += walk(Math.cos(d * Math.PI / 4), Math.sin(d * Math.PI / 4), true) / 9000
    for (const t of [-.42, 0, .42]) f += walk(u * Math.cos(t) - v * Math.sin(t), u * Math.sin(t) + v * Math.cos(t), false)
    open[k] = Math.min(1, o / 3.5)
    fetch[k] = f / 3
  }
  const packed = new Float32Array(n * n)
  for (let k = 0; k < n * n; k++) {
    let count = 0, f = 0, o = 0
    for (let z = -1; z <= 1; z++) for (let x = -1; x <= 1; x++) {
      const p = k + z * n + x
      if (k % n + x < 0 || k % n + x >= n || p < 0 || p >= n * n || depth(p) <= 0) continue
      f += fetch[p]
      o += open[p]
      count++
    }
    if (count) packed[k] = Math.floor(f / count) + .99 * o / count
  }
  return { open, packed }
}

test('fetch and far swell match direct walks after releasing the source landscape', () => {
  const land = island()
  const chart = chartCoast(land, 12, 9.81)
  const copy = structuredClone(land, { transfer: [land.vertices.buffer] })
  assert.equal(land.east.byteLength, 0)
  for (const wind of [[0, 0], [.1, 0], [-11.0285, -3.8855], [0, 9], [5, -8], [11, 0]]) {
    const expected = reference(copy, wind)
    const { cells, open } = chart(wind)
    assert.deepEqual(open, expected.open)
    assert.deepEqual(cells.filter((_, i) => i % 4 === 3), expected.packed)
    assert.deepEqual(cells, surveyCoast(copy, 12, 9.81, wind).cells)
  }
})

test('queued turns, a different chart and a return survive transfer of each worker reply', async t => {
  const entry = `
    import { parentPort, workerData } from 'node:worker_threads'
    globalThis.self = {
      postMessage(data, transfer) {
        parentPort.postMessage(data, transfer)
        if (data.cells.byteLength) throw Error('Coast cells were not transferred')
      },
    }
    await import(workerData)
    parentPort.on('message', data => data ? self.onmessage({ data }) : parentPort.postMessage(null))
  `
  const worker = new Worker(new URL('data:text/javascript,' + encodeURIComponent(entry)), {
    workerData: new URL('../src/sandbox/ocean/coast.worker.ts', import.meta.url).href,
  })
  t.after(() => worker.terminate())
  const a = island(), b = island(31)
  const batch = [
    [undefined, [3, 4]], // No chart yet, hence no result.
    [a, [-11, -3]], [undefined, [1, 9]], [undefined, [-11, -3]],
    [b, [5, -8]], [undefined, [-2, -7]],
    [a, [-11, -3]], [undefined, [0, 0]],
  ]
  const replies = []
  const done = new Promise((resolve, reject) => {
    worker.on('message', reply => reply ? replies.push(reply) : resolve())
    worker.on('error', reject)
  })
  batch.forEach(([land, wind], id) => worker.postMessage({ land, id, wind, mean: 12, gravity: 9.81 }))
  worker.postMessage(null)
  await done
  assert.equal(replies.length, batch.length - 1)
  let current
  for (const [i, reply] of replies.entries()) {
    const [land, wind] = batch[i + 1]
    if (land) current = land
    assert.equal(reply.id, i + 1)
    assert.deepEqual(reply.lakes, closedLakes(current, 12))
    assert.deepEqual(reply.cells, surveyCoast(current, 12, 9.81, wind).cells)
  }
})
