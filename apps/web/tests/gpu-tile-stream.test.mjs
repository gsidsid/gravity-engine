import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from './gpu-fixture.mjs'
import { TileStream } from '../src/sandbox/land/tileStream.ts'

test('camera visits cannot overwrite an unsubmitted address, even at capacity', () => {
  const engine = {
    _submissionCount: 0, _storageBuffers: [], compatibilityMode: true,
    createStorageBuffer: bytes => new Float32Array(bytes / 4),
    updateStorageBuffer(out, data, offset, size) { out.set(data.subarray(0, size / 4), offset / 4) },
    setStorageBuffer(_, buffer) { this.rows = buffer.getBuffer() },
    _releaseBuffer() {},
  }
  const stream = new TileStream(engine)
  stream.bind()
  function draw(x) {
    const tile = { write(data, at) { data[at] = x; return true } }
    stream.stage(tile)
    return tile.row
  }
  assert.equal(draw(11), 1)
  stream.publish()
  stream.end()
  assert.equal(draw(12), 2)
  for (let i = 3; i < engine.rows.length / 12; i++) assert.equal(draw(i), i)
  assert.equal(draw(13), 0)
  stream.publish()
  stream.end()
  assert.equal(engine.rows[12], 11)
  assert.equal(engine.rows[24], 12)
  engine._submissionCount++
  engine.asynchronousPipelineCreation = true
  assert.equal(draw(14), 0)
  engine.asynchronousPipelineCreation = false
  assert.equal(draw(15), 1)
  stream.publish()
  assert.equal(engine.rows[12], 15)
  stream.dispose()
  assert.equal(engine._storageBuffers.length, 0)
})

if (process.argv.includes('--gpu')) test('native ground draws preserve every selected range, edge and packed field', async () => {
  const rows = await withGPU(async () => {
    const { compare } = await import('/tests/gpu-tile-stream-browser.mjs')
    return compare(window.fixture)
  })
  const ranges = draws => draws.map(([first, count]) => [first, count])
  for (const row of rows) {
    assert.ok(row.lit > .01)
    assert.deepEqual(ranges(row.before), ranges(row.after))
    assert.equal(row.peak, 0)
    assert.equal(row.mean, 0)
  }
  const direct = ({ after }) => after.filter(draw => draw[2] > 0).length
  const regular = rows.filter(r => !r.clipped)
  assert.equal(direct(regular[0]), 3)
  assert.ok(direct(regular[1]) > 0 && regular[1].after.some(draw => draw[0]), 'no diagonal cuts')
  assert.ok(direct(regular[3]) > 0 && regular[3].after.some(draw => draw[0]), 'no coarse grids')
  assert.equal(direct(regular[4]), 0, 'the secondary camera inherited a primary pass')
  assert.ok(direct(regular[5]) < direct(regular[6]), 'a different pose must break a group')
  assert.ok(rows.some(r => r.clipped && direct(r)), 'no streams near a foundation')
  const faces = regular.filter(r => r.mask)
  assert.deepEqual(faces.map(r => r.mask), [63, 3, 48, 12])
  for (const row of faces) {
    const rows = row.after.map(draw => draw[2]).filter(Boolean)
    assert.ok(rows.length, 'no streamed terrain on cube mask ' + row.mask)
    assert.equal(rows.length, new Set(rows).size, 'reused a row between faces')
  }
  assert.equal(direct(regular.at(-1)), 3, 'camera did not recover after a probe')
})
