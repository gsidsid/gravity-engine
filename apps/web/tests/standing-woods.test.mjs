import assert from 'node:assert/strict'
import test from 'node:test'
import { grid } from '../src/sandbox/land/field.ts'
import { reading } from '../src/sandbox/land/reading.ts'
import { established, portion, standing } from '../src/sandbox/land/standing.ts'
import { combine, prepare } from '../src/sandbox/land/sowing.ts'
import { finish } from '../src/sandbox/view/slices.ts'

function site(x, z, y) {
  const axis = Float64Array.from({ length: 11 }, (_, i) => x + (i - 5) * 480)
  const south = Float64Array.from(axis, a => z + a - x)
  const vertices = new Float32Array(121 * 4)
  for (let k = 0; k < 121; k++) vertices.set([y, 0, 0, 200], 4 * k)
  const heights = new Float32Array(193 ** 2).fill(y)
  return { axis, south, vertices, at: [x, z], theme: 'marsh', seed: 15,
    seat: { step: 16, heights, cover: new Uint8Array(heights.length * 27) } }
}

function reeds() {
  // The same bank as the 535 m/s turn, on both sides of a 384 m stand.
  return [
    { x: 192, z: 960, yMin: 148, yMax: 163,
      trees: Float32Array.of(131, 148, 973, 2, .72, .75, .4, 7, 133, 148, 976, 15, .72, .75, .7, 0) },
    { x: 576, z: 960, yMin: 148, yMax: 149,
      trees: Float32Array.of(399, 148, 1025, 1, .74, .75, .15, 7) },
  ]
}

function next(data, source, lanes) {
  const climate = grid(data).climate
  const sun = { x: -.42, y: .38, z: .77 }
  const jobs = Array.from({ length: lanes }, (_, lane) => {
    const transfer = []
    const inherited = finish(portion(source, lane, lanes, transfer))
    assert.equal(transfer.length, inherited.patches.length)
    return finish(prepare({ data, climate, sun, lane, lanes, inherited: structuredClone(inherited, { transfer }) }))
  })
  return finish(combine(jobs.reverse()))
}

test('same-chart planting retains rooted identities and refreshes exposure, ground and shade in all lanes', () => {
  const old = reeds()
  established(old, site(0, 0, 148))
  const source = standing(old, 180, 790)
  const data = site(-512, 768, 155)
  const first = next(data, source, 1), second = next(data, source, 3)
  assert.deepEqual(old, reeds(), 'the active stands were modified or detached')
  assert.deepEqual(first.patches, second.patches)
  assert.ok(Buffer.from(first.shade.buffer).equals(Buffer.from(second.shade.buffer)))
  assert.ok(first.shade.some((v, k) => v && k % 4 === 3), 'trunk contacts survived')
  assert.ok(first.shade.some((v, k) => v && k % 4 === 0), 'sun cast survived')
  const expected = reeds(), read = reading(data)
  for (const p of expected) {
    p.yMin += 7
    p.yMax += 7
    const t = p.trees
    for (let i = 0; i < t.length; i += 8) {
      assert.ok(read.go(t[i], t[i + 2]))
      t[i + 1] = 155
      t[i + 4] = read.at.s
      t[i + 5] = read.at.t
    }
  }
  assert.deepEqual(second.patches, expected)
})

test('standing roots have bounded reach and cannot accumulate on successive jumps', () => {
  const old = reeds()
  assert.equal(standing(old, 0, 0), undefined)
  established(old, site(0, 0, 148))
  assert.equal(standing(old, NaN, 0), undefined)
  assert.equal(standing(old, 5600, 0).patches.length, 0)
  const data = site(2400, 0, 180)
  const result = next(data, standing(old, 500, 400), 2)
  assert.ok(result.patches.every(p => p.yMin === 148), 'outside the new seat the original root elevation is safer')
  established(result.patches, data)
  assert.equal(standing(result.patches, 500, 400).patches.length, 0)
})
