import assert from 'node:assert/strict'
import test from 'node:test'
import { crownProjection } from '../../../tests/crown-reference.ts'
import { litterTexels, strew } from './gravel.ts'
import { row } from './rubble.ts'

test('rock litter reports an empty image only when no marks can survive', () => {
  const map = new Uint8Array(2 * litterTexels ** 2)
  const stones = new Float32Array(row)
  stones[11] = 1
  const tile = { origin: [0, 0, 0], stones, ranges: Uint32Array.of(0, 6) }
  const draw = (x, marked) => {
    assert.equal(strew(map, [tile], x, 0), marked)
    assert.equal(map.some(Boolean), marked)
  }
  draw(120, false)
  draw(0, true)
  draw(48, true) // A stone on the edge still covers the last half of its footprint.
  draw(120, false)
  draw(150, false)
  tile.ranges[1] = 0
  draw(0, false)
  tile.ranges[1] = 6
  draw(0, true)
  stones[11] = 0.15
  draw(0, false)
  assert.equal(strew(map, [], 0, 0), false)
})

test('a scrolled crown clears once, keeps a blank texture, and reappears after a reversal', () => {
  const data = { axis: Float64Array.of(-1024, 0, 1024), vertices: new Float32Array(36) }
  const tree = { x: 0, z: 0, trees: Float32Array.of(0, 0, 0, 12, 0, 0, 0.5, 0) }
  const opacity = new Uint8Array(256 ** 2).fill(255)
  const light = () => crownProjection(data, [tree], opacity)
  const sun = { x: 0, y: 1, z: -1 }
  const live = light(), uploaded = live.map.slice()
  function step(x, changed, visible, direction = sun) {
    const update = live.update(x, 0, direction, true)
    assert.equal(update, changed, 'upload at ' + x)
    if (update) uploaded.set(live.map)
    const cold = light()
    cold.update(x, 0, direction, true)
    assert.deepEqual(live.origin, cold.origin)
    assert.equal(Buffer.compare(uploaded, cold.map), 0)
    assert.equal(Buffer.compare(live.map, uploaded), 0)
    assert.equal(uploaded.some(Boolean), visible)
  }
  step(320, false, false)
  step(288, false, false)
  step(0, true, true)
  step(32, true, true) // Existing stamp moves even with no new trees.
  step(192, true, true)
  step(224, true, false)
  step(256, false, false)
  step(288, false, false, { x: 0.8, y: 0.3, z: 0.6 })
  step(0, true, true)
  assert.equal(live.update(0, 0, sun, false), false)
  step(-320, true, false)
  step(-352, false, false)
  step(0, true, true)
})
