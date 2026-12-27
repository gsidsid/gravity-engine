import assert from 'node:assert/strict'
import test from 'node:test'
import { advance, finish, patient, wait, inAdvance } from './slices.ts'
import { bakeSlices, bakeVisibility } from '../vessel/occlusion.ts'

function* count(to) {
  let sum = 0
  for (let i = 1; i <= to; i++) {
    sum += i
    yield
  }
  return sum
}

test('work in pieces ends with the same result', () => {
  assert.equal(finish(count(4)), 10)
  const work = count(3)
  // Without time to spare, one piece is done at a time.
  assert.deepEqual(
    [0, 0, 0, 0].map((spare) => advance(work, spare)),
    [false, false, false, true],
  )
  assert.equal(advance(count(1000), 1000), true)
})

test('light baked in pieces is the light baked at once', () => {
  const box = () => [
    [-4, 0, -4, 4, 0, -4, 4, 0, 4, -4, 0, 4, 1, 0, -4, 1, 5, -4, 1, 5, 4, 1, 0, 4],
    [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7],
    [...Array(4).fill([0, 1, 0]), ...Array(4).fill([-1, 0, 0])].flat(),
    Array(32).fill(0.5),
  ]
  const once = box(),
    pieces = box()
  const light = bakeVisibility(...once, 30, 'linear')
  let pauses = 0
  const work = bakeSlices(...pieces, 30, 'linear')
  let step = work.next()
  for (; !step.done; step = work.next()) pauses++
  assert.ok(pauses >= 12)
  assert.deepEqual(step.value, light)
  assert.deepEqual(pieces[3], once[3])
  // Another thread gets typed arrays and must find the same.
  const sent = box().map((list, k) => (k === 1 ? Uint32Array : Float64Array).from(list))
  assert.deepEqual(bakeVisibility(...sent, 30, 'linear'), light)
  assert.deepEqual([...sent[3]], once[3])
})

test('work that waits gives the frame back, and never waits when finished at once', () => {
  let asked = 0
  function* waiting() {
    while (patient() && ++asked < 3) yield wait
    return patient()
  }
  const work = waiting()
  // One try in each frame, however much time is left.
  assert.equal(advance(work, 1000), false)
  assert.equal(advance(work, 1000), false)
  assert.equal(advance(work, 1000), true)
  assert.equal(finish(waiting()), false)
  // Work finished at once inside work that may wait.
  const mixed = (function* () {
    assert.equal(finish(waiting()), false)
    assert.equal(patient(), true)
    yield
  })()
  advance(mixed, 1000)
})

test('sparse depth samples keep the full bake under a roof and beyond its edges', () => {
  const roof = [-12, 3, -12, 12, 3, -12, 12, 3, 12, -12, 3, 12]
  // Three receivers, one outside the buffer, and a duplicate centre vertex.
  const pos = [...roof, -8, 0, -8, 0, 0, 0, 8, 0, 8, -400, 0, 10, 0, 0, 0]
  const normals = Array(9).fill([0, 1, 0]).flat()
  const tint = Array(9).fill([0.25, 0.5, 0.75, 1]).flat()
  const light = bakeVisibility(pos, [0, 1, 2, 0, 2, 3], normals, tint, 30, 'srgb')
  // Reference values from rasterizing the entire 320 × 320 depth map.
  const rounded = (a) => Array.from(a, (v) => +v.toFixed(6))
  assert.deepEqual(rounded(tint.filter((_, i) => i % 4 === 3)), [
    1, 1, 1, 1, 0.299328, 0.269031, 0.336387, 1, 0.269031,
  ])
  assert.deepEqual(rounded(light.bent.slice(15, 18)), [0.022228, 0.99933, -0.029077])
  assert.deepEqual(rounded(light.transfer.slice(15, 18)), [0.038805, 0.15522, 0.349246])
  assert.deepEqual(light.transfer.slice(21, 24), new Float32Array(3))
})

test('more is taken ahead while the first waits for another thread', () => {
  const baked = new Set(),
    taken = [],
    got = []
  let i = 0
  const next = inAdvance(
    () => (i < 9 ? (taken.push(i), i++) : undefined),
    (item) => baked.has(item),
    1,
    4,
  )
  function* work() {
    for (let item = yield* next(); item !== undefined; item = yield* next()) {
      got.push(item)
      yield
    }
  }
  const line = work()
  advance(line, 0)
  advance(line, 0)
  advance(line, 0)
  // Two would do if the first were baked.
  assert.deepEqual([taken.length, got.length], [3, 0])
  for (let k = 0; k < 9; k++) baked.add(k)
  while (!advance(line, 0));
  assert.deepEqual(got, [0, 1, 2, 3, 4, 5, 6, 7, 8])
  // Work that is wanted at once takes nothing ahead.
  i = 0
  got.length = taken.length = 0
  const lone = inAdvance(() => (i < 3 ? (taken.push(i), i++) : undefined), () => false)
  assert.equal(finish(lone()), 0)
  assert.equal(taken.length, 1)
})
