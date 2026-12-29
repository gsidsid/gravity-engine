import assert from 'node:assert/strict'
import test from 'node:test'
import { arrival, cloudBlock, cloudContinuity, cloudGrid, cloudTurns } from './handoff.ts'

test('continuous zoom uses scale-free camera motion and rejects stops, cuts and reversals', () => {
  const pull = [-.374, .293, -.036]
  const step = [-.370, .288, -.036]
  assert.equal(cloudContinuity(pull, pull), 1)
  assert.ok(cloudContinuity(step, pull) > .99)
  for (const scale of [.01, .5, 1, 4, 1000]) {
    const motion = k => pull.map(x => x * scale * k)
    const previous = motion(1)
    const gradual = cloudContinuity(motion(1.25), previous)
    assert.ok(gradual > .5 && gradual < 1)
    for (const k of [0, .5, 2, -1]) assert.equal(cloudContinuity(motion(k), previous), 0)
    assert.equal(cloudContinuity(previous, motion(0)), 0)
    assert.equal(cloudContinuity(previous, [-previous[1], previous[0], previous[2]]), 0)
  }
})

test('weather starts clear on arrival and survives late, repeated and interrupted frames', () => {
  const fade = arrival()
  assert.equal(fade(false, 0), 0)
  assert.equal(fade(true, 30), 0)
  const delayed = fade(true, 35)
  assert.ok(delayed > 0 && delayed < 0.03)
  assert.equal(fade(true, 35), delayed)
  let previous = delayed
  for (let i = 1; i <= 12; i++) {
    const weight = fade(true, 35 + i / 10)
    assert.ok(weight >= previous && weight <= previous + 0.15)
    previous = weight
  }
  assert.equal(previous, 1)
  assert.equal(fade(true, 1000), 1)
  assert.equal(fade(false, 1001), 0)
  assert.equal(fade(true, 1002), 0)
})

test('only a complete chart behind the launch cover can start at full strength', () => {
  const fade = arrival()
  assert.equal(fade(false, 1, true), 0)
  assert.equal(fade(true, 1.1, true), 1)
  assert.equal(fade(true, 1.11), 1)
  assert.equal(fade(false, 1.12), 0)
  assert.equal(fade(true, 2), 0)
  assert.ok(fade(true, 2.1) < 0.03)
})

test('first weather map takes the same time to arrive across normal flight frame rates', () => {
  for (const fps of [30, 60, 90, 120, 240]) {
    const fade = arrival()
    for (let i = 0; i <= fps; i++) {
      const at = i / fps
      const t = Math.min(1, at / 0.45)
      assert.ok(Math.abs(fade(true, at) - t * t * (3 - 2 * t)) < 1e-12)
    }
  }
})

test('cloud and planet phases address every pixel exactly once between refreshes', () => {
  for (const block of [2, cloudBlock]) {
    const turns = cloudTurns(block)
    assert.equal(turns.length, block * block)
    const seen = new Set()
    for (const [x, y] of turns) {
      assert.ok(x >= 0 && x < block && y >= 0 && y < block)
      seen.add(y * block + x)
    }
    assert.equal(seen.size, block * block)
  }
})

test('large displays keep the 1080p ray budget while smaller frames keep native cloud history', () => {
  for (const [width, height] of [[1280, 720], [1920, 1080], [3840, 2160], [720, 1280], [1512, 982], [3440, 1440]]) {
    const [w, h] = cloudGrid(width, height, cloudBlock)
    assert.ok(w * h <= 480 * 270 + w + h)
    if (width * height <= 1440 * 810) {
      assert.ok(w * cloudBlock >= width && h * cloudBlock >= height)
    }
    assert.ok(Math.abs(w / h - width / height) < (1 + width / height) / h)
  }
  assert.deepEqual(cloudGrid(1920, 1080, cloudBlock), [480, 270])
  assert.deepEqual(cloudGrid(1920, 1080, 2), [960, 540])
  assert.deepEqual(cloudGrid(0, 0, cloudBlock), [4, 4])
})
