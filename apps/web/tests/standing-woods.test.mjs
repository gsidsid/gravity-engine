import assert from 'node:assert/strict'
import test from 'node:test'
import { grid } from '../src/sandbox/land/field.ts'
import { reading } from '../src/sandbox/land/reading.ts'
import { established, fill, portion, rankTag, resolved, settling, standing } from '../src/sandbox/land/standing.ts'
import { branchLayers } from '../src/sandbox/land/branchLayers.ts'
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

test('an approach restores unresolved ranks once, even after a reversal and a lane split', () => {
  const patch = reeds()[0]
  patch.bank = Uint8Array.of(104, 0)
  const a = patch.trees.slice(0, 8), b = patch.trees.slice(8)
  const c = Float32Array.of(132, 148, 976, 1.5, .71, .75, .26, 7)
  const prop = (t, bank) => ({ ...patch, trees: Float32Array.from(t), bank: Uint8Array.from(bank), added: 0 })
  const dense = finish(fill([patch, prop([...a, ...c], [104, 91]), prop(b, [0])]))
  assert.deepEqual(dense.trees, Float32Array.of(...a, ...b, ...c))
  assert.deepEqual(dense.bank, Uint8Array.of(104, 0, 91))
  assert.equal(dense.added, 2)
  // Shared cards mark only the additional stem for a gradual handoff.
  const cards = branchLayers(8, true)([dense], 154, 1001, { x: 0, y: -1, z: 0 }, 1)
  assert.equal(cards[4], a[4])
  assert.equal(cards[12], Math.fround(c[4] + 2))
  assert.equal(dense.trees[20], c[4])
  const old = [dense]
  established(old, site(0, 0, 148))
  const transfer = []
  const copy = finish(portion(standing(old, 240, 392), 0, 1, transfer)).patches[0]
  assert.ok(transfer.includes(copy.bank.buffer))
  assert.notEqual(copy.bank.buffer, dense.bank.buffer)
  assert.equal(copy.added, undefined)
  assert.equal(finish(fill([copy, prop([...c, ...b, ...a], [91, 0, 104])])), copy)
})

test('interrupted coverage intervals keep their reveal frame across repeated opposite handoffs', () => {
  const data = site(0, 0, 148)
  const previous = [reeds()[0]]
  previous[0].added = 1
  established(previous, data).shown = 17
  const first = standing(previous, 1, 1, 24)
  const middle = finish(portion(first, 0, 1, [])).patches
  assert.deepEqual(middle[0].advancing, [{ start: 1, left: 25 }])
  middle[0].trees = Float32Array.of(...middle[0].trees, 141, 148, 972, 12, 1, 0, .1, 0)
  middle[0].added = 2
  established(middle, data, first.window).shown = 27
  const second = standing(middle, -2, 3, 31)
  const final = finish(portion(second, 0, 1, [])).patches
  const p = final[0]
  assert.deepEqual(p.advancing, [{ start: 1, left: 18 }, { start: 2, left: 28 }])
  for (let frame = 31; frame < 70; frame++) {
    assert.ok(resolved(p, 0, 0, frame - 31))
    assert.equal(resolved(p, 1, 0, frame - 31), resolved(previous[0], 1, (frame - 17) / settling, 0))
    assert.equal(resolved(p, 2, 0, frame - 31), resolved(middle[0], 2, (frame - 27) / settling, frame - 24))
  }
  established(final, data, second.window).shown = 41
  const last = finish(portion(standing(final, 0, 0, 60), 0, 1, [])).patches
  assert.equal(last[0].advancing, undefined)
})

test('both endpoints of exposure UVs survive card tagging at every interrupted age and reed radius', () => {
  for (const channel of [0, .5, 1]) {
    for (const period of [0, 1, 3, 17, 32]) {
      const item = { ...reeds()[0], added: 1, advancing: [{ start: 0, left: period }] }
      item.trees[4] = item.trees[5] = channel
      const cards = branchLayers(8, false)([item], 154, 1001, { x: 0, y: -1, z: 0 }, 1)
      const tag = Math.floor(cards[4] * .5)
      assert.equal(tag, rankTag(item, 0))
      assert.equal(cards[4] - 2 * tag, channel)
      assert.equal(Math.floor(cards[12] * .5), 1)
      for (const code of [0, 74, 235, 255]) {
        const v = Math.fround(channel + 2 * code)
        assert.equal(Math.floor(v * .5), code)
        assert.equal(v - 2 * code, channel)
      }
    }
  }
})

test('only unresolved distant reed ranks can retire, preserving the taller tree at their feet', () => {
  const patch = reeds()[0]
  patch.bank = Uint8Array.of(75, 0)
  const old = [patch]
  established(old, site(0, 0, 148))
  const source = standing(old, 2600, 0)
  const inherited = finish(portion(source, 0, 1, []))
  const data = site(2700, 0, 148)
  const crop = finish(prepare({ data, climate: grid(data).climate, lane: 0, lanes: 1, inherited }))
  const expected = patch.trees.slice(8), read = reading(data)
  read.go(expected[0], expected[2])
  expected[4] = read.at.s
  expected[5] = read.at.t
  assert.deepEqual(crop.patches[0].trees, expected)
  assert.deepEqual(crop.patches[0].bank, Uint8Array.of(0))
})
