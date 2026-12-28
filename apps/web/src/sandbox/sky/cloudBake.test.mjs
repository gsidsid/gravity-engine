import assert from 'node:assert/strict'
import test from 'node:test'
import { cloudBake } from './cloudBake.ts'

function fixture() {
  const live = new Set(), groups = [], freed = []
  let serial = 0, flushed = 0
  const gl = {
    ALREADY_SIGNALED: 1, CONDITION_SATISFIED: 2, TIMEOUT_EXPIRED: 3, WAIT_FAILED: 4, SYNC_GPU_COMMANDS_COMPLETE: 5,
    state: 3, lost: false,
    isContextLost() { return this.lost },
    fenceSync(condition, flags) {
      assert.equal(condition, this.SYNC_GPU_COMMANDS_COMPLETE)
      assert.equal(flags, 0)
      assert.equal(live.size, 0)
      live.add(++serial)
      return serial
    },
    clientWaitSync(ticket, flags, timeout) {
      assert.deepEqual([ticket, flags, timeout], [serial, 0, 0])
      assert.ok(live.has(ticket))
      return this.state
    },
    deleteSync(ticket) {
      assert.ok(live.delete(ticket))
      freed.push(ticket)
    },
    flush() { flushed++ },
  }
  const bake = cloudBake(gl, [128, 64, 0], (...a) => groups.push(a))
  return { gl, live, groups, freed, bake, flushed: () => flushed }
}

test('wait for earlier work, then draw every exact slice once and retire the final map', () => {
  const { gl, groups, bake, live, flushed } = fixture()
  assert.equal(bake.advance(0), false)
  for (let t = 1; t <= 200; t++) assert.equal(bake.advance(t), false)
  assert.deepEqual(groups, [])
  for (let group = 0; group < 13; group++) {
    gl.state = group % 2 ? gl.CONDITION_SATISFIED : gl.ALREADY_SIGNALED
    assert.equal(bake.advance(300 + group * 2), false)
    gl.state = gl.TIMEOUT_EXPIRED
    assert.equal(bake.advance(301 + group * 2), false)
    assert.equal(groups.length, group + 1)
  }
  const expected = [128, 64, 1].flatMap((depth, kind) =>
    Array.from({ length: depth }, (_, i) => [kind, i]))
  assert.deepEqual(groups.flatMap(([kind, start, end]) =>
    Array.from({ length: end - start }, (_, i) => [kind, start + i])), expected)
  assert.ok(groups.every(([, start, end]) => end - start <= 16))
  assert.equal(flushed(), 14)
  gl.state = gl.CONDITION_SATISFIED
  assert.equal(bake.advance(400), true)
  assert.equal(live.size, 0)
})

test('loss invalidates the whole volume and cancellation deletes only the live ticket', () => {
  const { gl, live, groups, freed, bake } = fixture()
  gl.state = gl.CONDITION_SATISFIED
  bake.advance(0)
  bake.advance(1)
  gl.lost = true
  live.clear()
  assert.equal(bake.advance(2), false)
  bake.reset()
  gl.lost = false
  bake.advance(3)
  bake.advance(4)
  assert.deepEqual(groups, [[0, 0, 16], [0, 0, 16]])
  bake.reset()
  bake.reset()
  assert.deepEqual(freed, [1, 3, 4])
  assert.equal(live.size, 0)
})

test('a failed checkpoint cannot publish a partial volume or stall launch indefinitely', () => {
  for (const fault of ['timeout', 'wait', 'create']) {
    const { gl, live, groups, bake } = fixture()
    if (fault === 'create') gl.fenceSync = () => null
    else bake.advance(0)
    if (fault === 'wait') gl.state = gl.WAIT_FAILED
    assert.throws(() => bake.advance(30001), /cloud noise/i)
    bake.reset()
    assert.equal(live.size, 0)
    assert.deepEqual(groups, [])
  }
})
