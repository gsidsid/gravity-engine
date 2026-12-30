import assert from 'node:assert/strict'
import test from 'node:test'
import { Worker } from 'node:worker_threads'
import { grain } from '../simulation/survey.ts'
import { crownGaps, floodedWoods } from './clearPool.ts'
import { grid } from './field.ts'

test('the survey sample schedules only warm flooded woods', () => {
  const c = new Uint8Array(114 * grain)
  assert.equal(floodedWoods(), false)
  assert.equal(floodedWoods(c), false)
  const end = grain * 113
  c.set([0, 0, 148, 87, 0, 4], end)
  assert.equal(floodedWoods(c), true)
  for (const index of [2, 3, 5]) {
    c[end + index]--
    assert.equal(floodedWoods(c), false)
    c[end + index]++
  }
  c[end + 5] = 0
  c[end + 6] = 32
  assert.equal(floodedWoods(c), true)
})

test('nearest crown includes edges but excludes reed and sun stamps', () => {
  const size = 128, n = size / 8, pixels = new Uint8Array(size * size * 4)
  for (let i = 0; i < pixels.length; i += 4) pixels.set([255, 12, 255, 0], i)
  assert.ok(crownGaps(pixels, size).every(g => g === 255))
  const live = [[0, 2], [9, 15], [4, 8], [15, 0], [15, 15], [8, 4]]
  for (const [i, [x, y]] of live.entries()) {
    const start = 4 * ((8 * y + i % 8) * size + 8 * x + 7 - i)
    if (i % 2) pixels[start + 1] = 13
    else pixels[start + 3] = 1
  }
  const field = crownGaps(pixels, size)
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++)
      assert.equal(field[y * n + x], Math.min(...live.map(([a,b]) => Math.max(Math.abs(x - a), Math.abs(y - b)))))
})

// The joining worker must include real trees from both lanes before
// judging any water clear.
async function request(wet, pools) {
  const axis = Float64Array.from({ length: 11 }, (_, i) => (i - 5) * 160)
  const vertices = new Float32Array(121 * 4), biomes = new Float32Array(121 * 8)
  for (let i = 0; i < 121; i++) {
    vertices.set([120, .71, .1, 285], i * 4)
    biomes.set([.12, .79, .09, 0, 0, 0, 0, 0], i * 8)
  }
  const cover = new Uint8Array(81 ** 2 * grain)
  for (let i = 0; i < cover.length; i += grain) cover.set([190, 20, 170, 0, 31, 202, 22], i)
  if (wet) cover[3] = 87
  const seat = { step: 16, heights: new Float32Array(81 ** 2).fill(120), cover }
  const data = { globe: true, theme: 'meadow', seed: 444, axis, vertices, biomes, seat, at: [73,-28] }
  const climate = grid(data).climate
  const result = Promise.withResolvers()
  const workers = []
  const { port1, port2 } = new MessageChannel()
  try {
    for (const lane of [0, 1]) {
      const worker = new Worker(new URL('../../../tests/fixtures/sowing-worker.mjs', import.meta.url))
      workers.push(worker)
      worker.on('error', result.reject)
      worker.on('message', message => {
        if (message.joined) result.resolve(message.joined)
      })
      const route = lane ? { output: port2 } : { inputs: [port1], pools }
      worker.postMessage({ data, climate, lane, lanes: 2, ...route }, [lane ? port2 : port1])
    }
    return await result.promise
  } finally {
    await Promise.all(workers.map(worker => worker.terminate()))
  }
}

test('joined field follows the final survey, retains trees and drops out on dry or unsupported surveys',
  { timeout: 30000 }, async () => {
    const first = await request(true, true)
    assert.ok(first.patches.length)
    assert.equal(first.gaps.byteLength, 65536)
    assert.deepEqual(first.gaps, crownGaps(first.shade, first.size))
    const second = await request(false, true)
    assert.equal(second.gaps, undefined)
    const restored = await request(true, false)
    assert.equal(restored.gaps, undefined)
    assert.deepEqual(first.patches, restored.patches)
    assert.deepEqual(first.shade, restored.shade)
  })
