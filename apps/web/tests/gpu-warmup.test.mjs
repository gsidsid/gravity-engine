import assert from 'node:assert/strict'
import test from 'node:test'
import { MaterialWarmup } from '../src/gpu/warmup.ts'

test('launch spreads first camera effects without trimming a batch, reflection, or live frame', () => {
  const gate = new MaterialWarmup(), main = {}, cube = {}
  const materials = Array.from({ length: 7 }, () => ({}))
  const draw = () => materials.map(effect => gate.allows(main, effect, 6000))
  const all = materials.map(() => true)
  assert.deepEqual(draw(), all)
  for (let i = 0; i < 4; i++) {
    gate.begin(main)
    const expected = materials.map((_, index) => index < 2 * (i + 1))
    for (const effect of materials) {
      assert.ok(gate.allows(cube, effect, 6000))
      assert.ok(gate.allows(null, effect, 6000))
    }
    assert.deepEqual(draw(), expected)
    assert.deepEqual(draw(), expected, 'repeated batches of the same effect stay together')
    assert.equal(gate.end(), i === 3)
    assert.deepEqual(draw(), all, 'outside the launch pass all draws run')
  }
})

test('one-shot trials run even at capacity and an interrupted launch cannot block flight', () => {
  const gate = new MaterialWarmup(), main = {}, cold = {}
  gate.begin(main)
  assert.ok(gate.allows(main, {}, 12))
  assert.ok(gate.allows(main, {}, 12))
  assert.ok(gate.allows(main, {}, 3))
  assert.ok(!gate.allows(main, cold, 12))
  assert.ok(!gate.end())
  assert.ok(gate.end())
  assert.ok(gate.allows(main, cold, 12))
  assert.ok(new MaterialWarmup().allows(main, cold, 12))
})
